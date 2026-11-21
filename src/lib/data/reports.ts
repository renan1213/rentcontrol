import type { RentChargeComputedStatus } from "@/lib/domain/types";
import type { ResolvedPeriod } from "@/lib/period";

import {
  loadCharges,
  loadExpenses,
  loadPayments,
  loadRevenues,
  paymentMethodLabel,
  sum,
  sumBy,
  type ChargeFlat,
} from "@/lib/data/finance";
import { buildBuckets } from "@/lib/data/series";
import { diffDays, todayISO } from "@/lib/period";
import { rethrowIfRedirect } from "@/lib/server/auth";
import { logSupabaseError } from "@/lib/supabase/errors";
import { createClient } from "@/lib/supabase/server";

export type ReportKey =
  | "receitas"
  | "despesas"
  | "resultado"
  | "cobrancas"
  | "inadimplencia"
  | "pagamentos"
  | "imoveis"
  | "inquilinos"
  | "contratos";

export const REPORT_TABS: Array<{ key: ReportKey; label: string }> = [
  { key: "receitas", label: "Receitas" },
  { key: "despesas", label: "Despesas" },
  { key: "resultado", label: "Resultado" },
  { key: "cobrancas", label: "Cobranças" },
  { key: "inadimplencia", label: "Inadimplência" },
  { key: "pagamentos", label: "Pagamentos" },
  { key: "imoveis", label: "Por imóvel" },
  { key: "inquilinos", label: "Por inquilino" },
  { key: "contratos", label: "Por contrato" },
];

export function isReportKey(value: string | undefined): value is ReportKey {
  return REPORT_TABS.some((t) => t.key === value);
}

export type ColumnKind = "text" | "money" | "date" | "int";
export type ReportColumn = { key: string; label: string; kind: ColumnKind; align?: "right" };
/** Money cells are integer cents; date cells are YYYY-MM-DD. */
export type ReportRow = Record<string, string | number>;

export type ReportSummary = { label: string; value: number; format: "currency" | "integer"; tone?: "default" | "success" | "danger" | "warning" };

export type ReportChart =
  | { type: "bars"; title: string; seriesLabel: string; data: Array<{ label: string; value: number }> }
  | { type: "grouped"; title: string; aLabel: string; bLabel: string; data: Array<{ label: string; a: number; b: number }> }
  | { type: "donut"; title: string; centerLabel: string; segments: Array<{ label: string; value: number; color: string }> }
  | { type: "hbar"; title: string; format: "currency" | "integer"; items: Array<{ label: string; value: number; color?: string }> };

export type ReportResult = {
  key: ReportKey;
  title: string;
  description: string;
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: ReportSummary[];
  chart: ReportChart | null;
  error: string | null;
};

const CHARGE_STATUS_LABEL: Record<RentChargeComputedStatus, string> = {
  open: "Pendente",
  partial: "Parcial",
  overdue: "Atrasada",
  partial_overdue: "Parcial e atrasada",
  paid: "Paga",
};

const CONTRACT_STATUS_LABEL: Record<string, string> = {
  draft: "Rascunho",
  active: "Ativo",
  ended: "Encerrado",
  cancelled: "Cancelado",
};

const EXPENSE_STATUS_LABEL: Record<string, string> = { paid: "Paga", pending: "Pendente", cancelled: "Cancelada" };

function empty(key: ReportKey, title: string, description: string, error: string | null): ReportResult {
  return { key, title, description, columns: [], rows: [], summary: [], chart: null, error };
}

const LOAD_ERROR = "Não foi possível carregar este relatório. Tente novamente.";

function topN<T extends { value: number }>(items: T[], n: number): T[] {
  return [...items].sort((a, b) => b.value - a.value).slice(0, n);
}

