/* eslint-disable @typescript-eslint/no-explicit-any */
import Link from "next/link";
import { BarList, Columns, GrowthChart, NEUTRAL, RAMP, SERIES, STATUS, Stat, StackBar, Trend } from "@/components/charts";
import type { DuplicateGroup, EvolutionPoint, UsageSummary, VersionSite } from "@/lib/reportExtras";
import { DataTable } from "@/components/DataTable";
import { Empty } from "@/components/ui";
import {
  COMPLIANCE_LABEL, GB, areaSummary, SEV_LABEL, ageBuckets, concentration, growthProjection, otherExtensions, SHARING_LABEL, bytes, delta, findings, groupFileTypes, growth, idleLicenses, mb, num, pct, savings, sensitiveKeyword, tr, usd,
  type AreaSummary, type Dash, type Finding,
} from "@/lib/insights";

const SEV_STYLE: Record<Finding["sev"], string> = {
  critical: "bg-red-100 text-red-800", high: "bg-orange-100 text-orange-800", medium: "bg-amber-100 text-amber-900", low: "bg-slate-100 text-slate-700",
};
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function Card({ title, children, className = "", aside }: { title: string; children: React.ReactNode; className?: string; aside?: React.ReactNode }) {
  return (
    <section className={`card break-inside-avoid ${className}`}>
      <div className="mb-3 flex items-baseline justify-between gap-3"><h2 className="card-title !mb-0">{title}</h2>{aside}</div>
      {children}
    </section>
  );
}

const dNum = (cur: any, prev: any, fmt: (v: number) => string = (v) => num(Math.abs(v))) => {
  const v = delta(cur, prev);
  return v == null || v === 0 ? null : { value: v, display: fmt(Math.abs(v)) };
};

export function FindingList({ items, base, limit }: { items: Finding[]; base?: string; limit?: number }) {
  if (!items.length) return <p className="muted">Nenhum ponto de atenção encontrado com os dados desta coleta.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {items.slice(0, limit ?? items.length).map((f, i) => (
        <li key={i} className="break-inside-avoid py-3 first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${SEV_STYLE[f.sev]}`}>{SEV_LABEL[f.sev]}</span>
            <span className="text-xs uppercase tracking-wide text-slate-500">{f.area}</span>
          </div>
          <p className="mt-1 font-medium">{f.title}</p>
          <p className="text-sm text-slate-600">{f.detail}</p>
          <p className="mt-1 text-sm text-slate-800"><span className="font-medium text-ct-purple">Recomendação:</span> {f.action}</p>
          {base && f.section && f.section !== "visao" && <Link href={`${base}&secao=${f.section}`} className="link mt-1 inline-block text-xs print:hidden">Ver detalhes →</Link>}
        </li>
      ))}
    </ul>
  );
}

// ───────────── Resumo por área ─────────────
const AREA_STYLE: Record<AreaSummary["sev"], { bar: string; dot: string; label: string }> = {
  critical: { bar: "border-l-red-500", dot: "bg-red-500", label: "Crítico" },
  high: { bar: "border-l-orange-500", dot: "bg-orange-500", label: "Alto" },
  medium: { bar: "border-l-amber-400", dot: "bg-amber-400", label: "Médio" },
  low: { bar: "border-l-slate-400", dot: "bg-slate-400", label: "Baixo" },
  ok: { bar: "border-l-lime-600", dot: "bg-lime-600", label: "OK" },
};
export function AreaStrip({ areas, base }: { areas: AreaSummary[]; base: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {areas.map((a) => {
        const st = AREA_STYLE[a.sev];
        const body = (
          <>
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold">{a.label}</p>
              <span className="flex shrink-0 items-center gap-1.5 text-xs font-medium text-slate-600"><span className={`h-2 w-2 rounded-full ${st.dot}`} aria-hidden="true" />{st.label}</span>
            </div>
            <p className="mt-2 text-sm text-slate-700">{a.top ? a.top.title : "Nada relevante nesta coleta."}</p>
            <p className="mt-1 text-xs text-slate-500">{a.count > 1 ? `${a.count} pontos nesta área` : a.count === 1 ? "1 ponto nesta área" : ""}{a.count > 0 && <span className="text-ct-purple print:hidden"> · ver detalhes →</span>}</p>
          </>
        );
        const cls = `card block border-l-4 ${st.bar} !py-4`;
        return a.count > 0
          ? <Link key={a.key} href={`${base}&secao=${a.section}`} className={`${cls} transition hover:shadow-md`}>{body}</Link>
          : <div key={a.key} className={cls}>{body}</div>;
      })}
    </div>
  );
}

