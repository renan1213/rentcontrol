import type { JSX, ReactNode } from "react";

import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";

import { AnimatedNumber } from "@/components/ui/animated-number";

type StatCardProps = {
  label: string;
  value: number;
  format: "currency" | "integer";
  icon: ReactNode;
  tone?: "default" | "success" | "danger" | "warning";
  hint?: string;
  /** Previous-period value for comparison; omit when there is no comparable data. */
  previous?: number | null;
  /** When true, a decrease is good (e.g. expenses). */
  inverse?: boolean;
  index?: number;
};

const toneClass: Record<NonNullable<StatCardProps["tone"]>, string> = {
  default: "text-accent bg-accent-soft",
  success: "text-success bg-success/10",
  danger: "text-danger bg-danger/10",
  warning: "text-warning bg-warning/10",
};

export function StatCard({
  label,
  value,
  format,
  icon,
  tone = "default",
  hint,
  previous,
  inverse = false,
  index = 0,
}: StatCardProps): JSX.Element {
  let delta: { pct: number; good: boolean } | null = null;
  if (previous !== undefined && previous !== null && previous !== 0) {
    const pct = ((value - previous) / Math.abs(previous)) * 100;
    delta = { pct, good: inverse ? pct <= 0 : pct >= 0 };
  }

  return (
    <article className="card card-hover animate-in p-5 sm:p-[1.35rem]" style={{ "--i": index } as React.CSSProperties}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-[13px] font-medium text-muted">{label}</p>
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${toneClass[tone]}`} aria-hidden="true">
          {icon}
        </span>
      </div>
      <p className="mt-4 text-[1.7rem] font-semibold tracking-[-0.045em] text-slate-950">
        <AnimatedNumber value={value} format={format} />
      </p>
      <div className="mt-2 flex min-h-5 flex-wrap items-center gap-x-2 text-xs">
        {delta ? (
          <span
            className={`inline-flex items-center gap-0.5 font-medium ${
              Math.abs(delta.pct) < 0.05 ? "text-muted" : delta.good ? "text-success" : "text-danger"
            }`}
          >
            {Math.abs(delta.pct) < 0.05 ? (
              <Minus className="h-3 w-3" aria-hidden="true" />
            ) : delta.pct > 0 ? (
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            ) : (
              <ArrowDownRight className="h-3 w-3" aria-hidden="true" />
            )}
            {Math.abs(delta.pct).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%
            <span className="sr-only"> em relação ao período anterior</span>
          </span>
        ) : null}
        {hint ? <span className="text-muted-foreground">{hint}</span> : null}
      </div>
    </article>
  );
}
