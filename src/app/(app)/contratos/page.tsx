import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { listContracts } from "@/app/(app)/contratos/actions";
import { PageHeader } from "@/components/domain/page-header";
import { StatusBadge } from "@/components/domain/status-badge";
import { formatBRL } from "@/lib/format/currency";

export const metadata: Metadata = { title: "Contratos" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ q?: string; status?: string; sucesso?: string }>;
};

export default async function ContratosPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;
  const q = params.q ?? "";
  const status = params.status ?? "";
  const { data, error } = await listContracts(q, status);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Cadastro"
        title="Contratos"
        description="Gerencie contratos vinculando imóveis e inquilinos, com valor e vencimento definidos."
        actions={
          <Link href="/contratos/novo" className="btn btn-primary">
            Novo contrato
          </Link>
        }
      />

      {params.sucesso === "excluido" ? (
        <p className="alert alert-success">Contrato excluído com sucesso.</p>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface/80 p-4 sm:p-5">
        <form className="grid gap-3 sm:grid-cols-[1fr_220px_auto]" method="get">
          <input
            type="text"
            name="q"
            defaultValue={q}
            placeholder="Buscar por imóvel ou inquilino"
            className="input"
          />
          <select
            name="status"
            defaultValue={status}
            className="input"
          >
            <option value="">Todos os status</option>
            <option value="draft">Rascunho</option>
            <option value="active">Ativo</option>
            <option value="ended">Encerrado</option>
            <option value="cancelled">Cancelado</option>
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
          <h2 className="text-base font-semibold text-foreground">Nenhum contrato encontrado</h2>
          <p className="mt-2 text-sm text-muted">Cadastre imóveis e inquilinos e crie o primeiro contrato para vincular as partes.</p>
          <div className="mt-4">
            <Link href="/contratos/novo" className="btn btn-primary">Cadastrar contrato</Link>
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
                  <th className="px-4 py-3 font-medium">Inquilino</th>
                  <th className="px-4 py-3 font-medium">Valor</th>
                  <th className="px-4 py-3 font-medium">Vencimento</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {data.map((contract) => (
                  <tr key={contract.id} className="table-row">
                    <td className="px-4 py-3 font-medium text-foreground">{contract.property?.title ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{contract.tenant?.full_name ?? "—"}</td>
                    <td className="px-4 py-3 text-foreground">{formatBRL(contract.rent_amount)}</td>
                    <td className="px-4 py-3 text-muted">Dia {contract.due_day}</td>
                    <td className="px-4 py-3"><StatusBadge kind="contract" status={contract.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <Link href={`/contratos/${contract.id}`} className="btn btn-secondary btn-sm">Detalhes</Link>
                        <Link href={`/contratos/${contract.id}/editar`} className="btn btn-secondary btn-sm">Editar</Link>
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