// ───────────── Visão geral ─────────────
export function Overview({ d, p, base, evo = [] }: { d: Dash; p: Dash | null; base: string; evo?: EvolutionPoint[] }) {
  const s = d.sites ?? {}, f = d.files ?? {};
  const sv = savings(f, d.trash ?? {});
  const lic = idleLicenses(d.licensing_by_sku ?? []);
  const g = growth(s, d.sharepoint?.growth_monthly ?? []);
  const F = findings(d);
  const areas = areaSummary(F);
  const gm = (d.sharepoint?.growth_monthly ?? []).slice(-24);
  const versionsOver = Math.max(0, (f.versioned_bytes || 0) - (f.size_bytes || 0));
  return (
    <div className="space-y-6">
      <AreaStrip areas={areas} base={base} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label="Sites" value={num(s.total)} hint={`${num(s.subsites)} subsites · ${num(s.teams_connected)} com Teams`} delta={dNum(s.total, p?.sites?.total)} deltaGood="none" />
        <Stat label="Armazenamento" value={mb(s.storage_mb)} hint={s.quota_mb ? `${pct(s.storage_mb, s.quota_mb)}% de ${mb(s.quota_mb)}` : undefined} tone={g.usage != null && g.usage >= 0.85 ? "risk" : undefined} delta={dNum(s.storage_mb, p?.sites?.storage_mb, (v) => mb(v))} />
        <Stat label="Arquivos" value={num(f.total)} hint={bytes(f.size_bytes)} delta={dNum(f.total, p?.files?.total)} deltaGood="none" />
        <Stat label="Parado há +2 anos" value={bytes(f.stale_2y_bytes)} hint={`${num(f.stale_2y)} arquivos (${pct(f.stale_2y, f.total)}%)`} tone={pct(f.stale_2y, f.total) >= 40 ? "warn" : undefined} delta={dNum(f.stale_2y_bytes, p?.files?.stale_2y_bytes, (v) => bytes(v))} />
        <Stat label="Acesso externo" value={`${num(s.external_sharing)} sites`} hint={`${pct(s.external_sharing, s.total)}% dos sites`} tone={pct(s.external_sharing, s.total) >= 50 ? "risk" : undefined} delta={dNum(s.external_sharing, p?.sites?.external_sharing)} />
        <Stat label="Economia potencial" value={usd(sv.totalM + lic.monthly)} hint="por mês · armazenamento + licenças ociosas (preço de referência)" tone="ok" />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card title="Principais achados" className="lg:col-span-3" aside={<span className="text-xs text-slate-500">{F.length} ponto(s)</span>}>
          <FindingList items={F} base={base} limit={6} />
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <Card title="Para onde vai o armazenamento">
            <StackBar parts={[
              { label: "Arquivos em uso", value: Math.max(0, (f.size_bytes || 0) - (f.stale_2y_bytes || 0)), color: SERIES[0], display: bytes(Math.max(0, (f.size_bytes || 0) - (f.stale_2y_bytes || 0))) },
              { label: "Parado +2 anos", value: f.stale_2y_bytes || 0, color: SERIES[2], display: bytes(f.stale_2y_bytes) },
              { label: "Versões antigas", value: versionsOver, color: SERIES[1], display: bytes(versionsOver) },
              { label: "Lixeira", value: d.trash?.size_bytes || 0, color: NEUTRAL, display: bytes(d.trash?.size_bytes) },
            ]} />
          </Card>
          <Card title="Economia estimada por mês">
            <table className="tbl">
              <tbody>
                <tr><td>Arquivar conteúdo parado (+2 anos)</td><td className="whitespace-nowrap text-right tabular-nums">{bytes(sv.archiveGB * GB)}</td><td className="whitespace-nowrap text-right tabular-nums">{usd(sv.archiveM)}</td></tr>
                <tr><td>Limitar versões (≈60% do excedente)</td><td className="whitespace-nowrap text-right tabular-nums">{bytes(sv.versionGB * 0.6 * GB)}</td><td className="whitespace-nowrap text-right tabular-nums">{usd(sv.versionsM)}</td></tr>
                <tr><td>Esvaziar lixeiras</td><td className="whitespace-nowrap text-right tabular-nums">{bytes(sv.trashGB * GB)}</td><td className="whitespace-nowrap text-right tabular-nums">{usd(sv.trashM)}</td></tr>
                <tr><td>Licenças não atribuídas</td><td className="whitespace-nowrap text-right tabular-nums">{num(lic.idle)} lic.</td><td className="whitespace-nowrap text-right tabular-nums">{usd(lic.monthly)}</td></tr>
                <tr className="font-semibold"><td>Total</td><td /><td className="whitespace-nowrap text-right tabular-nums">{usd(sv.totalM + lic.monthly)}</td></tr>
              </tbody>
            </table>
            <p className="mt-2 text-xs text-slate-500">Armazenamento a US$ {num(0.2, 2)}/GB/mês (extra do SharePoint) e licenças pelo preço público de referência — ordem de grandeza, não o contrato do cliente.</p>
          </Card>
          <Card title="Tipos de arquivo (por volume)">
            <FileTypes ft={d.file_types ?? []} />
          </Card>
        </div>
      </div>

      <div>
        <Card title="Conteúdo criado por mês (GB)" aside={g.monthlyGB != null && <span className="text-xs text-slate-500">média {bytes(g.monthlyGB * GB)}/mês{g.monthsToFull != null ? ` · cota cheia em ~${g.monthsToFull} meses` : ""}</span>}>
          <Columns unit="" width={1100} data={gm.map((r: any) => ({ label: `${MONTHS[(r.month || 1) - 1]}/${String(r.year).slice(2)}`, value: Number(r.bytes_created_gb || 0), display: `${num(r.bytes_created_gb, 1)} GB · ${num(r.files_created)} arquivos` }))} />
          <p className="mt-1 text-xs text-slate-500">SharePoint, pela data de criação dos arquivos.</p>
        </Card>
      </div>

      <SpoGrowth d={d} />

      {(f.total ?? 0) > 0 && (
        <Card title="Idade do conteúdo" aside={<span className="text-xs text-slate-500">pela última alteração · SharePoint + OneDrive</span>}>
          <AgeBar f={f} />
        </Card>
      )}

      {evo.length >= 2 && <Evolution evo={evo} />}
    </div>
  );
}

