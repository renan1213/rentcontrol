import type { Metadata } from "next";
import type { JSX } from "react";

import { CircleDollarSign, ReceiptText, Wallet } from "lucide-react";
import { connection } from "next/server";

import { PageHeader } from "@/components/domain/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";
import { PeriodFilter } from "@/components/ui/period-filter";
import { StatCard } from "@/components/ui/stat-card";
import { loadPayments, paymentMethodLabel } from "@/lib/data/finance";
import { formatBRLFromCents } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { resolvePeriod } from "@/lib/period";

export const metadata: Metadata = { title: "Pagamentos" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ periodo?: string; de?: string; ate?: string; page?: string }>;
};

export default async function PagamentosPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const sp = await searchParams;
  const period = resolvePeriod(sp.periodo, sp.de, sp.ate, "mes");
  const { data, error } = await loadPayments(period.from, period.to);
  const payments = [...data].sort((a, b) =>
    a.paidDate === b.paidDate ? b.id.localeCompare(a.id) : a.paidDate < b.paidDate ? 1 : -1,
  );
  const totalC = payments.reduce((sum, payment) => sum + payment.amountC, 0);
  const paged = paginate(payments, sp.page, 20);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financeiro"
        title="Pagamentos"
        description={`Pagamentos registrados no período, por data do pagamento. ${period.label} · ${formatDateBR(period.from)} a ${formatDateBR(period.to)}`}
      />

      <PeriodFilter basePath="/pagamentos" period={period} />

      {error ? (
        <p className="alert alert-error" role="alert">
          Não foi possível carregar os pagamentos. Tente novamente.
        </p>
      ) : null}

      {!error ? (
        <>
          <section className="grid gap-4 sm:grid-cols-3" aria-label="Resumo de pagamentos">
            <StatCard index={0} label="Total recebido" value={totalC / 100} format="currency" tone="success" icon={<CircleDollarSign className="h-4 w-4" />} />
            <StatCard index={1} label="Pagamentos" value={payments.length} format="integer" icon={<ReceiptText className="h-4 w-4" />} />
            <StatCard index={2} label="Ticket médio" value={payments.length > 0 ? totalC / payments.length / 100 : 0} format="currency" icon={<Wallet className="h-4 w-4" />} />
          </section>

          {payments.length === 0 ? (
            <EmptyState
              icon={<CircleDollarSign className="h-5 w-5" />}
              title="Nenhum pagamento no período"
              description="Não há pagamentos registrados no período selecionado. Ajuste o filtro de período para consultar outros registros."
            />
          ) : (
            <section className="table-card animate-in">
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="table-thead">
                    <tr>
                      <th className="px-4 py-3 font-medium">Data</th>
                      <th className="px-4 py-3 font-medium">Inquilino</th>
                      <th className="px-4 py-3 font-medium">Imóvel</th>
                      <th className="px-4 py-3 font-medium">Competência</th>
                      <th className="px-4 py-3 font-medium">Forma</th>
                      <th className="px-4 py-3 text-right font-medium">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {paged.rows.map((payment) => (
                      <tr key={payment.id} className="table-row">
                        <td className="px-4 py-3 text-muted">{formatDateBR(payment.paidDate)}</td>
                        <td className="px-4 py-3 text-foreground">{payment.tenantName}</td>
                        <td className="px-4 py-3 text-muted">{payment.propertyTitle}</td>
                        <td className="px-4 py-3 text-muted">{payment.competence || "—"}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full border border-border-subtle bg-surface-elevated/60 px-2.5 py-1 text-xs font-medium text-muted">
                            {paymentMethodLabel(payment.method)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right font-medium text-foreground">{formatBRLFromCents(payment.amountC)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                basePath="/pagamentos"
                params={{
                  periodo: period.key,
                  de: period.key === "personalizado" ? period.from : undefined,
                  ate: period.key === "personalizado" ? period.to : undefined,
                }}
                page={paged.page}
                pageSize={paged.pageSize}
                total={paged.total}
              />
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
