import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { listRentChargesByContractId } from "@/app/(app)/cobrancas/actions";
import { deleteContractAction, getContract } from "@/app/(app)/contratos/actions";
import { ConfirmForm } from "@/components/ui/confirm-form";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";

export const metadata: Metadata = { title: "Detalhes do contrato" };
export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
};

export default async function ContratoDetalhesPage({ params, searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const { data, error } = await getContract(id);

  if (error) {
    return <p className="alert alert-error" role="alert">{error}</p>;
  }
  if (!data) {
    notFound();
  }

  const { data: charges, error: chargesError } = await listRentChargesByContractId(data.id);
  const deleteAction = deleteContractAction.bind(null, data.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contratos"
        title={`Contrato - ${data.property?.title ?? "Imóvel"}`}
        description="Detalhes do contrato e vínculos com imóvel e inquilino."
        actions={
          <>
            <Link href="/contratos" className="btn btn-secondary">Voltar</Link>
            <Link href={`/contratos/${data.id}/editar`} className="btn btn-secondary">Editar</Link>
            <Link href={`/contratos/${data.id}/documentos/contrato`} className="btn btn-primary">Gerar contrato PDF</Link>
            <Link href={`/contratos/${data.id}/documentos/carne`} className="btn btn-secondary">Gerar carnê</Link>
          </>
        }
      />

      {sp.erro === "excluir" ? (
        <p className="alert alert-error" role="alert">
          Não foi possível excluir o contrato. Ele pode estar vinculado a registros dependentes.
        </p>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="card card-pad lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Informações</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt><dd className="mt-1"><StatusBadge kind="contract" status={data.status} /></dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Valor do aluguel</dt><dd className="mt-1 text-sm font-medium text-foreground">{formatBRL(data.rent_amount)}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Imóvel</dt><dd className="mt-1 text-sm text-foreground">{data.property?.title ?? "—"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Inquilino</dt><dd className="mt-1 text-sm text-foreground">{data.tenant?.full_name ?? "—"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Dia de vencimento</dt><dd className="mt-1 text-sm text-foreground">Dia {data.due_day}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Vigência</dt><dd className="mt-1 text-sm text-foreground">{formatDateBR(data.start_date)} {data.end_date ? `até ${formatDateBR(data.end_date)}` : "(sem término definido)"}</dd></div>
          </dl>
          <div className="mt-5 grid gap-4">
            <div>
              <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Observações de pagamento</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{data.payment_method_notes ?? "Nenhuma observação informada."}</p>
            </div>
            <div>
              <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Observações do contrato</h3>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{data.notes ?? "Nenhuma observação informada."}</p>
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-border bg-surface/80 p-5">
          <h2 className="text-sm font-semibold text-foreground">Ações</h2>
          <p className="mt-2 text-sm text-muted">A exclusão remove o contrato se não houver vínculos que impeçam a operação.</p>
          <div className="mt-4">
            <ConfirmForm action={deleteAction} triggerLabel="Excluir contrato" title="Excluir contrato?" description="Esta ação remove o cadastro definitivamente e não pode ser desfeita. A exclusão é bloqueada se houver vínculos que a impeçam." />
          </div>
        </article>
      </section>

      <section className="card space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-foreground">Cobranças do contrato</h2>
            <p className="mt-1 text-sm text-muted">Cobranças vinculadas a este contrato, com valores e status calculados dinamicamente.</p>
          </div>
          <Link href="/cobrancas" className="btn btn-secondary">
            Ver cobranças
          </Link>
        </div>

        {chargesError ? (
          <p className="alert alert-error" role="alert">
            {chargesError}
          </p>
        ) : null}

        {!chargesError && charges.length === 0 ? (
          <div className="empty-state">
            <h3 className="text-sm font-semibold text-foreground">Nenhuma cobrança vinculada</h3>
            <p className="mt-2 text-sm text-muted">
              Ainda não há cobranças para este contrato. Gere cobranças na listagem geral de cobranças.
            </p>
          </div>
        ) : null}

        {!chargesError && charges.length > 0 ? (
          <div className="overflow-hidden rounded-xl border border-border-subtle">
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="table-thead">
                  <tr>
                    <th className="px-4 py-3 font-medium">Competência</th>
                    <th className="px-4 py-3 font-medium">Vencimento</th>
                    <th className="px-4 py-3 font-medium">Valor</th>
                    <th className="px-4 py-3 font-medium">Total pago</th>
                    <th className="px-4 py-3 font-medium">Saldo</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Ação</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {charges.map((charge) => (
                    <tr key={charge.id} className="table-row">
                      <td className="px-4 py-3 font-medium text-foreground">{charge.competence}</td>
                      <td className="px-4 py-3 text-muted">{formatDateBR(charge.due_date)}</td>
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
                        <Link href={`/cobrancas/${charge.id}`} className="btn btn-secondary btn-sm">
                          Abrir
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
