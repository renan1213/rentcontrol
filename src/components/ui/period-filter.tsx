import type { JSX } from "react";

import Link from "next/link";

import type { ResolvedPeriod } from "@/lib/period";

import { PERIOD_OPTIONS } from "@/lib/period";

type PeriodFilterProps = {
  basePath: string;
  period: ResolvedPeriod;
  /** Extra query params to preserve (e.g. report type). */
  keep?: Record<string, string | undefined>;
};

export function PeriodFilter({ basePath, period, keep = {} }: PeriodFilterProps): JSX.Element {
  const presets = PERIOD_OPTIONS.filter((o) => o.value !== "personalizado");

  function href(key: string): string {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(keep)) if (v) search.set(k, v);
    search.set("periodo", key);
    return `${basePath}?${search.toString()}`;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Período">
        {presets.map((option) => {
          const active = period.key === option.value;
          return (
            <Link
              key={option.value}
              href={href(option.value)}
              aria-current={active ? "true" : undefined}
              className={`btn btn-sm ${active ? "btn-primary" : "btn-secondary"}`}
            >
              {option.label}
            </Link>
          );
        })}
        <details className="group relative" open={period.key === "personalizado"}>
          <summary
            className={`btn btn-sm list-none ${period.key === "personalizado" ? "btn-primary" : "btn-secondary"} [&::-webkit-details-marker]:hidden`}
          >
            Personalizado
          </summary>
          <form
            method="get"
            action={basePath}
            className="card animate-scale-in absolute left-0 top-full z-20 mt-2 flex w-[min(92vw,22rem)] flex-wrap items-end gap-3 p-4 shadow-2xl"
          >
            {Object.entries(keep).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
            <input type="hidden" name="periodo" value="personalizado" />
            <div className="min-w-32 flex-1">
              <label htmlFor="de" className="label">De</label>
              <input id="de" name="de" type="date" required defaultValue={period.key === "personalizado" ? period.from : ""} className="input !h-10" />
            </div>
            <div className="min-w-32 flex-1">
              <label htmlFor="ate" className="label">Até</label>
              <input id="ate" name="ate" type="date" required defaultValue={period.key === "personalizado" ? period.to : ""} className="input !h-10" />
            </div>
            <button type="submit" className="btn btn-primary btn-sm w-full">Aplicar</button>
          </form>
        </details>
      </div>
      {period.fallback ? (
        <p className="alert alert-warning" role="status">
          O período personalizado informado é inválido. Exibindo o mês atual.
        </p>
      ) : null}
    </div>
  );
}
