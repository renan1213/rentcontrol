import { addDays, addMonths, dayLabel, diffDays, monthEnd, monthLabel } from "@/lib/period";

export type SeriesBucket = { key: string; label: string; from: string; to: string };

/**
 * Builds chart buckets. Ranges up to 62 days use daily buckets; longer ranges use months.
 * When `minMonths` is given and the range is short, monthly buckets ending at `to` are used instead.
 */
export function buildBuckets(from: string, to: string, opts: { forceMonthly?: boolean; minMonths?: number } = {}): SeriesBucket[] {
  const days = diffDays(from, to) + 1;
  const monthly = opts.forceMonthly || days > 62;
  if (!monthly) {
    const out: SeriesBucket[] = [];
    for (let i = 0; i < days; i += 1) {
      const d = addDays(from, i);
      out.push({ key: d, label: dayLabel(d), from: d, to: d });
    }
    return out;
  }
  let start = `${from.slice(0, 7)}-01`;
  const endMonth = `${to.slice(0, 7)}-01`;
  if (opts.minMonths) {
    const minStart = addMonths(endMonth, -(opts.minMonths - 1));
    if (minStart < start) start = minStart;
  }
  const out: SeriesBucket[] = [];
  for (let cursor = start; cursor <= endMonth && out.length < 60; cursor = addMonths(cursor, 1)) {
    const key = cursor.slice(0, 7);
    out.push({ key, label: monthLabel(key), from: cursor, to: monthEnd(cursor) });
  }
  return out;
}

export function bucketKeyFor(date: string, monthly: boolean): string {
  return monthly ? date.slice(0, 7) : date;
}