/** Tipos de arquivo com a participação de cada um no total; "Outros" abre a lista de extensões para investigar. */
export function FileTypes({ ft, limit = 8 }: { ft: { type: string; count: number; size_bytes: number }[]; limit?: number }) {
  const groups = groupFileTypes(ft);
  const total = groups.reduce((a, g) => a + g.size_bytes, 0);
  const others = otherExtensions(ft);
  return (
    <div>
      <BarList rows={groups.slice(0, limit).map((g) => ({
        label: g.name, value: g.size_bytes, display: `${bytes(g.size_bytes)} · ${pct(g.size_bytes, total)}%`, title: `${num(g.count)} arquivos`,
        sub: g.name === "Outros" && others.length ? `${others.length} extensões: ${others.slice(0, 4).map((o) => o.type || "sem extensão").join(", ")}${others.length > 4 ? "…" : ""}` : undefined,
      }))} />
      {others.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-xs font-medium text-ct-purple">O que tem em “Outros”</summary>
          <ul className="mt-2 divide-y divide-slate-100 text-xs">
            {others.slice(0, 25).map((o) => {
              const noExt = !o.type || /^sem.extens/i.test(o.type);
              const share = total ? (o.size_bytes / total) * 100 : 0;
              return (
                <li key={o.type || "-"} className="flex items-baseline justify-between gap-2 py-1.5" title={`${num(o.count)} arquivos`}>
                  <span className="min-w-0 truncate"><span className="font-mono">{noExt ? "sem extensão" : `.${o.type}`}</span> <span className="text-slate-400">· {num(o.count)} arq.</span></span>
                  <span className="shrink-0 tabular-nums text-slate-700">{bytes(o.size_bytes)} · {share > 0 && share < 1 ? "<1" : Math.round(share)}%</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-1 text-xs text-slate-500">As 30 maiores extensões da coleta; extensões sem grupo conhecido (ex.: .bam e .fastq de laboratório, bancos de dados, executáveis) caem em “Outros”.</p>
        </details>
      )}
    </div>
  );
}

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Uso do SharePoint no tempo e quando a cota do tenant enche no ritmo atual. */
export function SpoGrowth({ d }: { d: Dash }) {
  const sp = d.sharepoint ?? {};
  const s = sp.sites ?? {};
  if (!(sp.growth_monthly?.length >= 2) || !s.storage_mb) return null;
  const g = growthProjection(s.storage_mb, s.quota_mb, sp.growth_monthly);
  const when = g.fullAt ? `${MESES[g.fullAt.m - 1]}/${g.fullAt.y}` : null;
  return (
    <Card title="Crescimento do SharePoint e prazo da cota" aside={<span className="text-xs text-slate-500">média de {bytes((g.monthlyGB ?? 0) * GB)}/mês nos últimos 12 meses</span>}>
      <div className="mb-3 grid gap-3 sm:grid-cols-3">
        <div><p className="text-xs uppercase tracking-wide text-slate-500">Em uso</p><p className="text-lg font-semibold tabular-nums">{bytes(g.usedGB * GB)}</p><p className="text-xs text-slate-500">{g.quotaGB ? `${pct(g.usedGB, g.quotaGB)}% da cota de ${bytes(g.quotaGB * GB)}` : "cota não informada"}</p></div>
        <div><p className="text-xs uppercase tracking-wide text-slate-500">Crescimento orgânico</p><p className="text-lg font-semibold tabular-nums">{g.monthlyGB ? `${bytes(g.monthlyGB * GB)}/mês` : "—"}</p><p className="text-xs text-slate-500">{g.monthlyGB ? `≈ ${bytes(g.monthlyGB * 12 * GB)} por ano` : "sem histórico"}</p></div>
        {g.over ? (
          <div><p className="text-xs uppercase tracking-wide text-slate-500">Cota</p><p className="text-lg font-semibold tabular-nums text-red-700">Estourada · +{bytes(g.overGB * GB)}</p><p className="text-xs text-slate-500">{g.exceededAt ? `acima da cota ${g.exceededAt === g.history[0] ? "pelo menos " : ""}desde ~${MESES[g.exceededAt.m - 1]}/${g.exceededAt.y}` : "acima da cota"}{g.monthlyGB ? ` · cresce ${bytes(g.monthlyGB * GB)}/mês de armazenamento extra` : ""}</p></div>
        ) : (
          <div><p className="text-xs uppercase tracking-wide text-slate-500">Cota cheia em</p><p className={`text-lg font-semibold tabular-nums ${g.monthsToFull != null && g.monthsToFull <= 12 ? "text-red-700" : ""}`}>{g.monthsToFull != null ? `~${g.monthsToFull} meses` : "mais de 10 anos"}</p><p className="text-xs text-slate-500">{when ? `por volta de ${when}, no ritmo atual` : "no ritmo atual"}</p></div>
        )}
      </div>
      <GrowthChart history={g.history} projection={g.projection} quotaGB={g.quotaGB} showQuota={g.over || g.monthsToFull != null} />
      {g.over && <p className="mt-1 text-xs text-red-800">O tenant usa mais do que a cota contratada: o excedente é cobrado como armazenamento extra (ou bloqueia gravação, conforme o contrato). Higienizar versões, lixeira e conteúdo parado reduz o uso imediatamente.</p>}
      {!g.over && g.monthsToFull == null && g.quotaGB > 0 && <p className="mt-1 text-xs text-slate-500">A cota ({bytes(g.quotaGB * GB)}) fica fora da escala: no ritmo atual ela não é atingida nos próximos 3 anos.</p>}
      <p className="mt-1 text-xs text-slate-500">Linha cheia: uso reconstruído pela data de criação dos arquivos; tracejada: projeção pela média mensal. A cota é a do tenant (SharePoint). Não conta versões e lixeira criadas no período, então o prazo real tende a ser menor.</p>
    </Card>
  );
}

/** Conteúdo por faixa de idade (última alteração): base para arquivamento e retenção. */
export function AgeBar({ f }: { f: Dash }) {
  const b = ageBuckets(f);
  const old = b.slice(2).reduce((a, x) => a + x.bytes, 0), total = b.reduce((a, x) => a + x.bytes, 0);
  return (
    <div>
      <StackBar height={16} parts={b.map((x, i) => ({ label: x.label, value: x.bytes, color: RAMP[i], display: bytes(x.bytes) }))} />
      <p className="mt-3 text-sm text-slate-600">
        <b className="text-ct-ink">{pct(old, total)}%</b> do conteúdo ({bytes(old)}) não é alterado há mais de 2 anos — candidato a arquivamento, retenção ou camada mais barata.
      </p>
    </div>
  );
}

const shortDate = (d: Date | null, fallback: string) => (d ? d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "2-digit" }) : fallback);

/** Pequenos múltiplos: um indicador por gráfico, cada um com a própria escala. */
export function Evolution({ evo }: { evo: EvolutionPoint[] }) {
  const files = evo.filter((e) => e.hasFiles), lic = evo.filter((e) => e.hasLicensing);
  const metrics: { title: string; pts: EvolutionPoint[]; get: (e: EvolutionPoint) => number; fmt: (v: number) => string; good: "up" | "down" | "none" }[] = [
    { title: "Armazenamento", pts: evo.filter((e) => e.sites > 0), get: (e) => e.storageMB, fmt: (v) => mb(v), good: "none" },
    { title: "Arquivos", pts: files, get: (e) => e.files, fmt: (v) => num(v), good: "none" },
    { title: "Parado há +2 anos", pts: files, get: (e) => e.staleBytes, fmt: (v) => bytes(v), good: "down" },
    { title: "Versões antigas", pts: files, get: (e) => e.versionBytes, fmt: (v) => bytes(v), good: "down" },
    { title: "Sites com acesso externo", pts: evo.filter((e) => e.sites > 0), get: (e) => e.external, fmt: (v) => num(v), good: "down" },
    { title: "Licenças pagas não atribuídas", pts: lic, get: (e) => e.idleLicenses, fmt: (v) => num(v), good: "down" },
  ];
  return (
    <Card title="Evolução entre coletas" aside={<span className="text-xs text-slate-500">{evo.length} coletas · {shortDate(evo[0].date, evo[0].label)} a {shortDate(evo[evo.length - 1].date, evo[evo.length - 1].label)}</span>}>
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.filter((m) => m.pts.length >= 2).map((m) => {
          const first = m.get(m.pts[0]), last = m.get(m.pts[m.pts.length - 1]);
          const change = first ? (last - first) / first : null;
          const tone = change == null || change === 0 || m.good === "none" ? "text-slate-500" : (change < 0) === (m.good === "down") ? "text-lime-700" : "text-red-700";
          return (
            <div key={m.title} className="break-inside-avoid">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-slate-700">{m.title}</span>
                <span className="text-sm font-semibold tabular-nums">{m.fmt(last)}</span>
              </div>
              <p className={`text-xs ${tone}`}>{change == null ? "—" : change === 0 ? "sem variação" : `${change > 0 ? "▲" : "▼"} ${Math.abs(Math.round(change * 100))}% desde ${shortDate(m.pts[0].date, m.pts[0].label)}`}</p>
              <Trend height={76} data={m.pts.map((e) => ({ label: shortDate(e.date, e.label), value: m.get(e), display: m.fmt(m.get(e)) }))} />
            </div>
          );
        })}
      </div>
    </Card>
  );
}

