import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { listProperties } from "@/app/(app)/imoveis/actions";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";

export const metadata: Metadata = { title: "Imóveis" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ q?: string; status?: string; sucesso?: string }>;
};

export default async function ImoveisPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;
  const q = params.q ?? "";
  const status = params.status ?? "";
  const { data, error } = await listProperties(q, status);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cadastro"
        title="Imóveis"
        description="Gerencie os imóveis, acompanhe status e vincule proprietários quando aplicável."
        actions={
          <Link href="/imoveis/novo" className="btn btn-primary">
            Novo imóvel
          </Link>
        }
      />

      {params.sucesso === "excluido" ? (
        <p className="alert alert-success">Imóvel excluído com sucesso.</p>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface/80 p-4 sm:p-5">
        <form className="grid gap-3 sm:grid-cols-[1fr_220px_auto]" method="get">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Buscar por título, endereço, bairro ou cidade"
            className="input"
          />
          <select
            name="status"
            defaultValue={status}
            className="input"
          >
            <option value="">Todos os status</option>
            <option value="vacant">Disponível</option>
            <option value="occupied">Ocupado</option>
            <option value="maintenance">Manutenção</option>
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
          <h2 className="text-base font-semibold text-foreground">Nenhum imóvel encontrado</h2>
          <p className="mt-2 text-sm text-muted">Cadastre o primeiro imóvel para iniciar os vínculos com contratos.</p>
          <div className="mt-4">
            <Link href="/imoveis/novo" className="btn btn-primary">Cadastrar imóvel</Link>
          </div>
        </section>
      ) : null}

      {data.length > 0 ? (
        <section className="table-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Imóvel</th>
                  <th className="px-4 py-3 font-medium">Localização</th>
                  <th className="px-4 py-3 font-medium">Proprietário</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.map((property) => (
                  <tr key={property.id} className="table-row">
                    <td className="px-4 py-3 font-medium text-foreground">{property.title}</td>
                    <td className="px-4 py-3 text-muted">
                      <div>{property.city ?? "-"}{property.state ? `/${property.state}` : ""}</div>
                      <div className="text-xs text-muted-foreground">{property.neighborhood ?? property.address_line ?? "-"}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">{property.property_owner?.full_name ?? "—"}</td>
                    <td className="px-4 py-3"><StatusBadge kind="property" status={property.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/imoveis/${property.id}`} className="btn btn-secondary btn-sm">Detalhes</Link>
                        <Link href={`/imoveis/${property.id}/editar`} className="btn btn-secondary btn-sm">Editar</Link>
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
