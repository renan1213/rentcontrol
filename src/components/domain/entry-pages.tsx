import type { JSX } from "react";

import { Plus, TrendingDown, TrendingUp } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import type { EntryKind, EntryStatus } from "@/app/(app)/lancamentos/config";

import { deleteEntryAction, getEntry, listCategories, listEntries, listPropertyOptions, saveEntryAction } from "@/app/(app)/lancamentos/actions";
import { ENTRY_CONFIG } from "@/app/(app)/lancamentos/config";
import { PageHeader } from "@/components/domain/page-header";
import { EntryForm } from "@/components/domain/entry-form";
import { ConfirmForm } from "@/components/ui/confirm-form";
import { EmptyState } from "@/components/ui/empty-state";
import { Pagination, paginate } from "@/components/ui/pagination";
import { formatBRLFromCents } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { todayISO } from "@/lib/period";

const statusTone: Record<EntryStatus, string> = {
  received: "border-success/30 bg-success/10 text-success",
  paid: "border-success/30 bg-success/10 text-success",
  pending: "border-warning/30 bg-warning/10 text-warning",
  cancelled: "border-border-subtle bg-surface-elevated/60 text-muted",
};

export type EntryListSearch = {
  q?: string;
  status?: string;
  categoria?: string;
  de?: string;
  ate?: string;
  page?: string;
  sucesso?: string;
  erro?: string;
};