export async function buildReport(key: ReportKey, period: ResolvedPeriod): Promise<ReportResult> {
  try {
    switch (key) {
      case "receitas":
        return await receitas(period);
      case "despesas":
        return await despesas(period);
      case "resultado":
        return await resultado(period);
      case "cobrancas":
        return await cobrancas(period);
      case "inadimplencia":
        return await inadimplencia(period);
      case "pagamentos":
        return await pagamentos(period);
      case "imoveis":
        return await porImovel(period);
      case "inquilinos":
        return await porInquilino(period);
      case "contratos":
        return await porContrato(period);
    }
  } catch (error) {
    rethrowIfRedirect(error);
    logSupabaseError("buildReport", error);
    return empty(key, REPORT_TABS.find((t) => t.key === key)?.label ?? "Relatório", "", LOAD_ERROR);
  }
}

async function receitas(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório de receitas";
  const description = "Aluguéis recebidos (por data do pagamento registrado) somados às receitas avulsas efetivadas no período.";
  const [pay, rev] = await Promise.all([loadPayments(p.from, p.to), loadRevenues(p.from, p.to)]);
  if (pay.error || rev.error) {
    if (pay.error) logSupabaseError("receitas", pay.error);
    if (rev.error) logSupabaseError("receitas", rev.error);
    return empty("receitas", title, description, LOAD_ERROR);
  }
  const revReceived = rev.data.filter((r) => r.status === "received");
  const revPending = rev.data.filter((r) => r.status === "pending");

  const rows: ReportRow[] = [
    ...pay.data.map((x) => ({ date: x.paidDate, origin: "Aluguel", description: `${x.tenantName} · ${x.competence}`, detail: x.propertyTitle, method: paymentMethodLabel(x.method), amount: x.amountC })),
    ...revReceived.map((x) => ({ date: x.date, origin: "Receita avulsa", description: x.description, detail: x.categoryName, method: "—", amount: x.amountC })),
  ].sort((a, b) => (String(a.date) < String(b.date) ? 1 : -1));

  const monthly = diffDays(p.from, p.to) + 1 > 62;
  const buckets = buildBuckets(p.from, p.to);
  const byKey = sumBy(rows, (r) => (monthly ? String(r.date).slice(0, 7) : String(r.date)), (r) => Number(r.amount));
  const total = sum(rows, (r) => Number(r.amount));

  return {
    key: "receitas", title, description,
    columns: [
      { key: "date", label: "Data", kind: "date" },
      { key: "origin", label: "Origem", kind: "text" },
      { key: "description", label: "Descrição", kind: "text" },
      { key: "detail", label: "Imóvel / Categoria", kind: "text" },
      { key: "method", label: "Forma", kind: "text" },
      { key: "amount", label: "Valor", kind: "money", align: "right" },
    ],
    rows,
    summary: [
      { label: "Total de receitas", value: total / 100, format: "currency", tone: "success" },
      { label: "Aluguéis recebidos", value: sum(pay.data, (x) => x.amountC) / 100, format: "currency" },
      { label: "Receitas avulsas", value: sum(revReceived, (x) => x.amountC) / 100, format: "currency" },
      { label: "Receitas pendentes (não somadas)", value: sum(revPending, (x) => x.amountC) / 100, format: "currency", tone: "warning" },
    ],
    chart: { type: "bars", title: monthly ? "Receitas por mês" : "Receitas por dia", seriesLabel: "Receitas", data: buckets.map((b) => ({ label: b.label, value: (byKey.get(b.key) ?? 0) / 100 })) },
    error: null,
  };
}

