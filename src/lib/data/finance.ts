import type { RentChargeComputedStatus } from "@/lib/domain/types";

import { createClient } from "@/lib/supabase/server";
import { fetchAll } from "@/lib/supabase/fetch-all";
import { rangeToTimestamps, toBrazilDate } from "@/lib/period";

/** Money is handled in integer cents internally to avoid floating point drift. */
export function toCents(value: string | number | null | undefined): number {
  if (value === null || value === undefined || value === "") return 0;
  const n = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export type ChargeFlat = {
  id: string;
  contractId: string;
  competence: string;
  dueDate: string;
  amountC: number;
  paidC: number;
  balanceC: number;
  status: RentChargeComputedStatus;
  isOverdue: boolean;
  propertyId: string | null;
  propertyTitle: string;
  tenantId: string | null;
  tenantName: string;
};

export type PaymentFlat = {
  id: string;
  amountC: number;
  paidDate: string;
  createdAt: string;
  method: string | null;
  chargeId: string;
  competence: string;
  contractId: string | null;
  propertyId: string | null;
  propertyTitle: string;
  tenantId: string | null;
  tenantName: string;
};

export type RevenueFlat = {
  id: string;
  description: string;
  amountC: number;
  date: string;
  createdAt: string;
  status: "pending" | "received" | "cancelled";
  categoryName: string;
  propertyId: string | null;
  propertyTitle: string;
};

export type ExpenseFlat = {
  id: string;
  description: string;
  amountC: number;
  date: string;
  createdAt: string;
  status: "pending" | "paid" | "cancelled";
  categoryName: string;
  propertyId: string | null;
  propertyTitle: string;
};

type One<T> = T | T[] | null | undefined;
function one<T>(value: One<T>): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

type RawContract = {
  id?: string;
  property?: One<{ id: string; title: string }>;
  tenant?: One<{ id: string; full_name: string }>;
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: "PIX",
  dinheiro: "Dinheiro",
  transferencia: "Transferência",
  outras: "Outras",
};

export function paymentMethodLabel(method: string | null | undefined): string {
  if (!method) return "—";
  return PAYMENT_METHOD_LABELS[method] ?? method;
}

const CHARGE_SELECT =
  "id,contract_id,competence,due_date,amount,total_paid,balance,is_overdue,computed_status,contract:contracts(id,property:properties(id,title),tenant:tenants(id,full_name))";

type RawCharge = {
  id: string;
  contract_id: string;
  competence: string;
  due_date: string;
  amount: string | number;
  total_paid: string | number;
  balance: string | number;
  is_overdue: boolean;
  computed_status: RentChargeComputedStatus;
  contract?: One<RawContract>;
};

function flattenCharge(row: RawCharge): ChargeFlat {
  const contract = one(row.contract);
  const property = one(contract?.property);
  const tenant = one(contract?.tenant);
  return {
    id: row.id,
    contractId: row.contract_id,
    competence: row.competence,
    dueDate: row.due_date,
    amountC: toCents(row.amount),
    paidC: toCents(row.total_paid),
    balanceC: toCents(row.balance),
    status: row.computed_status,
    isOverdue: row.is_overdue,
    propertyId: property?.id ?? null,
    propertyTitle: property?.title ?? "Imóvel removido",
    tenantId: tenant?.id ?? null,
    tenantName: tenant?.full_name ?? "Inquilino removido",
  };
}

/** Charges from rent_charges_with_status (source of truth for status/balance). */
export async function loadCharges(
  opts: { dueFrom?: string; dueTo?: string; onlyOpen?: boolean } = {},
): Promise<{ data: ChargeFlat[]; error: string | null }> {
  const supabase = await createClient();
  const res = await fetchAll<RawCharge>((from, to) => {
    let q = supabase.from("rent_charges_with_status").select(CHARGE_SELECT).order("id", { ascending: true });
    if (opts.dueFrom) q = q.gte("due_date", opts.dueFrom);
    if (opts.dueTo) q = q.lte("due_date", opts.dueTo);
    if (opts.onlyOpen) q = q.gt("balance", 0);
    return q.range(from, to) as unknown as PromiseLike<{ data: RawCharge[] | null; error: { message: string } | null }>;
  });
  return { data: res.data.map(flattenCharge), error: res.error };
}

type RawPayment = {
  id: string;
  amount: string | number;
  paid_at: string;
  created_at: string;
  method: string | null;
  rent_charge_id: string;
  rent_charge?: One<{ id: string; competence: string; contract?: One<RawContract & { id: string }> }>;
};

export async function loadPayments(
  from: string,
  to: string,
): Promise<{ data: PaymentFlat[]; error: string | null }> {
  const supabase = await createClient();
  const { start, end } = rangeToTimestamps(from, to);
  const res = await fetchAll<RawPayment>(
    (a, b) =>
      supabase
        .from("payments")
        .select(
          "id,amount,paid_at,created_at,method,rent_charge_id,rent_charge:rent_charges(id,competence,contract:contracts(id,property:properties(id,title),tenant:tenants(id,full_name)))",
        )
        .gte("paid_at", start)
        .lt("paid_at", end)
        .order("id", { ascending: true })
        .range(a, b) as unknown as PromiseLike<{ data: RawPayment[] | null; error: { message: string } | null }>,
  );
  const data = res.data.map((row): PaymentFlat => {
    const charge = one(row.rent_charge);
    const contract = one(charge?.contract);
    const property = one(contract?.property);
    const tenant = one(contract?.tenant);
    return {
      id: row.id,
      amountC: toCents(row.amount),
      paidDate: toBrazilDate(row.paid_at),
      createdAt: row.created_at,
      method: row.method,
      chargeId: row.rent_charge_id,
      competence: charge?.competence ?? "",
      contractId: contract?.id ?? null,
      propertyId: property?.id ?? null,
      propertyTitle: property?.title ?? "Imóvel removido",
      tenantId: tenant?.id ?? null,
      tenantName: tenant?.full_name ?? "Inquilino removido",
    };
  });
  return { data, error: res.error };
}

type RawRevenue = {
  id: string;
  description: string;
  amount: string | number;
  revenue_date: string;
  created_at: string;
  status: RevenueFlat["status"];
  category?: One<{ name: string }>;
  property?: One<{ id: string; title: string }>;
};

export async function loadRevenues(
  from: string,
  to: string,
): Promise<{ data: RevenueFlat[]; error: string | null }> {
  const supabase = await createClient();
  const res = await fetchAll<RawRevenue>(
    (a, b) =>
      supabase
        .from("revenues")
        .select(
          "id,description,amount,revenue_date,created_at,status,category:financial_categories(name),property:properties(id,title)",
        )
        .gte("revenue_date", from)
        .lte("revenue_date", to)
        .order("id", { ascending: true })
        .range(a, b) as unknown as PromiseLike<{ data: RawRevenue[] | null; error: { message: string } | null }>,
  );
  return {
    data: res.data.map((r) => ({
      id: r.id,
      description: r.description,
      amountC: toCents(r.amount),
      date: r.revenue_date,
      createdAt: r.created_at,
      status: r.status,
      categoryName: one(r.category)?.name ?? "Sem categoria",
      propertyId: one(r.property)?.id ?? null,
      propertyTitle: one(r.property)?.title ?? "—",
    })),
    error: res.error,
  };
}

type RawExpense = {
  id: string;
  description: string;
  amount: string | number;
  expense_date: string;
  created_at: string;
  status: ExpenseFlat["status"];
  category?: One<{ name: string }>;
  property?: One<{ id: string; title: string }>;
};

export async function loadExpenses(
  from: string,
  to: string,
): Promise<{ data: ExpenseFlat[]; error: string | null }> {
  const supabase = await createClient();
  const res = await fetchAll<RawExpense>(
    (a, b) =>
      supabase
        .from("expenses")
        .select(
          "id,description,amount,expense_date,created_at,status,category:financial_categories(name),property:properties(id,title)",
        )
        .gte("expense_date", from)
        .lte("expense_date", to)
        .order("id", { ascending: true })
        .range(a, b) as unknown as PromiseLike<{ data: RawExpense[] | null; error: { message: string } | null }>,
  );
  return {
    data: res.data.map((r) => ({
      id: r.id,
      description: r.description,
      amountC: toCents(r.amount),
      date: r.expense_date,
      createdAt: r.created_at,
      status: r.status,
      categoryName: one(r.category)?.name ?? "Sem categoria",
      propertyId: one(r.property)?.id ?? null,
      propertyTitle: one(r.property)?.title ?? "—",
    })),
    error: res.error,
  };
}

// ---------------------------------------------------------------------------
// Aggregation helpers
// ---------------------------------------------------------------------------

export type Bucket = { key: string; label: string };

/** "day" buckets for ranges up to 62 days, otherwise "month" buckets. */
export function sumBy<T>(rows: T[], keyOf: (row: T) => string, valueOf: (row: T) => number): Map<string, number> {
  const map = new Map<string, number>();
  for (const row of rows) {
    const key = keyOf(row);
    map.set(key, (map.get(key) ?? 0) + valueOf(row));
  }
  return map;
}

export function sum<T>(rows: T[], valueOf: (row: T) => number): number {
  let total = 0;
  for (const row of rows) total += valueOf(row);
  return total;
}
