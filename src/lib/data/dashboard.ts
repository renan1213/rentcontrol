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
import { addDays, addMonths, monthEnd, todayISO } from "@/lib/period";
import { createClient } from "@/lib/supabase/server";

/** All data sources consumed by the dashboard. */
export const DASHBOARD_SOURCES = [
  "payments",
  "revenues",
  "expenses",
  "openCharges",
  "upcomingCharges",
  "properties",
  "contracts",
  "tenants",
  "owners",
  "endingContracts",
  "monthChargeCount",
] as const;

/** Data sources whose query failed. Their indicators are unavailable, not empty. */
export type DashboardSource = (typeof DASHBOARD_SOURCES)[number];

export type DashboardData = {
  error: string | null;
  failedSources: DashboardSource[];
  totals: {
    properties: number;
    occupied: number;
    vacant: number;
    maintenance: number;
    inactive: number;
    activeContracts: number;
    tenants: number;
    owners: number;
  };
  period: {
    rentReceivedC: number;
    otherRevenueC: number;
    revenueC: number;
    expensesC: number;
    resultC: number;
    prevRevenueC: number;
    prevExpensesC: number;
    prevResultC: number;
    prevRentReceivedC: number;
    hasPrevData: boolean;
    expensesPendingC: number;
    revenuePendingC: number;
  };
  receivables: {
    pendingCount: number;
    pendingBalanceC: number;
    overdueCount: number;
    overdueBalanceC: number;
  };
  statusDistribution: Array<{ key: string; label: string; count: number }>;
  monthly: Array<{ label: string; revenueC: number; expensesC: number }>;
  receiptsEvolution: Array<{ label: string; valueC: number }>;
  upcoming: ChargeFlat[];
  alerts: Array<{ id: string; tone: "danger" | "warning" | "info"; title: string; detail: string; href: string }>;
  activities: Array<{
    id: string;
    kind: "payment" | "revenue" | "expense";
    title: string;
    detail: string;
    amountC: number;
    createdAt: string;
  }>;
};

const emptyData = (error: string | null, failedSources: DashboardSource[] = []): DashboardData => ({
  error,
  failedSources,
  totals: { properties: 0, occupied: 0, vacant: 0, maintenance: 0, inactive: 0, activeContracts: 0, tenants: 0, owners: 0 },
  period: {
    rentReceivedC: 0, otherRevenueC: 0, revenueC: 0, expensesC: 0, resultC: 0,
    prevRevenueC: 0, prevExpensesC: 0, prevResultC: 0, prevRentReceivedC: 0,
    hasPrevData: false, expensesPendingC: 0, revenuePendingC: 0,
  },
  receivables: { pendingCount: 0, pendingBalanceC: 0, overdueCount: 0, overdueBalanceC: 0 },
  statusDistribution: [],
  monthly: [],
  receiptsEvolution: [],
  upcoming: [],
  alerts: [],
  activities: [],
});

function logSourceFailure(source: DashboardSource, error: unknown): void {
  const fields =
    typeof error === "object" && error !== null
      ? (error as { message?: unknown; code?: unknown; details?: unknown; hint?: unknown })
      : {};
  console.error("dashboard: falha em fonte de dados", {
    source,
    message: typeof fields.message === "string" ? fields.message : String(error),
    code: typeof fields.code === "string" ? fields.code : null,
    details: typeof fields.details === "string" ? fields.details : null,
    hint: typeof fields.hint === "string" ? fields.hint : null,
  });
}

async function countRows(table: string, activeContractsOnly = false): Promise<{ count: number; error: unknown }> {
  const supabase = await createClient();
  const base = supabase.from(table).select("id", { count: "exact", head: true });
  const { count, error } = activeContractsOnly ? await base.eq("status", "active") : await base;
  return error ? { count: 0, error } : { count: count ?? 0, error: null };
}

