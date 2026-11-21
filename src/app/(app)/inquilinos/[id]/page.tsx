import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { deleteTenantAction, getTenant } from "@/app/(app)/inquilinos/actions";
import { ConfirmForm } from "@/components/ui/confirm-form";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { formatDateBR } from "@/lib/format/date";

export const metadata: Metadata = { title: "Detalhes do inquilino" };
export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string }>;
};

export default async function InquilinoDetalhesPage({ params, searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const { data, error } = await getTenant(id);

  if (error) {
    return <p className="alert alert-error" role="alert">{error}</p>;
  }
  if (!data) {
    notFound();
  }

  const deleteAction = deleteTenantAction.bind(null, data.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inquilinos"
        title={data.full_name}
        description="Detalhes do cadastro do inquilino."
        actions={
          <>
            <Link href="/inquilinos" className="btn btn-secondary">Voltar</Link>
            <Link href={`/inquilinos/${data.id}/editar`} className="btn btn-primary">Editar</Link>
          </>
        }
      />

      {sp.erro === "excluir" ? (
        <p className="alert alert-error" role="alert">
          Não foi possível excluir o inquilino. Ele pode estar vinculado a contratos existentes.
        </p>
      ) : null}

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="card card-pad lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Informações</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Status</dt><dd className="mt-1"><StatusBadge kind="tenant" status={data.status} /></dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Documento</dt><dd className="mt-1 text-sm text-foreground">{data.document ?? "-"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">E-mail</dt><dd className="mt-1 text-sm text-foreground">{data.email ?? "-"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Telefone / WhatsApp</dt><dd className="mt-1 text-sm text-foreground">{data.phone ?? "-"}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Criado em</dt><dd className="mt-1 text-sm text-foreground">{formatDateBR(data.created_at)}</dd></div>
            <div><dt className="text-xs uppercase tracking-wide text-muted-foreground">Atualizado em</dt><dd className="mt-1 text-sm text-foreground">{formatDateBR(data.updated_at)}</dd></div>
          </dl>
          <div className="mt-5">
            <h3 className="text-xs uppercase tracking-wide text-muted-foreground">Observações</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{data.notes ?? "Nenhuma observação informada."}</p>
          </div>
        </article>

        <article className="rounded-2xl border border-border bg-surface/80 p-5">
          <h2 className="text-sm font-semibold text-foreground">Ações</h2>
          <p className="mt-2 text-sm text-muted">A exclusão remove o cadastro se não houver vínculos que impeçam a operação.</p>
          <div className="mt-4">
            <ConfirmForm action={deleteAction} triggerLabel="Excluir inquilino" title="Excluir inquilino?" description="Esta ação remove o cadastro definitivamente e não pode ser desfeita. A exclusão é bloqueada se houver vínculos que a impeçam." />
          </div>
        </article>
      </section>
    </div>
  );
}