export async function EntryListPage({ kind, search }: { kind: EntryKind; search: EntryListSearch }): Promise<JSX.Element> {
  const c = ENTRY_CONFIG[kind];
  const [{ data, error }, categories] = await Promise.all([
    listEntries(kind, search),
    listCategories(kind),
  ]);
  const paged = paginate(data, search.page);
  const Icon = kind === "revenue" ? TrendingUp : TrendingDown;
  const toCents = (v: string | number): number => Math.round(Number(v) * 100);
  const doneC = data.filter((e) => e.status === c.doneStatus).reduce((a, e) => a + toCents(e.amount), 0);
  const pendingC = data.filter((e) => e.status === "pending").reduce((a, e) => a + toCents(e.amount), 0);
  const filtered = Boolean(search.q || search.status || search.categoria || search.de || search.ate);
  const successMsg: Record<string, string> = {
    criado: `${c.singular[0].toUpperCase()}${c.singular.slice(1)} cadastrada com sucesso.`,
    atualizado: `${c.singular[0].toUpperCase()}${c.singular.slice(1)} atualizada com sucesso.`,
    excluido: `${c.singular[0].toUpperCase()}${c.singular.slice(1)} excluída com sucesso.`,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Financeiro"
        title={c.plural}
        description={
          kind === "revenue"
            ? "Receitas avulsas lançadas manualmente. Os aluguéis recebidos são registrados em Cobranças e já entram nos relatórios."
            : "Controle as despesas dos imóveis e da operação, com categoria, situação e vínculo opcional ao imóvel."
        }
        actions={<Link href={`${c.basePath}/nova`} className="btn btn-primary"><Plus className="h-4 w-4" aria-hidden="true" />{c.newLabel}</Link>}
      />

      {search.sucesso && successMsg[search.sucesso] ? <p className="alert alert-success" role="status">{successMsg[search.sucesso]}</p> : null}
      {search.erro === "excluir" ? <p className="alert alert-error" role="alert">Não foi possível excluir o registro.</p> : null}

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="card card-pad"><p className="kbd-label">{kind === "revenue" ? "Recebido" : "Pago"} (filtro atual)</p><p className="mt-2 text-xl font-semibold text-foreground">{formatBRLFromCents(doneC)}</p></div>
        <div className="card card-pad"><p className="kbd-label">Pendente (filtro atual)</p><p className="mt-2 text-xl font-semibold text-foreground">{formatBRLFromCents(pendingC)}</p></div>
        <div className="card card-pad"><p className="kbd-label">Registros</p><p className="mt-2 text-xl font-semibold text-foreground">{data.length}</p></div>
      </section>

      <section className="card p-4 sm:p-5">
        <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_160px_180px_150px_150px_auto]">
          <input type="search" name="q" defaultValue={search.q ?? ""} placeholder="Buscar por descrição" aria-label="Buscar por descrição" className="input" />
          <select name="status" defaultValue={search.status ?? ""} aria-label="Situação" className="input">
            <option value="">Todas as situações</option>
            {c.statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <select name="categoria" defaultValue={search.categoria ?? ""} aria-label="Categoria" className="input">
            <option value="">Todas as categorias</option>
            {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
          </select>
          <input type="date" name="de" defaultValue={search.de ?? ""} aria-label="Data inicial" className="input" />
          <input type="date" name="ate" defaultValue={search.ate ?? ""} aria-label="Data final" className="input" />
          <button type="submit" className="btn btn-secondary btn-lg">Filtrar</button>
        </form>
      </section>

      {error ? <p className="alert alert-error" role="alert">{error}</p> : null}

      {!error && data.length === 0 ? (
        <EmptyState
          icon={<Icon className="h-5 w-5" />}
          title={filtered ? `Nenhuma ${c.singular} encontrada` : `Nenhuma ${c.singular} registrada`}
          description={filtered ? "Ajuste os filtros para ver outros resultados." : `Registre a primeira ${c.singular} para acompanhar o resultado financeiro.`}
          action={<Link href={`${c.basePath}/nova`} className="btn btn-primary">{c.newLabel}</Link>}
        />
      ) : null}

      {paged.rows.length > 0 ? (
        <section className="table-card">
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-4 py-3 font-medium">Descrição</th>
                  <th className="px-4 py-3 font-medium">Categoria</th>
                  <th className="px-4 py-3 font-medium">Imóvel</th>
                  <th className="px-4 py-3 font-medium">Data</th>
                  <th className="px-4 py-3 font-medium">Situação</th>
                  <th className="px-4 py-3 text-right font-medium">Valor</th>
                  <th className="px-4 py-3 text-right font-medium">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {paged.rows.map((e) => (
                  <tr key={e.id} className="table-row">
                    <td className="px-4 py-3 font-medium text-foreground">{e.description}</td>
                    <td className="px-4 py-3 text-muted">{e.category_name ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{e.property_title ?? "—"}</td>
                    <td className="px-4 py-3 text-muted">{formatDateBR(e.date)}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium ${statusTone[e.status]}`}>
                        {c.statuses.find((s) => s.value === e.status)?.label ?? e.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-foreground">{formatBRLFromCents(toCents(e.amount))}</td>
                    <td className="px-4 py-3"><div className="flex justify-end"><Link href={`${c.basePath}/${e.id}/editar`} className="btn btn-secondary btn-sm">Editar</Link></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination basePath={c.basePath} params={{ q: search.q, status: search.status, categoria: search.categoria, de: search.de, ate: search.ate }} page={paged.page} pageSize={paged.pageSize} total={paged.total} />
        </section>
      ) : null}
    </div>
  );
}

export async function EntryCreatePage({ kind }: { kind: EntryKind }): Promise<JSX.Element> {
  const c = ENTRY_CONFIG[kind];
  const [categories, properties] = await Promise.all([listCategories(kind), listPropertyOptions()]);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow={c.plural} title={c.newLabel} description="Preencha os dados do lançamento." actions={<Link href={c.basePath} className="btn btn-secondary">Voltar</Link>} />
      <EntryForm kind={kind} action={saveEntryAction.bind(null, kind, null)} categories={categories} properties={properties} defaultDate={todayISO()} submitLabel={`Salvar ${c.singular}`} />
    </div>
  );
}

export async function EntryEditPage({ kind, id, erro }: { kind: EntryKind; id: string; erro?: string }): Promise<JSX.Element> {
  const c = ENTRY_CONFIG[kind];
  const [{ data, error }, categories, properties] = await Promise.all([getEntry(kind, id), listCategories(kind), listPropertyOptions()]);
  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!data) notFound();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={c.plural}
        title={`Editar ${c.singular}`}
        actions={<Link href={c.basePath} className="btn btn-secondary">Voltar</Link>}
      />
      {erro === "excluir" ? <p className="alert alert-error" role="alert">Não foi possível excluir o registro.</p> : null}
      <EntryForm kind={kind} action={saveEntryAction.bind(null, kind, data.id)} categories={categories} properties={properties} initialData={data} defaultDate={todayISO()} submitLabel="Salvar alterações" />
      <section className="card card-pad flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-foreground">Excluir {c.singular}</h2>
          <p className="mt-1 text-sm text-muted">Esta ação remove o lançamento definitivamente. Para manter o histórico, prefira marcar como cancelada.</p>
        </div>
        <div className="sm:w-56">
          <ConfirmForm action={deleteEntryAction.bind(null, kind, data.id)} triggerLabel={`Excluir ${c.singular}`} title={`Excluir ${c.singular}?`} description={`"${data.description}" será removida permanentemente. Esta ação não pode ser desfeita.`} />
        </div>
      </section>
    </div>
  );
}