async function despesas(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório de despesas";
  const description = "Despesas lançadas no período, por data da despesa. Despesas canceladas não são consideradas.";
  const exp = await loadExpenses(p.from, p.to);
  if (exp.error) {
    logSupabaseError("despesas", exp.error);
    return empty("despesas", title, description, LOAD_ERROR);
  }
  const valid = exp.data.filter((e) => e.status !== "cancelled").sort((a, b) => (a.date < b.date ? 1 : -1));
  const byCategory = sumBy(valid, (e) => e.categoryName, (e) => e.amountC);
  return {
    key: "despesas", title, description,
    columns: [
      { key: "date", label: "Data", kind: "date" },
      { key: "description", label: "Descrição", kind: "text" },
      { key: "category", label: "Categoria", kind: "text" },
      { key: "property", label: "Imóvel", kind: "text" },
      { key: "status", label: "Situação", kind: "text" },
      { key: "amount", label: "Valor", kind: "money", align: "right" },
    ],
    rows: valid.map((e) => ({ date: e.date, description: e.description, category: e.categoryName, property: e.propertyTitle, status: EXPENSE_STATUS_LABEL[e.status] ?? e.status, amount: e.amountC })),
    summary: [
      { label: "Total de despesas", value: sum(valid, (e) => e.amountC) / 100, format: "currency", tone: "danger" },
      { label: "Pagas", value: sum(valid.filter((e) => e.status === "paid"), (e) => e.amountC) / 100, format: "currency" },
      { label: "Pendentes", value: sum(valid.filter((e) => e.status === "pending"), (e) => e.amountC) / 100, format: "currency", tone: "warning" },
      { label: "Lançamentos", value: valid.length, format: "integer" },
    ],
    chart: { type: "hbar", title: "Despesas por categoria", format: "currency", items: topN([...byCategory.entries()].map(([label, value]) => ({ label, value: value / 100, color: "var(--chart-4)" })), 8) },
    error: null,
  };
}

async function resultado(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Resultado financeiro";
  const description = "Receitas efetivadas (aluguéis recebidos + receitas avulsas recebidas) menos despesas pagas, por período.";
  const [pay, rev, exp] = await Promise.all([loadPayments(p.from, p.to), loadRevenues(p.from, p.to), loadExpenses(p.from, p.to)]);
  if (pay.error || rev.error || exp.error) {
    if (pay.error) logSupabaseError("resultado", pay.error);
    if (rev.error) logSupabaseError("resultado", rev.error);
    if (exp.error) logSupabaseError("resultado", exp.error);
    return empty("resultado", title, description, LOAD_ERROR);
  }
  const monthly = diffDays(p.from, p.to) + 1 > 62;
  const k = (d: string): string => (monthly ? d.slice(0, 7) : d);
  const rentBy = sumBy(pay.data, (x) => k(x.paidDate), (x) => x.amountC);
  const revBy = sumBy(rev.data.filter((r) => r.status === "received"), (x) => k(x.date), (x) => x.amountC);
  const expBy = sumBy(exp.data.filter((e) => e.status === "paid"), (x) => k(x.date), (x) => x.amountC);
  const buckets = buildBuckets(p.from, p.to);
  const rows: ReportRow[] = buckets.map((b) => {
    const r = (rentBy.get(b.key) ?? 0) + (revBy.get(b.key) ?? 0);
    const d = expBy.get(b.key) ?? 0;
    return { period: b.label, revenue: r, expenses: d, result: r - d };
  });
  const totalRev = sum(rows, (r) => Number(r.revenue));
  const totalExp = sum(rows, (r) => Number(r.expenses));
  return {
    key: "resultado", title, description,
    columns: [
      { key: "period", label: "Período", kind: "text" },
      { key: "revenue", label: "Receitas", kind: "money", align: "right" },
      { key: "expenses", label: "Despesas", kind: "money", align: "right" },
      { key: "result", label: "Resultado", kind: "money", align: "right" },
    ],
    rows,
    summary: [
      { label: "Receitas", value: totalRev / 100, format: "currency", tone: "success" },
      { label: "Despesas", value: totalExp / 100, format: "currency", tone: "danger" },
      { label: "Resultado", value: (totalRev - totalExp) / 100, format: "currency", tone: totalRev - totalExp >= 0 ? "success" : "danger" },
    ],
    chart: { type: "grouped", title: monthly ? "Receitas x despesas por mês" : "Receitas x despesas por dia", aLabel: "Receitas", bLabel: "Despesas", data: rows.map((r) => ({ label: String(r.period), a: Number(r.revenue) / 100, b: Number(r.expenses) / 100 })) },
    error: null,
  };
}

function chargeRows(list: ChargeFlat[]): ReportRow[] {
  return list.map((c) => ({
    competence: c.competence, property: c.propertyTitle, tenant: c.tenantName, due: c.dueDate,
    amount: c.amountC, paid: c.paidC, balance: c.balanceC, status: CHARGE_STATUS_LABEL[c.status] ?? c.status,
  }));
}

