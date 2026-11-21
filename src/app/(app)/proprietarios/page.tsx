import type { Metadata } from "next";
import type { JSX } from "react";

import { Landmark, Plus } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";

import { listOwners } from "@/app/(app)/proprietarios/actions";
import { PageHeader } from "@/components/domain/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Proprietários" };
export const instant = false;

type PageProps = { searchParams: Promise<{ q?: string; status?: string; page?: string; sucesso?: string }> };

export default async function ProprietariosPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;
  const q = params.q ?? "";
  const status = params.status ?? "";
  const { data, error } = await listOwners(q, status);
  const paged = paginate(data, params.page);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Gestão imobiliária"
        title="Proprietários"
        description="Cadastre os proprietários dos imóveis administrados e acompanhe quantos imóveis cada um possui."
        actions={<Link href="/proprietarios/novo" className="btn btn-primary"><Plus className="h-4 w-4" aria-hidden="true" />Novo proprietário</Link>}
      />

      {params.sucesso === "excluido" ? <p className="alert alert-success" role="status">Proprietário excluído com sucesso.</p> : null}

      <section className="card p-4 sm:p-5">
        <form className="grid gap-3 sm:grid-cols-[1fr_200px_auto]" method="get">
          <input type="search" name="q" defaultValue={q} placeholder="Buscar por nome, e-mail, documento ou telefone" aria-label="Buscar proprietários" className="input" />
          <select name="status" defaultValue={status} aria-label="Situação" className="input">
            <option value="">Todas as situações</option>
            <option value="active">Ativos</option>
            <option value="inactive">Inativos</option>
          </select>
          <button type="submit" className="btn btn-secondary btn-lg">Filtrar</button>
        </form>
      </section>

      {error ? <p className="alert alert-error" role="alert">{error}</p> : null}

      {!error && data.length === 0 ? (
        <EmptyState
          icon={<Landmark className="h-5 w-5" />}
          title={q || status ? "Nenhum proprietário encontrado" : "Nenhum proprietário cadastrado"}
          description={q || status ? "Ajuste os filtros para ver outros resultados." : "Cadastre o primeiro proprietário para vinculá-lo aos imóveis."}
          action={<Link href="/proprietarios/novo" className="btn btn-primary">Cadastrar proprietário</Link>}
        />
      ) : null}

      {paged.rows.length > 0 ? (
        <section className="table-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Proprietário</th>
                  <th className="px-4 py-3 font-medium">Contato</th>
                  <th className="px-4 py-3 font-medium">Imóveis</th>
                  <th className="px-4 py-3 font-medium">Situação</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {paged.rows.map((owner) => (
                  <tr key={owner.id} className="table-row">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{owner.full_name}</div>
                      <div className="text-xs text-muted-foreground">{owner.document ?? "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">
                      <div>{owner.email ?? "—"}</div>
                      <div className="text-xs text-muted-foreground">{owner.phone ?? "—"}</div>
                    </td>
                    <td className="px-4 py-3 text-muted">{owner.properties_count}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${owner.is_active ? "border-success/30 bg-success/10 text-success" : "border-border-subtle bg-surface-elevated/60 text-muted"}`}>
                        {owner.is_active ? "Ativo" : "Inativo"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/proprietarios/${owner.id}`} className="btn btn-secondary btn-sm">Detalhes</Link>
                        <Link href={`/proprietarios/${owner.id}/editar`} className="btn btn-secondary btn-sm">Editar</Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination basePath="/proprietarios" params={{ q, status }} page={paged.page} pageSize={paged.pageSize} total={paged.total} />
        </section>
      ) : null}
    </div>
  );
}
