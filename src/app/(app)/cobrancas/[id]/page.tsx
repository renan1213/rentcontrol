import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { getRentChargeById, listPaymentsByChargeId } from "@/app/(app)/cobrancas/actions";
import { PaymentForm } from "@/app/(app)/cobrancas/[id]/payment-form";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { ChargeMessage } from "@/app/(app)/cobrancas/[id]/charge-message";
import { loadSettings } from "@/app/(app)/configuracoes/actions";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";

export const metadata: Metadata = { title: "Detalhes da cobrança" };
export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
};

function getMethodLabel(method: string | null): string {
  switch (method) {
    case "pix":
      return "PIX";
    case "dinheiro":
      return "Dinheiro";
    case "transferencia":
      return "Transferência";
    case "outras":
      return "Outras";
    default:
      return method?.trim() || "—";
  }
}

export default async function CobrancaDetalhesPage({ params }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;

  const [chargeResult, paymentsResult] = await Promise.all([
    getRentChargeById(id),
    listPaymentsByChargeId(id),
  ]);

  if (chargeResult.error) {
    return (
      <div className="space-y-4">
        <PageHeader
          eyebrow="Cobranças"
          title="Detalhes da cobrança"
          description="Consulte valores, saldo, status e histórico de pagamentos."
          actions={
            <Link
              href="/cobrancas"
              className="btn btn-secondary"
            >
              Voltar
            </Link>
          }
        />
        <p className="alert alert-error" role="alert">
          {chargeResult.error}
        </p>
      </div>
    );
  }

  if (!chargeResult.data) {
    notFound();
  }

  const charge = chargeResult.data;
  const settings = (await loadSettings()).data;
  let tenantPhone: string | null = null;
  if (charge.contract?.tenant?.id) {
    const supabase = await createClient();
    const { data: tenantRow } = await supabase.from("tenants").select("phone").eq("id", charge.contract.tenant.id).maybeSingle();
    tenantPhone = (tenantRow?.phone as string | null | undefined) ?? null;
  }
  const isSettled = charge.computed_status === "paid" || Number(charge.balance) <= 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cobranças"
        title={`Cobrança ${charge.competence}`}
        description="Detalhes da cobrança, saldo dinâmico e histórico de pagamentos registrados manualmente."
        actions={
          <>
            <Link
              href="/cobrancas"
              className="btn btn-secondary"
            >
              Voltar
            </Link>
            <Link
              href={`/contratos/${charge.contract_id}`}
              className="btn btn-secondary"
            >
              Ver contrato
            </Link>
          </>
        }
      />

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="card card-pad lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Resumo da cobrança</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Competência</dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{charge.competence}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Vencimento</dt>
              <dd className="mt-1 text-sm text-foreground">{formatDateBR(charge.due_date)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt>
              <dd className="mt-1 flex flex-col items-start gap-1">
                <StatusBadge kind="charge" status={charge.computed_status} />
                {charge.computed_status === "partial_overdue" ? (
                  <span className="text-[11px] text-danger">Vencida com saldo pendente</span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Valor original</dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{formatBRL(charge.amount)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Total pago</dt>
              <dd className="mt-1 text-sm font-medium text-foreground">{formatBRL(charge.total_paid)}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Saldo restante</dt>
              <dd className="mt-1 text-sm font-semibold text-foreground">{formatBRL(charge.balance)}</dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-xs uppercase tracking-wide text-muted-foreground">Contrato / Imóvel / Inquilino</dt>
              <dd className="mt-1 text-sm text-foreground">
                <Link href={`/contratos/${charge.contract_id}`} className="underline decoration-border-subtle underline-offset-2 hover:text-accent">
                  {charge.contract?.property?.title ?? "Contrato vinculado"}
                </Link>
                {charge.contract?.property?.city || charge.contract?.property?.state
                  ? ` (${[charge.contract?.property?.city, charge.contract?.property?.state].filter(Boolean).join(" - ")})`
                  : ""}
                {" · "}
                {charge.contract?.tenant?.full_name ?? "Inquilino não informado"}
              </dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">
            Valor, total pago, saldo e status são calculados dinamicamente a partir da visão <code>rent_charges_with_status</code>.
          </p>
        </article>

        <article className="card card-pad">
          <h2 className="text-sm font-semibold text-foreground">Registrar pagamento manual</h2>
          <p className="mt-2 text-sm text-muted">
            Registre pagamentos parciais ou totais. O status e o saldo são atualizados automaticamente.
          </p>
          <div className="mt-4">
            {isSettled ? (
              <p className="alert alert-success" role="status">
                Esta cobrança já está quitada. Não é possível registrar novos pagamentos.
              </p>
            ) : (
              <PaymentForm chargeId={charge.id} />
            )}
          </div>
        </article>
      </section>

      {!isSettled ? (
        <ChargeMessage
          template={settings?.messageTemplate ?? null}
          pixKey={settings?.pixKey ?? null}
          pixReceiver={settings?.pixReceiverName ?? null}
          tenantName={charge.contract?.tenant?.full_name ?? ""}
          tenantPhone={tenantPhone}
          propertyTitle={charge.contract?.property?.title ?? ""}
          competence={charge.competence}
          dueDate={formatDateBR(charge.due_date)}
          amount={formatBRL(charge.amount)}
          balance={formatBRL(charge.balance)}
        />
      ) : null}

      <section className="card card-pad">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-foreground">Histórico de pagamentos</h2>
          <span className="text-xs text-muted-foreground">{paymentsResult.data.length} registro(s)</span>
        </div>

        {paymentsResult.error ? (
          <p className="alert alert-error mt-4" role="alert">
            {paymentsResult.error}
          </p>
        ) : null}

        {!paymentsResult.error && paymentsResult.data.length === 0 ? (
          <div className="empty-state mt-4 !p-4 text-sm text-muted">
            Nenhum pagamento registrado para esta cobrança.
          </div>
        ) : null}

        {!paymentsResult.error && paymentsResult.data.length > 0 ? (
          <div className="mt-4 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-3 py-2 font-medium">Data</th>
                  <th className="px-3 py-2 font-medium">Valor</th>
                  <th className="px-3 py-2 font-medium">Método</th>
                  <th className="px-3 py-2 font-medium">Observações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {paymentsResult.data.map((payment) => (
                  <tr key={payment.id}>
                    <td className="px-3 py-3 text-foreground">{formatDateBR(payment.paid_at)}</td>
                    <td className="px-3 py-3 font-medium text-foreground">{formatBRL(payment.amount)}</td>
                    <td className="px-3 py-3 text-muted">{getMethodLabel(payment.method)}</td>
                    <td className="px-3 py-3 text-muted whitespace-pre-wrap">{payment.notes?.trim() || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </div>
  );
}
