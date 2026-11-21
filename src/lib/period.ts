export type PeriodKey = "hoje" | "semana" | "mes" | "mes-anterior" | "ano" | "personalizado";

export const PERIOD_OPTIONS: Array<{ value: PeriodKey; label: string }> = [
  { value: "hoje", label: "Hoje" },
  { value: "semana", label: "Esta semana" },
  { value: "mes", label: "Este mês" },
  { value: "mes-anterior", label: "Mês anterior" },
  { value: "ano", label: "Este ano" },
  { value: "personalizado", label: "Personalizado" },
];

export type ResolvedPeriod = {
  key: PeriodKey;
  label: string;
  from: string; // YYYY-MM-DD inclusive
  to: string; // YYYY-MM-DD inclusive
  prevFrom: string;
  prevTo: string;
  /** true when the custom period was invalid and a default was applied */
  fallback: boolean;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TZ = "America/Sao_Paulo";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function isValidDateOnly(value: string): boolean {
  if (!DATE_RE.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

function toUTC(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(date: Date): string {
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

export function addDays(value: string, days: number): string {
  const date = toUTC(value);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUTC(date);
}

export function diffDays(from: string, to: string): number {
  return Math.round((toUTC(to).getTime() - toUTC(from).getTime()) / 86_400_000);
}

export function addMonths(value: string, months: number): string {
  const [y, m] = value.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1 + months, 1));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-01`;
}

export function monthEnd(value: string): string {
  const [y, m] = value.split("-").map(Number);
  return fromUTC(new Date(Date.UTC(y, m, 0)));
}

/** Today in Brazil (America/Sao_Paulo) as YYYY-MM-DD. */
export function todayISO(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

/** Converts a timestamptz string into a YYYY-MM-DD date in Brazil's timezone. */
export function toBrazilDate(timestamp: string): string {
  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(date);
}

/** Start/end timestamps (UTC ISO) of a Brazil-local date range, for timestamptz filters. */
export function rangeToTimestamps(from: string, to: string): { start: string; end: string } {
  return {
    start: new Date(`${from}T00:00:00-03:00`).toISOString(),
    end: new Date(`${addDays(to, 1)}T00:00:00-03:00`).toISOString(),
  };
}

function previousRange(from: string, to: string): { prevFrom: string; prevTo: string } {
  const monthAligned = from.endsWith("-01") && monthEnd(from) <= to && to === monthEnd(to);
  if (monthAligned) {
    const [fy, fm] = from.split("-").map(Number);
    const [ty, tm] = to.split("-").map(Number);
    const months = (ty - fy) * 12 + (tm - fm) + 1;
    const prevFrom = addMonths(from, -months);
    return { prevFrom, prevTo: addDays(from, -1) };
  }
  const length = diffDays(from, to) + 1;
  const prevTo = addDays(from, -1);
  return { prevFrom: addDays(prevTo, -(length - 1)), prevTo };
}

export function resolvePeriod(
  periodo: string | undefined,
  de: string | undefined,
  ate: string | undefined,
  defaultKey: PeriodKey = "mes",
): ResolvedPeriod {
  const today = todayISO();
  const key = (PERIOD_OPTIONS.some((o) => o.value === periodo) ? periodo : defaultKey) as PeriodKey;
  let from = today;
  let to = today;
  let fallback = false;
  let resolvedKey: PeriodKey = key;

  switch (key) {
    case "hoje":
      break;
    case "semana": {
      const dow = (toUTC(today).getUTCDay() + 6) % 7; // Monday = 0
      from = addDays(today, -dow);
      to = addDays(from, 6);
      break;
    }
    case "mes":
      from = `${today.slice(0, 7)}-01`;
      to = monthEnd(from);
      break;
    case "mes-anterior":
      from = addMonths(`${today.slice(0, 7)}-01`, -1);
      to = monthEnd(from);
      break;
    case "ano":
      from = `${today.slice(0, 4)}-01-01`;
      to = `${today.slice(0, 4)}-12-31`;
      break;
    case "personalizado": {
      if (de && ate && isValidDateOnly(de) && isValidDateOnly(ate) && de <= ate && diffDays(de, ate) <= 1830) {
        from = de;
        to = ate;
      } else {
        fallback = true;
        resolvedKey = "mes";
        from = `${today.slice(0, 7)}-01`;
        to = monthEnd(from);
      }
      break;
    }
  }

  const label =
    resolvedKey === "personalizado"
      ? `${from.split("-").reverse().join("/")} a ${to.split("-").reverse().join("/")}`
      : (PERIOD_OPTIONS.find((o) => o.value === resolvedKey)?.label ?? "Período");
  const { prevFrom, prevTo } = previousRange(from, to);
  return { key: resolvedKey, label, from, to, prevFrom, prevTo, fallback };
}

const MONTH_SHORT = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export function monthLabel(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  return `${MONTH_SHORT[m - 1]}/${String(y).slice(2)}`;
}

export function dayLabel(date: string): string {
  const [, m, d] = date.split("-");
  return `${d}/${m}`;
}
