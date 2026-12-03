import { LogoCT } from "@/components/LogoCT";

/** Cabeçalho que só aparece no PDF/impressão: marca, cliente, seção e coleta (na tela essas informações já estão no topo). */
export function PrintHeader({ client, title, subtitle }: { client: string; title: string; subtitle?: string }) {
  return (
    <div className="mb-6 hidden items-end justify-between gap-6 border-b-2 border-ct-purple pb-3 print:flex">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-wider text-ct-purple">Assessment365 · {title}</p>
        <p className="text-xl font-semibold text-ct-ink">{client}</p>
        {subtitle && <p className="text-xs text-slate-500">{subtitle}</p>}
      </div>
      <div className="text-right">
        <LogoCT width={120} className="ml-auto text-ct-ink" />
        <p className="mt-1 text-[10px] text-slate-500">Gerado em {new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })} · uso restrito ao cliente</p>
      </div>
    </div>
  );
}
