import type { Metadata } from "next";
import type { JSX } from "react";

import {
  AlertTriangle,
  ArrowDownCircle,
  ArrowUpCircle,
  BadgeDollarSign,
  Building2,
  CalendarClock,
  CircleAlert,
  FilePlus2,
  FileText,
  Home,
  Info,
  PiggyBank,
  Plus,
  ReceiptText,
  Scale,
  Users,
  Wallet,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";

import { PageHeader } from "@/components/domain/page-header";
import { AreaChart, DonutChart, GroupedBarChart } from "@/components/ui/charts";
import { EmptyState } from "@/components/ui/empty-state";
import { PeriodFilter } from "@/components/ui/period-filter";
import { StatCard } from "@/components/ui/stat-card";
import { DASHBOARD_SOURCES, getDashboardData, type DashboardSource } from "@/lib/data/dashboard";
import { formatBRL, formatBRLFromCents } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { resolvePeriod } from "@/lib/period";
import { createClient } from "@/lib/supabase/server";
import { getServerUser } from "@/lib/supabase/session";

export const metadata: Metadata = { title: "Dashboard" };
export const instant = false;

type PageProps = {
  searchParams: Promise<{ periodo?: string; de?: string; ate?: string }>;
};

const statusColors: Record<string, string> = {
  paid: "var(--chart-2)",
  open: "var(--chart-1)",
  partial: "var(--chart-3)",
  overdue: "var(--chart-4)",
};

const alertStyles = {
  danger: { icon: CircleAlert, cls: "text-danger bg-danger/10" },
  warning: { icon: AlertTriangle, cls: "text-warning bg-warning/10" },
  info: { icon: Info, cls: "text-accent bg-accent-soft" },
} as const;

function formatRelative(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" }).format(date);
}

function statCardOrUnavailable(index: number, label: string, failed: boolean, card: JSX.Element): JSX.Element {
  if (!failed) return card;
  return (
    <article className="card card-hover animate-in p-5" style={{ "--i": index } as React.CSSProperties}>
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-3 text-lg font-semibold tracking-tight text-muted-foreground">Indicador indisponível</p>
      <p className="mt-2 text-xs text-muted-foreground">Não foi possível carregar este indicador.</p>
    </article>
  );
}

export default async function DashboardPage({ searchParams }: PageProps): Promise<JSX.Element> {
  await connection();
  const sp = await searchParams;
  const period = resolvePeriod(sp.periodo, sp.de, sp.ate, "mes");

  let displayName = "Usuário";
  const user = await getServerUser();
  if (user) {
    let fullName: string | null = null;
    try {
      const supabase = await createClient();
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();
      fullName = (profile?.full_name as string | null | undefined) ?? null;
    } catch {
      fullName = null;
    }
    displayName = fullName?.trim() || user.email?.split("@")[0] || "Usuário";
  }

  const data = await getDashboardData(period);
  const hasFailed = (source: DashboardSource): boolean => data.failedSources.includes(source);
  const allSourcesFailed = DASHBOARD_SOURCES.every((source) => hasFailed(source));
  const paymentsFailed = hasFailed("payments");
  const revenuesFailed = hasFailed("revenues");
  const expensesFailed = hasFailed("expenses");
  const financialFailed = paymentsFailed || revenuesFailed || expensesFailed;
  const chargesFailed = hasFailed("openCharges");
  const chargeStatusUnavailable = hasFailed("upcomingCharges");
  const propertiesFailed = hasFailed("properties");
  const alertsUnavailable =
    chargesFailed || propertiesFailed || hasFailed("endingContracts") || hasFailed("monthChargeCount");
  const t = data.totals;
  const p = data.period;
  const prev = p.hasPrevData;
  const hasFinancialActivity =
    data.monthly.some((m) => m.revenueC > 0 || m.expensesC > 0) || data.receiptsEvolution.some((m) => m.valueC > 0);
  const occupancyTotal = t.properties;

  return (
    <div className="space-y-6">
      <section aria-label="Boas-vindas" className="card animate-in relative overflow-hidden">
        <div className="relative min-h-[14rem] sm:min-h-[16rem]">
          <Image
            src="/images/dashboard-hero.png"
            alt=""
            fill
            sizes="100vw"
            className="object-cover object-center"
            loading="eager"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, var(--navy) 0%, var(--navy) 55%, color-mix(in srgb, var(--navy) 88%, transparent) 78%, color-mix(in srgb, var(--navy) 35%, transparent) 100%)",
            }}
            aria-hidden="true"
          />
          <div className="relative flex max-w-[75%] min-h-[14rem] flex-col justify-center gap-2 p-6 sm:min-h-[16rem] sm:p-8 lg:max-w-[58%]">
            <p className="kbd-label !text-white/70">RentControl</p>
            <p className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">Olá, {displayName}</p>
            <p className="max-w-lg text-sm leading-6 text-white/80">
              Acompanhe sua carteira de imóveis, cobranças e resultados financeiros em um só lugar.
            </p>
          </div>
        </div>
      </section>

      <PageHeader
        eyebrow="Visão geral"
        title="Dashboard"
        description={`Resumo financeiro e operacional · ${period.label} (${formatDateBR(period.from)} a ${formatDateBR(period.to)})`}
        actions={
          <>
            <Link href="/cobrancas" className="btn btn-secondary"><ReceiptText className="h-4 w-4" aria-hidden="true" />Cobranças</Link>
            <Link href="/contratos/novo" className="btn btn-primary"><Plus className="h-4 w-4" aria-hidden="true" />Novo contrato</Link>
          </>
        }
      />

      <PeriodFilter basePath="/dashboard" period={period} />

      {data.error ? <p className="alert alert-error" role="alert">{data.error}</p> : null}
      {!data.error && allSourcesFailed ? (
        <p className="alert alert-error" role="alert">Não foi possível carregar nenhum indicador. Tente novamente.</p>
      ) : !data.error && data.failedSources.length > 0 ? (
        <p className="alert alert-warning" role="status">Alguns indicadores não puderam ser atualizados. Os demais permanecem disponíveis.</p>
      ) : null}

      {/* Portfolio */}
      <section aria-label="Portfólio" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCardOrUnavailable(0, "Imóveis cadastrados", propertiesFailed, (
          <StatCard index={0} label="Imóveis cadastrados" value={t.properties} format="integer" icon={<Building2 className="h-4 w-4" />} hint={`${t.occupied} ocupados · ${t.vacant} disponíveis`} />
        ))}
        {statCardOrUnavailable(1, "Contratos ativos", hasFailed("contracts"), (
          <StatCard index={1} label="Contratos ativos" value={t.activeContracts} format="integer" icon={<FileText className="h-4 w-4" />} hint={t.occupied > 0 ? `${t.occupied} imóveis ocupados` : undefined} />
        ))}
        {statCardOrUnavailable(2, "Inquilinos", hasFailed("tenants"), (
          <StatCard index={2} label="Inquilinos" value={t.tenants} format="integer" icon={<Users className="h-4 w-4" />} />
        ))}
        {statCardOrUnavailable(3, "Proprietários", hasFailed("owners"), (
          <StatCard index={3} label="Proprietários" value={t.owners} format="integer" icon={<Home className="h-4 w-4" />} />
        ))}
      </section>

      {/* Finance */}
      <section aria-label="Indicadores financeiros" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCardOrUnavailable(4, "Total de receitas", paymentsFailed || revenuesFailed, (
          <StatCard index={4} tone="success" label="Total de receitas" value={p.revenueC / 100} format="currency" icon={<ArrowUpCircle className="h-4 w-4" />} previous={prev ? p.prevRevenueC / 100 : null} hint={p.otherRevenueC > 0 ? `inclui ${formatBRLFromCents(p.otherRevenueC)} em receitas avulsas` : "aluguéis recebidos"} />
        ))}
        {statCardOrUnavailable(5, "Total de despesas", expensesFailed, (
          <StatCard index={5} tone="danger" inverse label="Total de despesas" value={p.expensesC / 100} format="currency" icon={<ArrowDownCircle className="h-4 w-4" />} previous={prev ? p.prevExpensesC / 100 : null} hint={p.expensesPendingC > 0 ? `${formatBRLFromCents(p.expensesPendingC)} ainda a pagar` : "despesas pagas"} />
        ))}
        {statCardOrUnavailable(6, "Resultado financeiro", financialFailed, (
          <StatCard index={6} tone={p.resultC >= 0 ? "success" : "danger"} label="Resultado financeiro" value={p.resultC / 100} format="currency" icon={<Scale className="h-4 w-4" />} previous={prev ? p.prevResultC / 100 : null} hint="receitas − despesas" />
        ))}
        {statCardOrUnavailable(7, "Recebido no período", paymentsFailed, (
          <StatCard index={7} label="Recebido no período" value={p.rentReceivedC / 100} format="currency" icon={<Wallet className="h-4 w-4" />} previous={prev ? p.prevRentReceivedC / 100 : null} hint="pagamentos registrados" />
        ))}
        {statCardOrUnavailable(8, "Cobranças pendentes", chargesFailed, (
          <StatCard index={8} tone="warning" label="Cobranças pendentes" value={data.receivables.pendingCount} format="integer" icon={<PiggyBank className="h-4 w-4" />} hint={`${formatBRLFromCents(data.receivables.pendingBalanceC)} a receber`} />
        ))}
        {statCardOrUnavailable(9, "Cobranças vencidas", chargesFailed, (
          <StatCard index={9} tone="danger" label="Cobranças vencidas" value={data.receivables.overdueCount} format="integer" icon={<BadgeDollarSign className="h-4 w-4" />} hint={`${formatBRLFromCents(data.receivables.overdueBalanceC)} em atraso`} />
        ))}
      </section>

      {/* Charts */}
      <section className="grid gap-4 lg:grid-cols-5">
        <article className="card card-pad animate-in lg:col-span-3" style={{ "--i": 3 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Receitas e despesas</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Últimos meses até o fim do período · valores efetivados</p>
          {financialFailed ? (
            <EmptyState compact title="Indicador indisponível" description="Não foi possível carregar os dados financeiros deste período." />
          ) : hasFinancialActivity ? (
            <GroupedBarChart data={data.monthly.map((m) => ({ label: m.label, a: m.revenueC / 100, b: m.expensesC / 100 }))} aLabel="Receitas" bLabel="Despesas" />
          ) : (
            <EmptyState compact title="Sem movimentação no intervalo" description="Registre pagamentos, receitas ou despesas para ver este gráfico." />
          )}
        </article>
        <article className="card card-pad animate-in lg:col-span-2" style={{ "--i": 4 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Evolução dos recebimentos</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Aluguéis recebidos por mês</p>
          {paymentsFailed ? (
            <EmptyState compact title="Indicador indisponível" description="Não foi possível carregar os recebimentos deste período." />
          ) : data.receiptsEvolution.some((m) => m.valueC > 0) ? (
            <AreaChart data={data.receiptsEvolution.map((m) => ({ label: m.label, value: m.valueC / 100 }))} seriesLabel="Evolução dos recebimentos" />
          ) : (
            <EmptyState compact title="Nenhum recebimento" description="Os pagamentos de cobranças aparecerão aqui." />
          )}
        </article>
        <article className="card card-pad animate-in lg:col-span-3" style={{ "--i": 5 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Cobranças por situação</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Cobranças com vencimento no período</p>
          {chargeStatusUnavailable ? (
            <EmptyState compact icon={<ReceiptText className="h-4 w-4" />} title="Indicador indisponível" description="Não foi possível carregar a situação das cobranças neste período." />
          ) : data.statusDistribution.length > 0 ? (
            <DonutChart centerLabel="cobranças" segments={data.statusDistribution.map((s) => ({ label: s.label, value: s.count, color: statusColors[s.key] ?? "var(--chart-1)" }))} />
          ) : (
            <EmptyState compact icon={<ReceiptText className="h-4 w-4" />} title="Sem cobranças no período" description="Gere as cobranças da competência para acompanhar a situação." action={<Link href="/cobrancas" className="btn btn-secondary btn-sm">Ir para cobranças</Link>} />
          )}
        </article>
        <article className="card card-pad animate-in lg:col-span-2" style={{ "--i": 6 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Ocupação dos imóveis</h2>
          <p className="mb-4 mt-0.5 text-xs text-muted-foreground">Situação atual do portfólio</p>
          {propertiesFailed ? (
            <EmptyState compact icon={<Building2 className="h-4 w-4" />} title="Indicador indisponível" description="Não foi possível carregar a ocupação do portfólio." />
          ) : occupancyTotal > 0 ? (
            <DonutChart
              centerLabel="imóveis"
              segments={[
                { label: "Ocupados", value: t.occupied, color: "var(--chart-1)" },
                { label: "Disponíveis", value: t.vacant, color: "var(--chart-2)" },
                { label: "Manutenção", value: t.maintenance, color: "var(--chart-3)" },
                { label: "Inativos", value: t.inactive, color: "#4b5163" },
              ].filter((s) => s.value > 0)}
            />
          ) : (
            <EmptyState compact icon={<Building2 className="h-4 w-4" />} title="Nenhum imóvel cadastrado" action={<Link href="/imoveis/novo" className="btn btn-secondary btn-sm">Cadastrar imóvel</Link>} />
          )}
        </article>
      </section>

      {/* Monthly summary */}
      <section className="table-card animate-in" style={{ "--i": 6 } as React.CSSProperties}>
        <div className="divider-b px-5 py-4">
          <h2 className="text-sm font-semibold text-foreground">Resumo financeiro mensal</h2>
        </div>
        {financialFailed ? (
          <div className="p-5"><EmptyState compact title="Indicador indisponível" description="Não foi possível carregar os dados financeiros deste período." /></div>
        ) : hasFinancialActivity ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="table-thead">
                <tr>
                  <th className="px-5 py-3 font-medium">Mês</th>
                  <th className="px-5 py-3 text-right font-medium">Receitas</th>
                  <th className="px-5 py-3 text-right font-medium">Despesas</th>
                  <th className="px-5 py-3 text-right font-medium">Resultado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {[...data.monthly].reverse().map((m) => {
                  const result = m.revenueC - m.expensesC;
                  return (
                    <tr key={m.label} className="table-row">
                      <td className="px-5 py-3 font-medium text-foreground">{m.label}</td>
                      <td className="px-5 py-3 text-right text-success">{formatBRLFromCents(m.revenueC)}</td>
                      <td className="px-5 py-3 text-right text-danger">{formatBRLFromCents(m.expensesC)}</td>
                      <td className={`px-5 py-3 text-right font-medium ${result >= 0 ? "text-foreground" : "text-danger"}`}>{formatBRLFromCents(result)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="p-5"><EmptyState compact title="Sem dados para o resumo mensal" description="O resumo será preenchido conforme pagamentos, receitas e despesas forem registrados." /></div>
        )}
      </section>

      {/* Operational */}
      <section className="grid gap-4 lg:grid-cols-3">
        <article className="card card-pad animate-in" style={{ "--i": 7 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Alertas</h2>
          {alertsUnavailable && data.alerts.length > 0 ? (
            <p className="mt-1.5 text-xs text-warning">Alguns alertas podem estar ausentes.</p>
          ) : null}
          <ul className="mt-4 space-y-2.5">
            {data.alerts.length === 0 ? (
              <li><EmptyState compact title={alertsUnavailable ? "Indicador indisponível" : "Tudo em ordem"} description={alertsUnavailable ? "Não foi possível carregar os alertas deste período." : "Nenhum alerta no momento."} /></li>
            ) : (
              data.alerts.map((alert) => {
                const style = alertStyles[alert.tone];
                const Icon = style.icon;
                return (
                  <li key={alert.id}>
                    <Link href={alert.href} className="group flex gap-3 rounded-xl border border-border-subtle p-3 transition-colors hover:bg-surface-elevated">
                      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.cls}`} aria-hidden="true"><Icon className="h-4 w-4" /></span>
                      <span className="min-w-0 text-sm">
                        <span className="block font-medium text-foreground">{alert.title}</span>
                        <span className="block text-xs text-muted-foreground">{alert.detail}</span>
                      </span>
                    </Link>
                  </li>
                );
              })
            )}
          </ul>
        </article>

        <article className="card card-pad animate-in" style={{ "--i": 8 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Próximos vencimentos</h2>
          {chargesFailed ? (
            <div className="mt-4"><EmptyState compact icon={<CalendarClock className="h-4 w-4" />} title="Indicador indisponível" description="Não foi possível carregar os próximos vencimentos." /></div>
          ) : data.upcoming.length === 0 ? (
            <div className="mt-4"><EmptyState compact icon={<CalendarClock className="h-4 w-4" />} title="Nenhum vencimento futuro" description="Cobranças em aberto com vencimento a partir de hoje aparecem aqui." /></div>
          ) : (
            <ul className="mt-4 divide-y divide-border-subtle">
              {data.upcoming.map((c) => (
                <li key={c.id}>
                  <Link href={`/cobrancas/${c.id}`} className="flex items-center justify-between gap-3 py-2.5 transition-colors hover:text-accent">
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-medium text-foreground">{c.tenantName}</span>
                      <span className="block truncate text-xs text-muted-foreground">{c.propertyTitle} · vence {formatDateBR(c.dueDate)}</span>
                    </span>
                    <span className="shrink-0 text-sm font-medium text-foreground">{formatBRLFromCents(c.balanceC)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="card card-pad animate-in" style={{ "--i": 9 } as React.CSSProperties}>
          <h2 className="text-sm font-semibold text-foreground">Atividades recentes</h2>
          {financialFailed ? (
            <div className="mt-4"><EmptyState compact title="Indicador indisponível" description="Não foi possível carregar as atividades recentes." /></div>
          ) : data.activities.length === 0 ? (
            <div className="mt-4"><EmptyState compact title="Sem atividades" description="Pagamentos, receitas e despesas recentes aparecem aqui." /></div>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.activities.map((a) => (
                <li key={a.id} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-medium text-foreground">{a.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">{a.detail} · {formatRelative(a.createdAt)}</span>
                  </span>
                  <span className={`shrink-0 text-sm font-medium ${a.kind === "expense" ? "text-danger" : "text-success"}`}>
                    {a.kind === "expense" ? "−" : "+"}{formatBRL(a.amountC / 100)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      {/* Shortcuts */}
      <section aria-label="Atalhos" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { href: "/imoveis/novo", label: "Novo imóvel", icon: Building2 },
          { href: "/inquilinos/novo", label: "Novo inquilino", icon: Users },
          { href: "/receitas/nova", label: "Nova receita", icon: ArrowUpCircle },
          { href: "/despesas/nova", label: "Nova despesa", icon: ArrowDownCircle },
        ].map((s, i) => {
          const Icon = s.icon;
          return (
            <Link key={s.href} href={s.href} className="card card-hover animate-in flex items-center gap-3 p-4" style={{ "--i": 10 + i } as React.CSSProperties}>
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-soft text-accent" aria-hidden="true"><Icon className="h-4 w-4" /></span>
              <span className="text-sm font-medium text-foreground">{s.label}</span>
              <FilePlus2 className="ml-auto h-4 w-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          );
        })}
      </section>
    </div>
  );
}
