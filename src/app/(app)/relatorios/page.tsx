import type { Metadata } from "next";
import type { JSX } from "react";

import { BarChart3, Download } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { PageHeader } from "@/components/domain/page-header";
import { BarChart, DonutChart, GroupedBarChart, HBarList } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";
import { PeriodFilter } from "@/components/ui/period-filter";
import { StatCard } from "@/components/ui/stat-card";
import { buildReport, isReportKey, REPORT_TABS, type ColumnKind, type ReportChart } from "@/lib/data/reports";
import { formatBRLFromCents } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { resolvePeriod } from "@/lib/period";


export const metadata: Metadata = { title: "Relatórios" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ tipo?: string; periodo?: string; de?: string; ate?: string; page?: string }>;
};

function renderCell(value: string | number | undefined, kind: ColumnKind): string {
  if (value === undefined) return "—";
  if (kind === "money") return formatBRLFromCents(Number(value));
  if (kind === "date") return formatDateBR(String(value));
  return String(value);
}

function Chart({ chart }: { chart: ReportChart }): JSX.Element {
  switch (chart.type) {
    case "bars":
      return chart.data.some((d) => d.value > 0) ? <BarChart data={chart.data} seriesLabel={chart.seriesLabel} /> : <EmptyState compact title="Sem dados para o gráfico" />;
    case "grouped":
      return chart.data.some((d) => d.a > 0 || d.b > 0) ? <GroupedBarChart data={chart.data} aLabel={chart.aLabel} bLabel={chart.bLabel} /> : <EmptyState compact title="Sem dados para o gráfico" />;
    case "donut":
      return chart.segments.length > 0 ? <DonutChart segments={chart.segments} centerLabel={chart.centerLabel} /> : <EmptyState compact title="Sem dados para o gráfico" />;
    case "hbar":
      return chart.items.length > 0 ? <HBarList items={chart.items} format={chart.format} /> : <EmptyState compact title="Sem dados para o gráfico" />;
  }
}

export default async function RelatoriosPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const sp = await searchParams;
  const tipo = isReportKey(sp.tipo) ? sp.tipo : "receitas";
  const period = resolvePeriod(sp.periodo, sp.de, sp.ate, "mes");
  const report = await buildReport(tipo, period);
  const paged = paginate(report.rows, sp.page, 20);

  const keep: Record<string, string> = { tipo };
  const exportParams = new URLSearchParams({ tipo, periodo: period.key });
  if (period.key === "personalizado") {
    exportParams.set("de", period.from);
    exportParams.set("ate", period.to);
  }

  const tabHref = (key: string): string => {
    const q = new URLSearchParams({ tipo: key, periodo: period.key });
    if (period.key === "personalizado") {
      q.set("de", period.from);
      q.set("ate", period.to);
    }
    return `/relatorios?${q.toString()}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financeiro"
        title="Relatórios"
        description={`${period.label} · ${formatDateBR(period.from)} a ${formatDateBR(period.to)}`}
        actions={
          report.rows.length > 0 ? (
            <a href={`/relatorios/exportar?${exportParams.toString()}`} className="btn btn-secondary" download>
              <Download className="h-4 w-4" aria-hidden="true" />
              Exportar CSV
            </a>
          ) : null
        }
      />

      <nav aria-label="Tipo de relatório" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
        {REPORT_TABS.map((t) => {
          const active = t.key === tipo;
          return (
            <Link key={t.key} href={tabHref(t.key)} aria-current={active ? "page" : undefined} className={`btn btn-sm shrink-0 ${active ? "btn-primary" : "btn-ghost"}`}>
              {t.label}
            </Link>
          );
        })}
      </nav>

      <PeriodFilter basePath="/relatorios" period={period} keep={keep} />

      {report.error ? <p className="alert alert-error" role="alert">{report.error}</p> : null}

      {!report.error ? (
        <>
          <div>
            <h2 className="text-base font-semibold text-foreground">{report.title}</h2>
            <p className="mt-1 text-sm text-muted">{report.description}</p>
          </div>

          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {report.summary.map((s, i) => (
              <StatCard key={s.label} index={i} label={s.label} value={s.value} format={s.format} tone={s.tone} icon={<BarChart3 className="h-4 w-4" />} />
            ))}
          </section>

          {report.rows.length === 0 ? (
            <EmptyState icon={<BarChart3 className="h-5 w-5" />} title="Nenhum dado no período" description="Não há registros para este relatório no período selecionado. Tente outro período." />
          ) : (
            <>
              {report.chart ? (
                <section className="card card-pad animate-in">
                  <h3 className="mb-4 text-sm font-semibold text-foreground">{report.chart.title}</h3>
                  <Chart chart={report.chart} />
                </section>
              ) : null}

              <section className="table-card animate-in">
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="table-thead">
                      <tr>
                        {report.columns.map((c) => (
                          <th key={c.key} className={`px-4 py-3 font-medium ${c.align === "right" ? "text-right" : ""}`}>{c.label}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-subtle">
                      {paged.rows.map((row, idx) => (
                        <tr key={idx} className="table-row">
                          {report.columns.map((c) => (
                            <td key={c.key} className={`px-4 py-3 ${c.align === "right" ? "text-right font-medium text-foreground" : "text-muted"}`}>
                              {renderCell(row[c.key], c.kind)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  basePath="/relatorios"
                  params={{ tipo, periodo: period.key, de: period.key === "personalizado" ? period.from : undefined, ate: period.key === "personalizado" ? period.to : undefined }}
                  page={paged.page}
                  pageSize={paged.pageSize}
                  total={paged.total}
                />
              </section>
            </>
          )}
        </>
      ) : null}
    </div>
  );
}
