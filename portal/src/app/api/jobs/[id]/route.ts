import { prisma } from "@/lib/prisma";
import { loadActive, mergeLog } from "@/lib/jobChannel";
import { getSecret, secretName } from "@/lib/secrets";
import { checkClientDbHeadroom, clientConn } from "@/lib/clientDb";
import { type LogLine } from "@/lib/status";

/**
 * Canal do job (container do coletor) com o portal. Autenticado pelo token HMAC da execução e aceito só
 * enquanto a execução está ativa: depois de terminada/cancelada o token não serve para mais nada.
 *  GET  → configuração da execução (auth.json + params.json do coletor, com a credencial do M365 e do banco)
 *  POST → progresso (global_status.json), últimas linhas de log e o resultado final
 */
export const dynamic = "force-dynamic";

const load = loadActive;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { a, err } = await load(req, id);
  if (err) return err;
  const c = a.client;
  const dbOnly = a.kind === "EXCLUSAO" || a.kind === "MANUTENCAO";
  const google = c.platform === "GOOGLE", aws = c.platform === "AWS";
  if (!c.dbName || (!dbOnly && (aws ? !c.awsAccountId : google ? !c.googleAdminEmail || !c.googleDomain : !c.m365TenantId || !c.appClientId || !c.spoTenant))) return Response.json({ error: "cliente sem conexão ou banco configurado" }, { status: 409 });

  const db = await clientConn(c);
  const auth: Record<string, unknown> = {
    tenant_id: c.m365TenantId,
    client_id: c.appClientId,
    spo_tenant: c.spoTenant,
    auth_mode: c.authMode,
    connection: "sql",
    server: db.server,
    database: db.database,
    database_username: db.user,
    database_password: db.password,
    proxy_url: "",
  };
  let certBase64: string | null = null;
  if (dbOnly) {
    auth.auth_mode = "none";
  } else if (aws) {
    // AWS: chave de um usuário IAM só de leitura do cliente (vai só para as variáveis de ambiente do processo do coletor)
    const key = await getSecret(secretName(c.id, "aws"));
    if (!key) return Response.json({ error: "chave do usuário IAM da AWS não encontrada no cofre" }, { status: 409 });
    const k = JSON.parse(key) as { accessKeyId: string; secretAccessKey: string };
    Object.assign(auth, { platform: "aws", auth_mode: "awskey", aws_account_id: c.awsAccountId, aws_regions: c.awsRegions ?? "", aws_access_key_id: k.accessKeyId, aws_secret_access_key: k.secretAccessKey });
  } else if (google) {
    // Google Workspace: chave da conta de serviço (delegação em todo o domínio) + administrador que ela representa
    const gsa = await getSecret(secretName(c.id, "gsa"));
    if (!gsa) return Response.json({ error: "chave da conta de serviço do Google não encontrada no cofre" }, { status: 409 });
    Object.assign(auth, { platform: "google", auth_mode: "gsa", google_admin: c.googleAdminEmail, google_domain: c.googleDomain, google_customer: c.googleCustomerId ?? "my_customer", google_sa: JSON.parse(gsa) });
  } else if (c.authMode === "cert") {
    certBase64 = await getSecret(secretName(c.id, "cert"));
    auth.cert_password = (await getSecret(secretName(c.id, "certpwd"))) ?? "";
    if (!certBase64) return Response.json({ error: "certificado do cliente não encontrado no cofre" }, { status: 409 });
  } else {
    auth.client_secret = await getSecret(secretName(c.id, "secret"));
    if (!auth.client_secret) return Response.json({ error: "client secret do cliente não encontrado no cofre" }, { status: 409 });
  }

  // Container de um lote (coleta dividida): recebe a mesma configuração mais os sites do lote, sem mexer na coleta.
  const taskId = new URL(req.url).searchParams.get("task");
  if (taskId) {
    const task = await prisma.assessmentTask.findFirst({ where: { id: taskId, assessmentId: id } });
    if (!task || task.status !== "RUNNING") return Response.json({ error: "lote não está mais reservado para este container" }, { status: 409 });
    await prisma.assessmentTask.update({ where: { id: taskId }, data: { heartbeatAt: new Date() } });
    return Response.json({
      executionId: a.id, attempt: task.attempts, clientName: c.name, auth, certBase64, params: JSON.parse(a.params),
      task: { id: task.id, seq: task.seq, sites: JSON.parse(task.sites) },
    }, { headers: { "Cache-Control": "no-store" } });
  }

  const updated = await prisma.assessment.update({
    where: { id },
    data: { status: "RUNNING", attempts: { increment: 1 }, attemptStartedAt: new Date(), startedAt: a.startedAt ?? new Date(), heartbeatAt: new Date() },
  });
  return Response.json({
    executionId: a.id,
    attempt: updated.attempts,
    clientName: c.name,
    auth,
    certBase64,
    params: JSON.parse(a.params),
  }, { headers: { "Cache-Control": "no-store" } });
}

type EventBody = {
  status?: "running" | "completed" | "partial" | "failed"; progress?: unknown; log?: LogLine[]; error?: string; totalSites?: number;
  workloads?: unknown; preflight?: unknown; result?: unknown;
};
const FINAL: Record<string, string> = { completed: "COMPLETED", partial: "PARTIAL", failed: "FAILED" };

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { a, err } = await load(req, id);
  if (err) return err;
  let body: EventBody;
  try { body = await req.json(); } catch { return Response.json({ error: "JSON inválido" }, { status: 400 }); }

  const data: Record<string, unknown> = { heartbeatAt: new Date() };
  if (body.progress && typeof body.progress === "object") data.progress = JSON.stringify(body.progress).slice(0, 200_000);
  if (Array.isArray(body.log) && body.log.length) {
    data.logTail = mergeLog(a.logTail, body.log);
  }
  if (typeof body.totalSites === "number") data.totalSites = body.totalSites;
  if (body.workloads && typeof body.workloads === "object") data.workloads = JSON.stringify(body.workloads).slice(0, 100_000);
  if (body.preflight && typeof body.preflight === "object") data.preflight = JSON.stringify(body.preflight).slice(0, 100_000);
  if (body.result && typeof body.result === "object") data.result = JSON.stringify(body.result).slice(0, 100_000);
  if (body.status && FINAL[body.status]) {
    data.status = FINAL[body.status];
    data.finishedAt = new Date();
    if (body.error) data.error = String(body.error).slice(0, 8000);
  } else if (a.status !== "RUNNING") data.status = "RUNNING";
  await prisma.assessment.update({ where: { id }, data });
  // banco gerenciado cobra pelo tamanho máximo: durante a coleta, aumenta o limite se estiver enchendo (a cada 10 min)
  if (!data.status || data.status === "RUNNING") void checkClientDbHeadroom(a.clientId);
  // Fim de uma exclusão de coleta: some do portal se deu certo; se falhou, a coleta volta ao status anterior
  if (a.kind === "EXCLUSAO" && data.status) {
    const p = JSON.parse(a.params) as { delete_execution?: string; previous_status?: string };
    if (p.delete_execution) {
      if (data.status === "COMPLETED") await prisma.assessment.deleteMany({ where: { id: p.delete_execution, status: "EXCLUINDO" } });
      else await prisma.assessment.updateMany({ where: { id: p.delete_execution, status: "EXCLUINDO" }, data: { status: p.previous_status ?? "COMPLETED", error: `A exclusão falhou: ${String(body.error ?? "veja a execução de exclusão").slice(0, 500)}` } });
    }
  }
  return Response.json({ ok: true });
}