/** Concentração: poucos sites costumam somar quase todo o espaço — é por eles que a ação começa. */
function Concentration({ sites, totalBytes, word }: { sites: any[]; totalBytes: number; word: string }) {
  const c = concentration(sites.map((s) => s.size_bytes), totalBytes);
  if (!c.count) return null;
  const top = [...sites].sort((a, b) => b.size_bytes - a.size_bytes).slice(0, 10);
  let acc = 0;
  return (
    <Card title="Onde está o armazenamento">
      <p className="mb-4 text-sm text-slate-600">
        <b className="text-ct-ink">{num(c.n80)} {word}</b> ({pct(c.n80, c.count)}% do total) concentram 80% do espaço. Os 10 maiores somam <b className="text-ct-ink">{Math.round(c.top10Share * 100)}%</b>.
      </p>
      <BarList rows={top.map((s) => { acc += s.size_bytes; return {
        label: <a className="hover:underline" href={s.url} target="_blank" rel="noopener">{s.title}</a>, value: s.size_bytes, display: bytes(s.size_bytes),
        sub: `${pct(s.size_bytes, c.total)}% do espaço · acumulado ${pct(acc, c.total)}%`,
      }; })} />
    </Card>
  );
}

/** Sites com mais espaço em versões antigas, com atalho para simular a limpeza neles. */
function VersionSites({ rows, word, hygieneHref }: { rows: VersionSite[]; word: string; hygieneHref?: (sites: string[]) => string }) {
  if (!rows.length) return null;
  const top = rows.slice(0, 10);
  const total = rows.reduce((a, r) => a + r.overhead, 0);
  return (
    <Card title="Versões antigas por site" aside={hygieneHref && <Link className="btn-secondary btn-sm print:hidden" href={hygieneHref(top.map((r) => r.url))}>Simular limpeza nestes {top.length}</Link>}>
      <p className="mb-4 text-sm text-slate-600">
        Versões antigas ocupam <b className="text-ct-ink">{bytes(total)}</b> em {num(rows.length)} {word}; os {top.length} abaixo respondem por {pct(top.reduce((a, r) => a + r.overhead, 0), total)}%.
      </p>
      <BarList color={SERIES[1]} rows={top.map((r) => ({
        label: <a className="hover:underline" href={r.url} target="_blank" rel="noopener">{r.name}</a>, value: r.overhead, display: bytes(r.overhead),
        sub: r.files100 ? `${num(r.files100)} arquivos com +100 versões` : r.files50 ? `${num(r.files50)} arquivos com +50 versões` : undefined,
      }))} />
    </Card>
  );
}

