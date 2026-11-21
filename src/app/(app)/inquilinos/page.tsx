import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { listTenants } from "@/app/(app)/inquilinos/actions";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";

export const metadata: Metadata = { title: "Inquilinos" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ q?: string; status?: string; sucesso?: string; erro?: string }>;
};

export default async function InquilinosPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;
  const q = params.q ?? "";
  const status = params.status ?? "";
  const { data, error } = await listTenants(q, status);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cadastro"
        title="Inquilinos"
        description="Gerencie os inquilinos vinculados aos contratos e acompanhe informações de contato."
        actions={
          <Link href="/inquilinos/novo" className="btn btn-primary">
            Novo inquilino
          </Link>
        }
      />

      {params.sucesso === "excluido" ? (
        <p className="alert alert-success">Inquilino excluído com sucesso.</p>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface/80 p-4 sm:p-5">
        <form className="grid gap-3 sm:grid-cols-[1fr_220px_auto]" method="get">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Buscar por nome, e-mail, documento ou telefone"
            className="input"
          />
          <select
            name="status"
            defaultValue={status}
            className="input"
          >
            <option value="">Todos os status</option>
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </select>
          <button type="submit" className="btn btn-secondary btn-lg">
            Filtrar
          </button>
        </form>
      </section>

      {error ? (
        <p className="alert alert-error" role="alert">{error}</p>
      ) : null}

      {!error && data.length === 0 ? (
        <section className="empty-state">
          <h2 className="text-base font-semibold text-foreground">Nenhum inquilino encontrado</h2>
          <p className="mt-2 text-sm text-muted">Cadastre o primeiro inquilino para vinculá-lo aos contratos quando necessário.</p>
          <div className="mt-4">
            <Link href="/inquilinos/novo" className="btn btn-primary">Cadastrar inquilino</Link>
          </div>
        </section>
      ) : null}

      {data.length > 0 ? (
        <section className="table-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Nome</th>
                  <th className="px-4 py-3 font-medium">Contato</th>
                  <th className="px-4 py-3 font-medium">Documento</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.map((tenant) => (
                  <tr key={tenant.id} className="table-row">
                    <td className="px-4 py-3 font-medium text-foreground">{tenant.full_name}</td>
                    <td className="px-4 py-3 text-muted">
                      <div>{tenant.email ?? "-"}</div>
                      <div className="text-xs text-muted-foreground">{tenant.phone ?? "-"}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">{tenant.document ?? "-"}</td>
                    <td className="px-4 py-3"><StatusBadge kind="tenant" status={tenant.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/inquilinos/${tenant.id}`} className="btn btn-secondary btn-sm">Detalhes</Link>
                        <Link href={`/inquilinos/${tenant.id}/editar`} className="btn btn-secondary btn-sm">Editar</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
