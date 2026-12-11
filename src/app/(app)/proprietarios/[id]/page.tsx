import type { Metadata } from "next";
import type { JSX } from "react";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { deleteOwnerAction, getOwner, listOwnerProperties } from "@/app/(app)/proprietarios/actions";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { ConfirmForm } from "@/components/ui/confirm-form";
import { EmptyState } from "@/components/ui/empty-state";
import { formatDateBR } from "@/lib/format/date";

export const metadata: Metadata = { title: "Proprietário" };
export const instant = false;

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; sucesso?: string }>;
};

export default async function ProprietarioDetalhePage({ params, searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const { data, error } = await getOwner(id);
  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!data) notFound();
  const properties = await listOwnerProperties(data.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Proprietários"
        title={data.full_name}
        description="Dados do proprietário e imóveis vinculados."
        actions={
          <>
            <Link href="/proprietarios" className="btn btn-secondary">Voltar</Link>
            <Link href={`/proprietarios/${data.id}/editar`} className="btn btn-primary">Editar</Link>
          </>
        }
      />
      {sp.sucesso ? <p className="alert alert-success" role="status">Proprietário {sp.sucesso === "criado" ? "cadastrado" : "atualizado"} com sucesso.</p> : null}
      {sp.erro === "excluir" ? <p className="alert alert-error" role="alert">Não foi possível excluir o proprietário.</p> : null}

      <section className="grid gap-4 lg:grid-cols-3">
        <article className="card card-pad lg:col-span-2">
          <h2 className="text-sm font-semibold text-foreground">Informações</h2>
          <dl className="mt-4 grid gap-4 sm:grid-cols-2">
            <div><dt className="kbd-label">{data.document_data?.person_type === "company" || (data.document?.replace(/\D/g, "").length ?? 0) === 14 ? "CNPJ" : "CPF"}</dt><dd className="mt-1 text-sm text-foreground">{data.document ?? "—"}</dd></div>
            <div><dt className="kbd-label">Tipo</dt><dd className="mt-1 text-sm text-foreground">{data.document_data?.person_type === "company" || (data.document?.replace(/\D/g, "").length ?? 0) === 14 ? "Pessoa jurídica" : "Pessoa física"}</dd></div>
            <div className="sm:col-span-2"><dt className="kbd-label">Endereço</dt><dd className="mt-1 text-sm text-foreground">{data.document_data?.address || "—"}</dd></div>
            <div><dt className="kbd-label">Situação</dt><dd className="mt-1 text-sm text-foreground">{data.is_active ? "Ativo" : "Inativo"}</dd></div>
            <div><dt className="kbd-label">E-mail</dt><dd className="mt-1 text-sm text-foreground">{data.email ?? "—"}</dd></div>
            <div><dt className="kbd-label">Telefone</dt><dd className="mt-1 text-sm text-foreground">{data.phone ?? "—"}</dd></div>
            <div><dt className="kbd-label">Cadastrado em</dt><dd className="mt-1 text-sm text-foreground">{formatDateBR(data.created_at)}</dd></div>
            <div><dt className="kbd-label">Atualizado em</dt><dd className="mt-1 text-sm text-foreground">{formatDateBR(data.updated_at)}</dd></div>
          </dl>
          <div className="mt-5">
            <h3 className="kbd-label">Observações</h3>
            <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{data.notes ?? "Nenhuma observação informada."}</p>
          </div>
        </article>

        <article className="card card-pad">
          <h2 className="text-sm font-semibold text-foreground">Ações</h2>
          <p className="mt-2 text-sm text-muted">Ao excluir, os imóveis vinculados permanecem cadastrados, apenas sem proprietário.</p>
          <div className="mt-4">
            <ConfirmForm
              action={deleteOwnerAction.bind(null, data.id)}
              triggerLabel="Excluir proprietário"
              title="Excluir proprietário?"
              description={`"${data.full_name}" será removido. Os imóveis vinculados continuarão cadastrados, sem proprietário. Esta ação não pode ser desfeita.`}
            />
          </div>
        </article>
      </section>

      <section className="table-card">
        <div className="divider-b px-5 py-4"><h2 className="text-sm font-semibold text-foreground">Imóveis vinculados</h2></div>
        {properties.length === 0 ? (
          <div className="p-5"><EmptyState compact title="Nenhum imóvel vinculado" description="Vincule este proprietário ao cadastrar ou editar um imóvel." /></div>
        ) : (
          <ul className="divide-y divide-border-subtle">
            {properties.map((p) => (
              <li key={p.id} className="table-row flex items-center justify-between gap-3 px-5 py-3">
                <Link href={`/imoveis/${p.id}`} className="min-w-0 text-sm hover:text-accent">
                  <span className="block truncate font-medium text-foreground">{p.title}</span>
                  <span className="block text-xs text-muted-foreground">{[p.city, p.state].filter(Boolean).join("/") || "—"}</span>
                </Link>
                <StatusBadge kind="property" status={p.status} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