// ───────────── SharePoint / OneDrive ─────────────
export function SiteSection({ d, p, type, versions = [], hygieneHref, duplicates = [], dupHref }: {
  d: Dash; p: Dash | null; type: "SharePoint" | "OneDrive"; versions?: VersionSite[]; hygieneHref?: (sites: string[]) => string;
  duplicates?: DuplicateGroup[]; dupHref?: (hash: string) => string;
}) {
  const sec = (type === "SharePoint" ? d.sharepoint : d.onedrive) ?? {};
  const prev = (type === "SharePoint" ? p?.sharepoint : p?.onedrive) ?? null;
  const s = sec.sites ?? {}, f = sec.files ?? {};
  const vs = sec.version_savings ?? {};
  const versionsOver = Math.max(0, (f.versioned_bytes || 0) - (f.size_bytes || 0));
  // tipo pelo endereço: o site_type gravado varia entre coletas (SharePoint, Site, template…)
  const isOd = (u: string) => /-my\.sharepoint\.com/i.test(u ?? "");
  const totalBytes = (s.storage_mb || 0) * 1048576;
  const orphan = new Set((sec.orphaned_sites ?? []).map((o: any) => String(o.url).toLowerCase()));
  const verByUrl = new Map(versions.map((v) => [v.url.toLowerCase(), v.overhead]));
  const sites = (d.all_sites ?? []).filter((x: any) => isOd(x.url) === (type === "OneDrive")).map((x: any) => ({
    ...x, capability: tr(SHARING_LABEL, x.capability), sensivel: sensitiveKeyword(x.url, x.title) ? "Sim" : "",
    share: totalBytes ? (x.size_bytes / totalBytes) * 100 : 0, versoes: verByUrl.get(String(x.url).toLowerCase()) ?? 0,
    semDono: orphan.has(String(x.url).toLowerCase()) ? "Sim" : "", externo: x.external_sharing ? "Sim" : "",
  }));
  const vrows = versions.filter((v) => v.type === type);
  const word = type === "SharePoint" ? "sites" : "OneDrives";
  if (!s.total) return <Empty>Esta coleta não tem dados de {type}. Inclua o workload {type === "SharePoint" ? "Sites e subsites + Arquivos" : "OneDrive dos usuários"} na próxima execução.</Empty>;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <Stat label={type === "SharePoint" ? "Sites" : "OneDrives"} value={num(s.total)} delta={dNum(s.total, prev?.sites?.total)} deltaGood="none" />
        <Stat label="Armazenamento" value={mb(s.storage_mb)} delta={dNum(s.storage_mb, prev?.sites?.storage_mb, (v) => mb(v))} />
        <Stat label="Arquivos" value={num(f.total)} hint={bytes(f.size_bytes)} />
        <Stat label="Versões (excedente)" value={bytes(versionsOver)} hint={`${num(f.total_versions)} versões`} />
        <Stat label="Parado há +2 anos" value={bytes(f.stale_2y_bytes)} hint={`${pct(f.stale_2y, f.total)}% dos arquivos`} />
        <Stat label="Acesso externo" value={num(s.external_sharing)} hint={`${pct(s.external_sharing, s.total)}% dos ${word}`} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Espaço liberado limitando versões">
          <BarList color={SERIES[1]} rows={[
            { label: "Manter 100 versões", value: vs.liberado_100v_bytes || 0, display: bytes(vs.liberado_100v_bytes) },
            { label: "Manter 50 versões", value: vs.liberado_50v_bytes || 0, display: bytes(vs.liberado_50v_bytes) },
            { label: "Manter 20 versões", value: vs.liberado_20v_bytes || 0, display: bytes(vs.liberado_20v_bytes) },
          ]} />
          <p className="mt-2 text-xs text-slate-500">Cálculo arquivo a arquivo sobre as versões coletadas.</p>
        </Card>
        <Card title="Idade do conteúdo">
          <AgeBar f={f} />
        </Card>
        <Card title="Tipos de arquivo">
          <FileTypes ft={sec.file_types ?? []} limit={6} />
        </Card>
      </div>
      {type === "SharePoint" && <SpoGrowth d={d} />}
      {(sites.length > 0 || vrows.length > 0) && (
        <div className={`grid gap-6 ${sites.length > 0 && vrows.length > 0 ? "lg:grid-cols-2" : ""}`}>
          {sites.length > 0 && <Concentration sites={sites} totalBytes={totalBytes} word={word} />}
          {vrows.length > 0 && <VersionSites rows={vrows} word={word} hygieneHref={hygieneHref} />}
        </div>
      )}
      {type === "SharePoint" && (d.critical_sites?.length ?? 0) > 0 && (
        <Card title="Sites sensíveis com acesso externo" aside={<span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-800">Crítico</span>}>
          <DataTable file="sites-sensiveis" cols={[{ key: "title", label: "Site", kind: "link", hrefKey: "url" }, { key: "capability", label: "Compartilhamento" }, { key: "storage_bytes", label: "Tamanho", kind: "bytes" }]} rows={(d.critical_sites ?? []).map((x: any) => ({ ...x, capability: tr(SHARING_LABEL, x.capability) }))} />
        </Card>
      )}
      {(sec.orphaned_sites?.length ?? 0) > 0 && (
        <Card title={`${type === "SharePoint" ? "Sites" : "OneDrives"} sem dono ativo`}>
          <DataTable file={`sem-dono-${type.toLowerCase()}`} cols={[{ key: "title", label: "Site", kind: "link", hrefKey: "url" }, { key: "total_owners", label: "Donos cadastrados", kind: "num" }, { key: "storage_bytes", label: "Tamanho", kind: "bytes" }]} rows={sec.orphaned_sites} />
        </Card>
      )}
      {sites.length > 0 && (
        <Card title={`Todos os ${word}`} aside={<span className="text-xs text-slate-500">{num(sites.length)} {word}{(d.all_sites?.length ?? 0) >= 500 ? " (os 500 maiores do tenant)" : ""}</span>}>
          <DataTable file={`${word}`} initialSort={{ key: "size_bytes", dir: "desc" }} cols={[
            { key: "title", label: "Nome", kind: "link", hrefKey: "url" }, { key: "size_bytes", label: "Tamanho", kind: "bytes" }, { key: "share", label: "% do total", kind: "pct" },
            { key: "total_files", label: "Arquivos", kind: "num" }, { key: "versoes", label: "Versões antigas", kind: "bytes" },
            { key: "capability", label: "Compartilhamento" }, { key: "semDono", label: "Sem dono ativo" },
            ...(type === "SharePoint" ? [{ key: "sensivel", label: "Nome sensível" }] : []),
          ]} rows={sites} />
        </Card>
      )}
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Maiores arquivos">
          <DataTable file={`maiores-arquivos-${type.toLowerCase()}`} pageSize={10} cols={[{ key: "file_name", label: "Arquivo", kind: "link", hrefKey: "file_url" }, { key: "site_name", label: "Site" }, { key: "file_size", label: "Tamanho", kind: "bytes" }, { key: "total_file_size", label: "Com versões", kind: "bytes" }]} rows={sec.top_heaviest ?? []} />
        </Card>
        <Card title="Arquivos com mais versões">
          <DataTable file={`mais-versoes-${type.toLowerCase()}`} pageSize={10} cols={[{ key: "file_name", label: "Arquivo", kind: "link", hrefKey: "file_url" }, { key: "site_name", label: "Site" }, { key: "versions_count", label: "Versões", kind: "num" }, { key: "total_file_size", label: "Com versões", kind: "bytes" }]} rows={sec.top_versioned ?? []} />
        </Card>
      </div>
      {type === "SharePoint" && (duplicates.length > 0 || (d.duplicates?.length ?? 0) > 0) && (
        <Card title="Arquivos duplicados (candidatos)" aside={<span className="text-xs text-slate-500">mesmo conteúdo (hash) em mais de um lugar</span>}>
          {duplicates.length > 0 ? (
            <DataTable printMax={25} file="duplicados" pageSize={10} initialSort={{ key: "wasted", dir: "desc" }} cols={[
              { key: "name", label: "Arquivo" }, { key: "type", label: "Tipo" }, { key: "copies", label: "Cópias", kind: "num" }, { key: "sites", label: "Sites", kind: "num" },
              { key: "size", label: "Tamanho", kind: "bytes" }, { key: "wasted", label: "Espaço repetido", kind: "bytes" }, { key: "csv", label: "Onde estão", kind: "link", hrefKey: "csvHref" },
            ]} rows={duplicates.map((x) => ({ ...x, csv: "↓ CSV", csvHref: dupHref ? dupHref(x.hash) : "" }))} />
          ) : (
            <DataTable file="duplicados" pageSize={10} cols={[{ key: "sample_file_name", label: "Arquivo" }, { key: "file_type", label: "Tipo" }, { key: "copy_count", label: "Cópias", kind: "num" }, { key: "distinct_sites", label: "Sites", kind: "num" }, { key: "wasted_bytes", label: "Espaço repetido", kind: "bytes" }]} rows={d.duplicates} />
          )}
          <p className="mt-2 text-xs text-slate-500">“↓ CSV” baixa todas as cópias do arquivo: site, endereço, tamanho, quem criou e datas.</p>
        </Card>
      )}
      {type === "SharePoint" && sec.trash && (
        <p className="text-sm text-slate-600">Lixeira dos sites: <b>{bytes(sec.trash.size_bytes)}</b> em {num(sec.trash.total)} itens ({num(sec.trash.first_stage)} no 1º estágio, {num(sec.trash.second_stage)} no 2º).</p>
      )}
    </div>
  );
}