async function cobrancas(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório de cobranças";
  const description = "Cobranças com vencimento no período. Situação e saldo vêm da view rent_charges_with_status.";
  const res = await loadCharges({ dueFrom: p.from, dueTo: p.to });
  if (res.error) {
    logSupabaseError("cobrancas", res.error);
    return empty("cobrancas", title, description, LOAD_ERROR);
  }
  const list = [...res.data].sort((a, b) => (a.dueDate < b.dueDate ? 1 : -1));
  const counts = new Map<string, number>();
  for (const c of list) {
    const k = c.status === "partial_overdue" ? "overdue" : c.status;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  const defs: Array<[string, string, string]> = [["paid", "Pagas", "var(--chart-2)"], ["open", "Pendentes", "var(--chart-1)"], ["partial", "Parciais", "var(--chart-3)"], ["overdue", "Atrasadas", "var(--chart-4)"]];
  return {
    key: "cobrancas", title, description,
    columns: [
      { key: "competence", label: "Competência", kind: "text" },
      { key: "property", label: "Imóvel", kind: "text" },
      { key: "tenant", label: "Inquilino", kind: "text" },
      { key: "due", label: "Vencimento", kind: "date" },
      { key: "amount", label: "Valor", kind: "money", align: "right" },
      { key: "paid", label: "Pago", kind: "money", align: "right" },
      { key: "balance", label: "Saldo", kind: "money", align: "right" },
      { key: "status", label: "Situação", kind: "text" },
    ],
    rows: chargeRows(list),
    summary: [
      { label: "Total cobrado", value: sum(list, (c) => c.amountC) / 100, format: "currency" },
      { label: "Total pago", value: sum(list, (c) => c.paidC) / 100, format: "currency", tone: "success" },
      { label: "Saldo em aberto", value: sum(list, (c) => c.balanceC) / 100, format: "currency", tone: "warning" },
      { label: "Cobranças", value: list.length, format: "integer" },
    ],
    chart: { type: "donut", title: "Cobranças por situação", centerLabel: "cobranças", segments: defs.map(([k, label, color]) => ({ label, value: counts.get(k) ?? 0, color })).filter((s) => s.value > 0) },
    error: null,
  };
}

async function inadimplencia(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório de inadimplência";
  const description = "Cobranças vencidas com saldo em aberto hoje, com vencimento dentro do período selecionado.";
  const res = await loadCharges({ dueFrom: p.from, dueTo: p.to, onlyOpen: true });
  if (res.error) {
    logSupabaseError("inadimplencia", res.error);
    return empty("inadimplencia", title, description, LOAD_ERROR);
  }
  const today = todayISO();
  const list = res.data.filter((c) => c.isOverdue).sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1));
  const byTenant = sumBy(list, (c) => c.tenantName, (c) => c.balanceC);
  return {
    key: "inadimplencia", title, description,
    columns: [
      { key: "tenant", label: "Inquilino", kind: "text" },
      { key: "property", label: "Imóvel", kind: "text" },
      { key: "competence", label: "Competência", kind: "text" },
      { key: "due", label: "Vencimento", kind: "date" },
      { key: "days", label: "Dias em atraso", kind: "int", align: "right" },
      { key: "amount", label: "Valor", kind: "money", align: "right" },
      { key: "balance", label: "Saldo em aberto", kind: "money", align: "right" },
    ],
    rows: list.map((c) => ({ tenant: c.tenantName, property: c.propertyTitle, competence: c.competence, due: c.dueDate, days: Math.max(diffDays(c.dueDate, today), 0), amount: c.amountC, balance: c.balanceC })),
    summary: [
      { label: "Total em atraso", value: sum(list, (c) => c.balanceC) / 100, format: "currency", tone: "danger" },
      { label: "Cobranças em atraso", value: list.length, format: "integer", tone: "danger" },
      { label: "Inquilinos inadimplentes", value: byTenant.size, format: "integer", tone: "warning" },
    ],
    chart: { type: "hbar", title: "Maiores saldos em atraso por inquilino", format: "currency", items: topN([...byTenant.entries()].map(([label, value]) => ({ label, value: value / 100, color: "var(--chart-4)" })), 8) },
    error: null,
  };
}