export async function getDashboardData(period: ResolvedPeriod): Promise<DashboardData> {
  const failedSources: DashboardSource[] = [];
  const markFailed = (source: DashboardSource, error: unknown): void => {
    failedSources.push(source);
    logSourceFailure(source, error);
  };

  try {
    const supabase = await createClient();
    const today = todayISO();

    // Window for charts: at least 6 months ending at the period end.
    const chartBuckets = buildBuckets(period.from, period.to, { forceMonthly: true, minMonths: 6 });
    const chartFrom = chartBuckets[0]?.from ?? period.from;
    const chartTo = chartBuckets[chartBuckets.length - 1]?.to ?? period.to;
    const wideFrom = chartFrom < period.prevFrom ? chartFrom : period.prevFrom;

    const [paymentsRes, revenuesRes, expensesRes, openChargesRes, upcomingRes, propsRes] = await Promise.all([
      loadPayments(wideFrom, chartTo > period.to ? chartTo : period.to),
      loadRevenues(wideFrom, chartTo > period.to ? chartTo : period.to),
      loadExpenses(wideFrom, chartTo > period.to ? chartTo : period.to),
      loadCharges({ onlyOpen: true }),
      loadCharges({ dueFrom: period.from, dueTo: period.to }),
      supabase.from("properties").select("status").limit(5000),
    ]);

    if (paymentsRes.error) markFailed("payments", paymentsRes.error);
    if (revenuesRes.error) markFailed("revenues", revenuesRes.error);
    if (expensesRes.error) markFailed("expenses", expensesRes.error);
    if (openChargesRes.error) markFailed("openCharges", openChargesRes.error);
    if (upcomingRes.error) markFailed("upcomingCharges", upcomingRes.error);
    if (propsRes.error) markFailed("properties", propsRes.error);

    const payments = paymentsRes.data ?? [];
    const revenues = revenuesRes.data ?? [];
    const expenses = expensesRes.data ?? [];
    const open = openChargesRes.data ?? [];
    const periodCharges = upcomingRes.data ?? [];

    const [activeContractsRes, tenantsRes, ownersRes] = await Promise.all([
      countRows("contracts", true),
      countRows("tenants"),
      countRows("property_owners"),
    ]);
    if (activeContractsRes.error) markFailed("contracts", activeContractsRes.error);
    if (tenantsRes.error) markFailed("tenants", tenantsRes.error);
    if (ownersRes.error) markFailed("owners", ownersRes.error);
    const activeContracts = activeContractsRes.count;
    const tenants = tenantsRes.count;
    const owners = ownersRes.count;

    const statusCounts = { occupied: 0, vacant: 0, maintenance: 0, inactive: 0 };
    for (const row of (propsRes.data ?? []) as Array<{ status: keyof typeof statusCounts }>) {
      if (row.status in statusCounts) statusCounts[row.status] += 1;
    }
    const propertiesTotal = (propsRes.data ?? []).length;

    const inRange = (date: string, from: string, to: string): boolean => date >= from && date <= to;

    const payCur = payments.filter((p) => inRange(p.paidDate, period.from, period.to));
    const payPrev = payments.filter((p) => inRange(p.paidDate, period.prevFrom, period.prevTo));
    const revCur = revenues.filter((r) => r.status === "received" && inRange(r.date, period.from, period.to));
    const revPrev = revenues.filter((r) => r.status === "received" && inRange(r.date, period.prevFrom, period.prevTo));
    const expCur = expenses.filter((e) => e.status === "paid" && inRange(e.date, period.from, period.to));
    const expPrev = expenses.filter((e) => e.status === "paid" && inRange(e.date, period.prevFrom, period.prevTo));

    const rentReceivedC = sum(payCur, (p) => p.amountC);
    const otherRevenueC = sum(revCur, (r) => r.amountC);
    const revenueC = rentReceivedC + otherRevenueC;
    const expensesC = sum(expCur, (e) => e.amountC);
    const prevRent = sum(payPrev, (p) => p.amountC);
    const prevRevenueC = prevRent + sum(revPrev, (r) => r.amountC);
    const prevExpensesC = sum(expPrev, (e) => e.amountC);

    // Monthly series (always month buckets)
    const monthKey = (d: string): string => d.slice(0, 7);
    const payByMonth = sumBy(
      payments.filter((p) => inRange(p.paidDate, chartFrom, chartTo)),
      (p) => monthKey(p.paidDate),
      (p) => p.amountC,
    );
    const revByMonth = sumBy(
      revenues.filter((r) => r.status === "received" && inRange(r.date, chartFrom, chartTo)),
      (r) => monthKey(r.date),
      (r) => r.amountC,
    );
    const expByMonth = sumBy(
      expenses.filter((e) => e.status === "paid" && inRange(e.date, chartFrom, chartTo)),
      (e) => monthKey(e.date),
      (e) => e.amountC,
    );
    const monthly = chartBuckets.map((b) => ({
      label: b.label,
      revenueC: (payByMonth.get(b.key) ?? 0) + (revByMonth.get(b.key) ?? 0),
      expensesC: expByMonth.get(b.key) ?? 0,
    }));
    const receiptsEvolution = chartBuckets.map((b) => ({ label: b.label, valueC: payByMonth.get(b.key) ?? 0 }));

    // Receivables (current state)
    const overdue = open.filter((c) => c.isOverdue);
    const pending = open.filter((c) => !c.isOverdue);

    // Charge status distribution for charges due in the period
    const distribution = new Map<string, number>();
    for (const c of periodCharges) {
      const key = c.status === "partial_overdue" ? "overdue" : c.status;
      distribution.set(key, (distribution.get(key) ?? 0) + 1);
    }
    const statusLabels: Array<[string, string]> = [
      ["paid", "Pagas"],
      ["open", "Pendentes"],
      ["partial", "Parciais"],
      ["overdue", "Atrasadas"],
    ];
    const statusDistribution = statusLabels
      .map(([key, label]) => ({ key, label, count: distribution.get(key) ?? 0 }))
      .filter((s) => s.count > 0);

    // Upcoming due dates: next unpaid charges from today
    const upcoming = open
      .filter((c) => c.dueDate >= today)
      .sort((a, b) => (a.dueDate < b.dueDate ? -1 : 1))
      .slice(0, 6);

    // Expenses/revenues pending (any date within loaded window)
    const expensesPendingC = sum(
      expenses.filter((e) => e.status === "pending" && inRange(e.date, period.from, period.to)),
      (e) => e.amountC,
    );
    const revenuePendingC = sum(
      revenues.filter((r) => r.status === "pending" && inRange(r.date, period.from, period.to)),
      (r) => r.amountC,
    );

    // Alerts
    const alerts: DashboardData["alerts"] = [];
    if (overdue.length > 0) {
      alerts.push({
        id: "overdue",
        tone: "danger",
        title: `${overdue.length} cobrança(s) em atraso`,
        detail: "Há valores vencidos com saldo pendente.",
        href: "/cobrancas?status=overdue",
      });
    }
    const dueSoon = open.filter((c) => c.dueDate >= today && c.dueDate <= addDays(today, 7));
    if (dueSoon.length > 0) {
      alerts.push({
        id: "due-soon",
        tone: "warning",
        title: `${dueSoon.length} cobrança(s) vencem em até 7 dias`,
        detail: "Acompanhe os próximos vencimentos.",
        href: "/cobrancas?status=open",
      });
    }
    const endingContractsRes = await supabase
      .from("contracts")
      .select("id")
      .eq("status", "active")
      .not("end_date", "is", null)
      .gte("end_date", today)
      .lte("end_date", addDays(today, 30))
      .limit(100);
    if (endingContractsRes.error) markFailed("endingContracts", endingContractsRes.error);
    const endingContracts = endingContractsRes.data ?? [];
    if (endingContracts.length > 0) {
      alerts.push({
        id: "ending",
        tone: "warning",
        title: `${endingContracts.length} contrato(s) terminam em até 30 dias`,
        detail: "Revise renovação ou encerramento.",
        href: "/contratos?status=active",
      });
    }
    const currentCompetence = today.slice(0, 7);
    const monthChargeRes = await supabase
      .from("rent_charges")
      .select("id", { count: "exact", head: true })
      .eq("competence", currentCompetence);
    if (monthChargeRes.error) markFailed("monthChargeCount", monthChargeRes.error);
    const monthChargeCount = monthChargeRes.error ? null : (monthChargeRes.count ?? 0);
    if (activeContracts > 0 && monthChargeCount === 0) {
      alerts.push({
        id: "no-charges",
        tone: "info",
        title: `Cobranças de ${currentCompetence} ainda não geradas`,
        detail: "Há contratos ativos sem cobrança neste mês.",
        href: "/cobrancas",
      });
    }
    if (statusCounts.vacant > 0) {
      alerts.push({
        id: "vacant",
        tone: "info",
        title: `${statusCounts.vacant} imóvel(is) disponível(is)`,
        detail: "Imóveis sem contrato ocupando o portfólio.",
        href: "/imoveis?status=vacant",
      });
    }

    // Recent activities (latest records created in the loaded window)
    const activities: DashboardData["activities"] = [
      ...payments.map((p) => ({
        id: `p-${p.id}`,
        kind: "payment" as const,
        title: `Pagamento recebido — ${p.tenantName}`,
        detail: `${p.propertyTitle} · ${paymentMethodLabel(p.method)}`,
        amountC: p.amountC,
        createdAt: p.createdAt,
      })),
      ...revenues
        .filter((r) => r.status !== "cancelled")
        .map((r) => ({
          id: `r-${r.id}`,
          kind: "revenue" as const,
          title: `Receita — ${r.description}`,
          detail: r.categoryName,
          amountC: r.amountC,
          createdAt: r.createdAt,
        })),
      ...expenses
        .filter((e) => e.status !== "cancelled")
        .map((e) => ({
          id: `e-${e.id}`,
          kind: "expense" as const,
          title: `Despesa — ${e.description}`,
          detail: e.categoryName,
          amountC: e.amountC,
          createdAt: e.createdAt,
        })),
    ]
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, 7);

    void addMonths;
    void monthEnd;

    return {
      error: null,
      failedSources,
      totals: {
        properties: propertiesTotal,
        occupied: statusCounts.occupied,
        vacant: statusCounts.vacant,
        maintenance: statusCounts.maintenance,
        inactive: statusCounts.inactive,
        activeContracts,
        tenants,
        owners,
      },
      period: {
        rentReceivedC,
        otherRevenueC,
        revenueC,
        expensesC,
        resultC: revenueC - expensesC,
        prevRevenueC,
        prevExpensesC,
        prevResultC: prevRevenueC - prevExpensesC,
        prevRentReceivedC: prevRent,
        hasPrevData: payPrev.length + revPrev.length + expPrev.length > 0,
        expensesPendingC,
        revenuePendingC,
      },
      receivables: {
        pendingCount: pending.length,
        pendingBalanceC: sum(pending, (c) => c.balanceC),
        overdueCount: overdue.length,
        overdueBalanceC: sum(overdue, (c) => c.balanceC),
      },
      statusDistribution,
      monthly,
      receiptsEvolution,
      upcoming,
      alerts,
      activities,
    };
  } catch (error) {
    console.error("dashboard: falha inesperada ao carregar o dashboard", {
      message: error instanceof Error ? error.message : String(error),
      failedSources,
    });
    return emptyData("Não foi possível carregar o dashboard. Tente novamente.", failedSources);
  }
}