// ───────────── Licenciamento ─────────────
export function Licensing({ d, p, use }: { d: Dash; p: Dash | null; use?: UsageSummary | null }) {
  const l = d.licensing ?? {};
  if (!l.total_skus) return <Empty>Esta coleta não tem dados de licenciamento. Inclua o workload Licenciamento na próxima execução.</Empty>;
  const idle = idleLicenses(d.licensing_by_sku ?? []);
  const rows = idle.rows.map((r: any) => ({ ...r, name: r.friendly_name || r.sku_part_number, tipo: r.free ? "Gratuita/viral" : "Paga", idleCostFmt: r.price ? usd(r.idleCost) : "—" }));
  const paid = rows.filter((r: any) => !r.free);
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Licenças contratadas" value={num(l.total_licenses)} hint={`${num(l.total_skus)} SKUs`} delta={dNum(l.total_licenses, p?.licensing?.total_licenses)} deltaGood="none" />
        <Stat label="Em uso" value={num(l.used_licenses)} hint={`${pct(l.used_licenses, l.total_licenses)}% de uso`} />
        <Stat label="Não atribuídas (pagas)" value={num(idle.idle)} hint="SKUs gratuitas e virais ficam de fora" tone={idle.idle > 0 ? "warn" : "ok"} />
        <Stat label="Custo ocioso estimado" value={`${usd(idle.monthly)}/mês`} hint="preço público de referência" tone={idle.monthly > 0 ? "warn" : "ok"} />
      </div>
      <Card title="Uso por SKU">
        <BarList rows={paid.filter((r: any) => r.total_licenses > 0).sort((a: any, b: any) => b.total_licenses - a.total_licenses).slice(0, 12).map((r: any) => ({
          label: r.name, value: r.used_licenses, display: `${num(r.used_licenses)} de ${num(r.total_licenses)}`, sub: r.idle > 0 ? `${num(r.idle)} não atribuídas${r.price ? ` · ${usd(r.idleCost)}/mês` : ""}` : undefined,
        }))} />
      </Card>
      {use && use.total > 0 && <RealUsage u={use} />}
      <Card title="Todas as SKUs">
        <DataTable file="licencas" initialSort={{ key: "idle", dir: "desc" }} cols={[
          { key: "name", label: "Licença" }, { key: "sku_part_number", label: "SKU" }, { key: "total_licenses", label: "Contratadas", kind: "num" }, { key: "used_licenses", label: "Em uso", kind: "num" },
          { key: "idle", label: "Ociosas", kind: "num" }, { key: "utilization_pct", label: "Uso", kind: "pct" }, { key: "tipo", label: "Tipo" }, { key: "idleCostFmt", label: "Custo ocioso/mês" },
        ]} rows={rows} />
      </Card>
    </div>
  );
}