async function pagamentos(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório de pagamentos";
  const description = "Pagamentos registrados no período, por data do pagamento.";
  const res = await loadPayments(p.from, p.to);
  if (res.error) {
    logSupabaseError("pagamentos", res.error);
    return empty("pagamentos", title, description, LOAD_ERROR);
  }
  const list = [...res.data].sort((a, b) => (a.paidDate < b.paidDate ? 1 : -1));
  const byMethod = sumBy(list, (x) => paymentMethodLabel(x.method), (x) => x.amountC);
  const total = sum(list, (x) => x.amountC);
  return {
    key: "pagamentos", title, description,
    columns: [
      { key: "date", label: "Data", kind: "date" },
      { key: "tenant", label: "Inquilino", kind: "text" },
      { key: "property", label: "Imóvel", kind: "text" },
      { key: "competence", label: "Competência", kind: "text" },
      { key: "method", label: "Forma", kind: "text" },
      { key: "amount", label: "Valor", kind: "money", align: "right" },
    ],
    rows: list.map((x) => ({ date: x.paidDate, tenant: x.tenantName, property: x.propertyTitle, competence: x.competence, method: paymentMethodLabel(x.method), amount: x.amountC })),
    summary: [
      { label: "Total recebido", value: total / 100, format: "currency", tone: "success" },
      { label: "Pagamentos", value: list.length, format: "integer" },
      { label: "Ticket médio", value: list.length > 0 ? Math.round(total / list.length) / 100 : 0, format: "currency" },
    ],
    chart: { type: "hbar", title: "Recebido por forma de pagamento", format: "currency", items: topN([...byMethod.entries()].map(([label, value]) => ({ label, value: value / 100, color: "var(--chart-1)" })), 6) },
    error: null,
  };
}

async function porImovel(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório por imóvel";
  const description = "Cobrado (vencimentos no período), recebido (pagamentos no período), receitas avulsas e despesas por imóvel.";
  const supabase = await createClient();
  const [props, charges, pay, rev, exp] = await Promise.all([
    supabase.from("properties").select("id,title").order("title", { ascending: true }).limit(5000),
    loadCharges({ dueFrom: p.from, dueTo: p.to }),
    loadPayments(p.from, p.to),
    loadRevenues(p.from, p.to),
    loadExpenses(p.from, p.to),
  ]);
  if (props.error || charges.error || pay.error || rev.error || exp.error) {
    if (props.error) logSupabaseError("porImovel", props.error);
    if (charges.error) logSupabaseError("porImovel", charges.error);
    if (pay.error) logSupabaseError("porImovel", pay.error);
    if (rev.error) logSupabaseError("porImovel", rev.error);
    if (exp.error) logSupabaseError("porImovel", exp.error);
    return empty("imoveis", title, description, LOAD_ERROR);
  }
  const rows: ReportRow[] = ((props.data ?? []) as Array<{ id: string; title: string }>).map((pr) => {
    const billed = sum(charges.data.filter((c) => c.propertyId === pr.id), (c) => c.amountC);
    const received = sum(pay.data.filter((x) => x.propertyId === pr.id), (x) => x.amountC);
    const other = sum(rev.data.filter((x) => x.propertyId === pr.id && x.status === "received"), (x) => x.amountC);
    const expenses = sum(exp.data.filter((x) => x.propertyId === pr.id && x.status === "paid"), (x) => x.amountC);
    return { property: pr.title, billed, received, other, expenses, result: received + other - expenses };
  }).filter((r) => Number(r.billed) + Number(r.received) + Number(r.other) + Number(r.expenses) > 0);
  rows.sort((a, b) => Number(b.result) - Number(a.result));
  return {
    key: "imoveis", title, description,
    columns: [
      { key: "property", label: "Imóvel", kind: "text" },
      { key: "billed", label: "Cobrado", kind: "money", align: "right" },
      { key: "received", label: "Aluguéis recebidos", kind: "money", align: "right" },
      { key: "other", label: "Receitas avulsas", kind: "money", align: "right" },
      { key: "expenses", label: "Despesas", kind: "money", align: "right" },
      { key: "result", label: "Resultado", kind: "money", align: "right" },
    ],
    rows,
    summary: [
      { label: "Cobrado", value: sum(rows, (r) => Number(r.billed)) / 100, format: "currency" },
      { label: "Recebido (aluguéis + avulsas)", value: sum(rows, (r) => Number(r.received) + Number(r.other)) / 100, format: "currency", tone: "success" },
      { label: "Despesas", value: sum(rows, (r) => Number(r.expenses)) / 100, format: "currency", tone: "danger" },
      { label: "Resultado", value: sum(rows, (r) => Number(r.result)) / 100, format: "currency" },
    ],
    chart: { type: "hbar", title: "Aluguéis recebidos por imóvel", format: "currency", items: topN(rows.map((r) => ({ label: String(r.property), value: Number(r.received) / 100, color: "var(--chart-2)" })).filter((i) => i.value > 0), 8) },
    error: null,
  };
}

