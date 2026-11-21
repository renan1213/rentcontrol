import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { getDefaultCompetence, listRentCharges } from "@/app/(app)/cobrancas/actions";
import { GenerateChargesForm } from "@/app/(app)/cobrancas/generate-form";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { RENT_CHARGE_FILTER_OPTIONS } from "@/lib/domain/labels";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";

export const metadata: Metadata = { title: "Cobranças" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ q?: string; status?: string; competencia?: string }>;
};

export default async function CobrancasPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;
  const q = params.q ?? "";
  const status = params.status ?? "";
  const competencia = params.competencia ?? "";
  const defaultCompetence = competencia || (await getDefaultCompetence());
  const { data, error } = await listRentCharges(q, status, competencia);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financeiro"
        title="Cobranças"
        description="Acompanhe cobranças de aluguel por competência, com saldo e status calculados dinamicamente a partir dos pagamentos registrados."
      />

      <section className="space-y-3">
        <div>
          <h2 className="text-base font-semibold text-foreground">Gerar cobranças por competência</h2>
          <p className="mt-1 text-sm text-muted">
            Cria cobranças faltantes para contratos ativos vigentes no mês selecionado.
          </p>
        </div>
        <GenerateChargesForm defaultCompetence={defaultCompetence} />
      </section>

      <section className="rounded-2xl border border-border bg-surface/80 p-4 sm:p-5">
        <form className="grid gap-3 sm:grid-cols-[1fr_180px_220px_auto]" method="get">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Buscar por imóvel, inquilino ou competência"
            className="input"
          />
          <input
            type="month"
            name="competencia"
            defaultValue={competencia}
            aria-label="Competência"
            className="input"
          />
          <select
            name="status"
            defaultValue={status}
            className="input"
          >
            <option value="">Todos os status</option>
            {RENT_CHARGE_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="btn btn-secondary btn-lg"
          >
            Filtrar
          </button>
        </form>
        {status === "overdue" ? (
          <p className="mt-3 text-xs text-muted-foreground">
            O filtro &quot;Atrasada&quot; inclui cobranças parcialmente pagas e vencidas, exibidas como &quot;Parcial e atrasada&quot;.
          </p>
        ) : null}
      </section>

      {error ? (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      ) : null}

      {!error && data.length === 0 ? (
        <section className="empty-state">
          <h2 className="text-base font-semibold text-foreground">Nenhuma cobrança encontrada</h2>
          <p className="mt-2 text-sm text-muted">
            Gere cobranças por competência para contratos ativos ou ajuste os filtros para visualizar cobranças existentes.
          </p>
        </section>
      ) : null}

      {data.length > 0 ? (
        <section className="table-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Competência</th>
                  <th className="px-4 py-3 font-medium">Vencimento</th>
                  <th className="px-4 py-3 font-medium">Imóvel</th>
                  <th className="px-4 py-3 font-medium">Inquilino</th>
                  <th className="px-4 py-3 font-medium">Valor</th>
                  <th className="px-4 py-3 font-medium">Pago</th>
                  <th className="px-4 py-3 font-medium">Saldo</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.map((charge) => (
                  <tr key={charge.id} className="table-row">
                    <td className="px-4 py-3 font-medium text-foreground">{charge.competence}</td>
                    <td className="px-4 py-3 text-muted">{formatDateBR(charge.due_date)}</td>
                    <td className="px-4 py-3 text-foreground">{charge.contract?.property?.title ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{charge.contract?.tenant?.full_name ?? "—"}</td>
                    <td className="px-4 py-3 text-foreground">{formatBRL(charge.amount)}</td>
                    <td className="px-4 py-3 text-foreground">{formatBRL(charge.total_paid)}</td>
                    <td className="px-4 py-3 text-foreground">{formatBRL(charge.balance)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge kind="charge" status={charge.computed_status} />
                        {charge.computed_status === "partial_overdue" ? (
                          <span className="text-[11px] text-danger">Vencida com saldo pendente</span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/cobrancas/${charge.id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        Abrir
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="border-t border-border-subtle px-4 py-3 text-xs text-muted-foreground">
            Status e saldo são calculados dinamicamente pela visão <code>rent_charges_with_status</code>. Para registrar pagamentos manuais e consultar o histórico, abra o detalhe da cobrança.
          </div>
        </section>
      ) : null}
    </div>
  );
}