/** Licença × uso real: quem usa colaboração, quem só usa e-mail e quem não usa nada (30 dias antes da coleta). */
function RealUsage({ u }: { u: UsageSummary }) {
  return (
    <Card title="Uso real dos usuários licenciados" aside={<span className="text-xs text-slate-500">30 dias antes da coleta · {num(u.total)} usuários</span>}>
      <StackBar height={16} parts={[
        { label: "Usa Teams, SharePoint ou OneDrive", value: u.collab, color: SERIES[0], display: num(u.collab) },
        { label: "Só e-mail", value: u.emailOnly, color: SERIES[1], display: num(u.emailOnly) },
        { label: "Sem atividade", value: u.inactive, color: SERIES[2], display: num(u.inactive) },
      ]} />
      <div className="mt-4 grid gap-4 text-sm text-slate-600 md:grid-cols-2">
        <p><b className="text-ct-ink">{num(u.inactive)} usuários</b> não usaram nenhum serviço no período: candidatos a remover a licença (confira desligados, contas de serviço e afastados).</p>
        <p><b className="text-ct-ink">{num(u.emailOnly)} usuários</b> só usam e-mail: candidatos a um plano mais simples (ex.: Exchange Online ou F3) no lugar de uma suíte completa.</p>
      </div>
      <div className="mt-4 grid gap-6 xl:grid-cols-2">
        <DataTable file="usuarios-sem-atividade" pageSize={8} cols={[{ key: "user", label: "Sem atividade" }, { key: "last", label: "Última atividade", kind: "date" }]} rows={u.inactiveUsers} empty="Nenhum." />
        <DataTable file="usuarios-so-email" pageSize={8} cols={[{ key: "user", label: "Só e-mail" }, { key: "last", label: "Última atividade", kind: "date" }]} rows={u.emailOnlyUsers} empty="Nenhum." />
      </div>
      <p className="mt-2 text-xs text-slate-500">O coletor não grava qual SKU cada usuário tem; o cruzamento é por atividade nos relatórios do Microsoft 365, que listam os usuários licenciados de cada serviço.</p>
    </Card>
  );
}