async function porInquilino(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório por inquilino";
  const description = "Cobrado e saldo em aberto das cobranças com vencimento no período; recebido pelos pagamentos feitos no período.";
  const supabase = await createClient();
  const [tenants, charges, pay] = await Promise.all([
    supabase.from("tenants").select("id,full_name").order("full_name", { ascending: true }).limit(5000),
    loadCharges({ dueFrom: p.from, dueTo: p.to }),
    loadPayments(p.from, p.to),
  ]);
  if (tenants.error || charges.error || pay.error) {
    if (tenants.error) logSupabaseError("porInquilino", tenants.error);
    if (charges.error) logSupabaseError("porInquilino", charges.error);
    if (pay.error) logSupabaseError("porInquilino", pay.error);
    return empty("inquilinos", title, description, LOAD_ERROR);
  }
  const rows: ReportRow[] = ((tenants.data ?? []) as Array<{ id: string; full_name: string }>).map((t) => {
    const own = charges.data.filter((c) => c.tenantId === t.id);
    return {
      tenant: t.full_name,
      billed: sum(own, (c) => c.amountC),
      received: sum(pay.data.filter((x) => x.tenantId === t.id), (x) => x.amountC),
      open: sum(own, (c) => c.balanceC),
      overdue: sum(own.filter((c) => c.isOverdue), (c) => c.balanceC),
    };
  }).filter((r) => Number(r.billed) + Number(r.received) > 0);
  rows.sort((a, b) => Number(b.overdue) - Number(a.overdue) || Number(b.billed) - Number(a.billed));
  return {
    key: "inquilinos", title, description,
    columns: [
      { key: "tenant", label: "Inquilino", kind: "text" },
      { key: "billed", label: "Cobrado", kind: "money", align: "right" },
      { key: "received", label: "Recebido", kind: "money", align: "right" },
      { key: "open", label: "Em aberto", kind: "money", align: "right" },
      { key: "overdue", label: "Em atraso", kind: "money", align: "right" },
    ],
    rows,
    summary: [
      { label: "Cobrado", value: sum(rows, (r) => Number(r.billed)) / 100, format: "currency" },
      { label: "Recebido", value: sum(rows, (r) => Number(r.received)) / 100, format: "currency", tone: "success" },
      { label: "Em aberto", value: sum(rows, (r) => Number(r.open)) / 100, format: "currency", tone: "warning" },
      { label: "Em atraso", value: sum(rows, (r) => Number(r.overdue)) / 100, format: "currency", tone: "danger" },
    ],
    chart: { type: "hbar", title: "Recebido por inquilino", format: "currency", items: topN(rows.map((r) => ({ label: String(r.tenant), value: Number(r.received) / 100, color: "var(--chart-2)" })).filter((i) => i.value > 0), 8) },
    error: null,
  };
}

type RawContract = {
  id: string;
  rent_amount: string | number;
  status: string;
  start_date: string;
  property?: { title: string } | Array<{ title: string }> | null;
  tenant?: { full_name: string } | Array<{ full_name: string }> | null;
};