// ───────────── Adoção ─────────────
export function Adoption({ d }: { d: Dash }) {
  const svc: any[] = d.adoption_by_service ?? [];
  if (!svc.length) return <Empty>Esta coleta não tem dados de adoção. Inclua o workload Adoção (exige Reports.Read.All).</Empty>;
  return (
    <div className="space-y-6">
      <Card title="Usuários ativos nos últimos 30 dias">
        <div className="space-y-5">
          {svc.map((r) => (
            <div key={r.service}>
              <div className="mb-1 flex justify-between text-sm"><span className="font-medium">{r.service}</span><span className="text-slate-500">{pct(r.active_users, r.licensed_users)}% ativos</span></div>
              <StackBar height={12} parts={[
                { label: "Ativos", value: r.active_users, color: SERIES[0], display: num(r.active_users) },
                { label: "Sem atividade", value: r.inactive_users, color: NEUTRAL, display: num(r.inactive_users) },
              ]} />
            </div>
          ))}
        </div>
      </Card>
      <Card title="Usuários sem atividade (amostra por serviço)">
        <DataTable file="usuarios-inativos" cols={[{ key: "user_principal_name", label: "Usuário" }, { key: "service", label: "Serviço" }, { key: "last_activity_date", label: "Última atividade", kind: "date" }]} rows={d.adoption_inactive_users ?? []} />
      </Card>
    </div>
  );
}

// ───────────── Exchange ─────────────
export function Exchange({ d }: { d: Dash }) {
  const m = d.mailbox ?? {};
  if (!m.total) return <Empty>Esta coleta não tem dados de caixas de e-mail. Inclua o workload Caixas de e-mail (exige Reports.Read.All).</Empty>;
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Caixas" value={num(m.total)} />
        <Stat label="Armazenamento total" value={bytes(m.storage_total_bytes)} hint={`média ${bytes(m.storage_avg_bytes)} por caixa`} />
        <Stat label="Com arquivo morto" value={num(m.with_archive)} hint={`${pct(m.with_archive, m.total)}% das caixas`} />
        <Stat label="Perto da cota (≥ 90%)" value={num(m.near_quota)} tone={m.near_quota > 0 ? "warn" : "ok"} />
      </div>
      <Card title="Caixas de e-mail">
        <DataTable file="caixas" initialSort={{ key: "quota_pct", dir: "desc" }} cols={[
          { key: "display_name", label: "Nome" }, { key: "user_principal_name", label: "E-mail" }, { key: "storage_used_bytes", label: "Usado", kind: "bytes" },
          { key: "quota_pct", label: "% da cota", kind: "pct" }, { key: "item_count", label: "Itens", kind: "num" }, { key: "has_archive", label: "Arquivo morto", kind: "bool" }, { key: "last_activity_date", label: "Última atividade", kind: "date" },
        ]} rows={d.mailbox_list ?? []} />
      </Card>
    </div>
  );
}

// ───────────── Intune ─────────────
export function Intune({ d }: { d: Dash }) {
  const it = d.intune ?? {};
  if (!it.total) return <Empty>Esta coleta não tem dados de dispositivos. Inclua o workload Dispositivos Intune.</Empty>;
  const byOs: any[] = d.intune_by_os ?? [];
  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Stat label="Dispositivos" value={num(it.total)} />
        <Stat label="Em conformidade" value={`${pct(it.compliant, it.total)}%`} hint={`${num(it.non_compliant)} fora`} tone={pct(it.non_compliant, it.total) >= 10 ? "risk" : "ok"} />
        <Stat label="Sem criptografia" value={num(it.not_encrypted)} tone={it.not_encrypted > 0 ? "risk" : "ok"} />
        <Stat label="Em risco" value={num(it.at_risk)} tone={it.at_risk > 0 ? "warn" : "ok"} />
        <Stat label="Sem contato há +30 dias" value={num(it.stale_30d)} tone={it.stale_30d > 0 ? "warn" : undefined} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Conformidade por sistema">
          <div className="space-y-4">
            {byOs.map((r) => (
              <div key={r.os_type}>
                <div className="mb-1 text-sm font-medium">{r.os_type || "Outro"} <span className="text-slate-500">· {num(r.total)}</span></div>
                <StackBar height={10} parts={[
                  { label: "Em conformidade", value: r.compliant, color: STATUS.good, display: num(r.compliant) },
                  { label: "Fora", value: Math.max(0, r.total - r.compliant), color: STATUS.critical, display: num(Math.max(0, r.total - r.compliant)) },
                ]} />
              </div>
            ))}
          </div>
        </Card>
        <Card title="Políticas que mais falham">
          <BarList color={SERIES[2]} rows={(d.intune_compliance_failures ?? []).slice(0, 10).map((r: any) => ({ label: r.policy_name, value: r.device_count, display: `${num(r.device_count)} disp.`, sub: r.platform_type }))} empty="Nenhuma falha de política registrada." />
        </Card>
      </div>
      <Card title="Dispositivos">
        <DataTable file="dispositivos" cols={[
          { key: "device_name", label: "Dispositivo" }, { key: "owner_name", label: "Usuário" }, { key: "os_type", label: "Sistema" }, { key: "os_version", label: "Versão" },
          { key: "compliance_status", label: "Conformidade" }, { key: "is_encrypted", label: "Criptografado", kind: "bool" }, { key: "last_checkin_date", label: "Último contato", kind: "date" },
        ]} rows={(d.intune_devices ?? []).map((x: any) => ({ ...x, compliance_status: tr(COMPLIANCE_LABEL, x.compliance_status) }))} />
      </Card>
    </div>
  );
}

export { GB };