async function porContrato(p: ResolvedPeriod): Promise<ReportResult> {
  const title = "Relatório por contrato";
  const description = "Cobrado (vencimentos no período), recebido (pagamentos no período) e saldo em aberto por contrato.";
  const supabase = await createClient();
  const [contracts, charges, pay] = await Promise.all([
    supabase.from("contracts").select("id,rent_amount,status,start_date,property:properties(title),tenant:tenants(full_name)").order("start_date", { ascending: false }).limit(5000),
    loadCharges({ dueFrom: p.from, dueTo: p.to }),
    loadPayments(p.from, p.to),
  ]);
  if (contracts.error || charges.error || pay.error) {
    if (contracts.error) logSupabaseError("porContrato", contracts.error);
    if (charges.error) logSupabaseError("porContrato", charges.error);
    if (pay.error) logSupabaseError("porContrato", pay.error);
    return empty("contratos", title, description, LOAD_ERROR);
  }
  const first = <T,>(v: T | T[] | null | undefined): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));
  const rows: ReportRow[] = ((contracts.data ?? []) as unknown as RawContract[]).map((c) => {
    const own = charges.data.filter((x) => x.contractId === c.id);
    return {
      contract: `${first(c.property)?.title ?? "Imóvel removido"} — ${first(c.tenant)?.full_name ?? "Inquilino removido"}`,
      status: CONTRACT_STATUS_LABEL[c.status] ?? c.status,
      rent: Math.round(Number(c.rent_amount) * 100),
      billed: sum(own, (x) => x.amountC),
      received: sum(pay.data.filter((x) => x.contractId === c.id), (x) => x.amountC),
      open: sum(own, (x) => x.balanceC),
    };
  }).filter((r) => Number(r.billed) + Number(r.received) > 0 || r.status === "Ativo");
  return {
    key: "contratos", title, description,
    columns: [
      { key: "contract", label: "Contrato", kind: "text" },
      { key: "status", label: "Situação", kind: "text" },
      { key: "rent", label: "Aluguel", kind: "money", align: "right" },
      { key: "billed", label: "Cobrado", kind: "money", align: "right" },
      { key: "received", label: "Recebido", kind: "money", align: "right" },
      { key: "open", label: "Em aberto", kind: "money", align: "right" },
    ],
    rows,
    summary: [
      { label: "Contratos listados", value: rows.length, format: "integer" },
      { label: "Cobrado", value: sum(rows, (r) => Number(r.billed)) / 100, format: "currency" },
      { label: "Recebido", value: sum(rows, (r) => Number(r.received)) / 100, format: "currency", tone: "success" },
      { label: "Em aberto", value: sum(rows, (r) => Number(r.open)) / 100, format: "currency", tone: "warning" },
    ],
    chart: { type: "hbar", title: "Recebido por contrato", format: "currency", items: topN(rows.map((r) => ({ label: String(r.contract), value: Number(r.received) / 100, color: "var(--chart-2)" })).filter((i) => i.value > 0), 8) },
    error: null,
  };
}

// ---------------------------------------------------------------------------
// CSV
// ---------------------------------------------------------------------------
function csvCell(raw: string): string {
  // Neutralize spreadsheet formula injection.
  let value = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[";\n\r]/.test(value)) value = `"${value.replace(/"/g, '""')}"`;
  return value;
}

function formatCell(value: string | number | undefined, kind: ColumnKind): string {
  if (value === undefined) return "";
  if (kind === "money") return (Number(value) / 100).toFixed(2).replace(".", ",");
  if (kind === "date") {
    const [y, m, d] = String(value).split("-");
    return y && m && d ? `${d}/${m}/${y}` : String(value);
  }
  return String(value);
}

export function reportToCsv(report: ReportResult): string {
  const header = report.columns.map((c) => csvCell(c.label)).join(";");
  const lines = report.rows.map((row) => report.columns.map((c) => csvCell(formatCell(row[c.key], c.kind))).join(";"));
  return `\uFEFF${[header, ...lines].join("\r\n")}\r\n`;
}
