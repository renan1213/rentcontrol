import type { JSX } from "react";

import { formatBRL, formatCompactBRL } from "@/lib/format/currency";

function niceMax(max: number): number {
  if (max <= 0) return 100;
  const pow = Math.pow(10, Math.floor(Math.log10(max)));
  const n = max / pow;
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10;
  return step * pow;
}

const W = 640;
const H = 260;
const PAD = { top: 16, right: 12, bottom: 28, left: 56 };

type Axis = { ticks: number[]; max: number };
function makeAxis(maxValue: number): Axis {
  const max = niceMax(maxValue);
  return { max, ticks: [0, 0.25, 0.5, 0.75, 1].map((t) => max * t) };
}

function yFor(value: number, max: number): number {
  return PAD.top + (1 - value / max) * (H - PAD.top - PAD.bottom);
}

function Grid({ axis }: { axis: Axis }): JSX.Element {
  return (
    <g>
      {axis.ticks.map((tick) => (
        <g key={tick}>
          <line x1={PAD.left} x2={W - PAD.right} y1={yFor(tick, axis.max)} y2={yFor(tick, axis.max)} stroke="var(--border-subtle)" strokeDasharray={tick === 0 ? undefined : "3 4"} />
          <text x={PAD.left - 8} y={yFor(tick, axis.max) + 4} textAnchor="end" fontSize="10" fill="var(--muted-foreground)">
            {formatCompactBRL(tick)}
          </text>
        </g>
      ))}
    </g>
  );
}

function labelStep(count: number): number {
  return count <= 8 ? 1 : count <= 16 ? 2 : Math.ceil(count / 8);
}

export type GroupedBarDatum = { label: string; a: number; b: number };

export function GroupedBarChart({
  data,
  aLabel,
  bLabel,
}: {
  data: GroupedBarDatum[];
  aLabel: string;
  bLabel: string;
}): JSX.Element {
  const maxValue = Math.max(0, ...data.flatMap((d) => [d.a, d.b]));
  const axis = makeAxis(maxValue);
  const innerW = W - PAD.left - PAD.right;
  const group = innerW / Math.max(1, data.length);
  const barW = Math.min(22, group * 0.32);
  const step = labelStep(data.length);
  const summary = data.map((d) => `${d.label}: ${aLabel} ${formatBRL(d.a)}, ${bLabel} ${formatBRL(d.b)}`).join("; ");

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Gráfico de barras. ${summary}`} className="h-auto w-full">
        <Grid axis={axis} />
        {data.map((d, i) => {
          const cx = PAD.left + group * i + group / 2;
          const base = yFor(0, axis.max);
          const aH = base - yFor(d.a, axis.max);
          const bH = base - yFor(d.b, axis.max);
          return (
            <g key={d.label + i}>
              <rect className="bar-grow" style={{ "--i": i, transformBox: "fill-box" } as React.CSSProperties} x={cx - barW - 2} y={base - aH} width={barW} height={Math.max(aH, 0)} rx="3" fill="var(--chart-2)">
                <title>{`${d.label} · ${aLabel}: ${formatBRL(d.a)}`}</title>
              </rect>
              <rect className="bar-grow" style={{ "--i": i, transformBox: "fill-box" } as React.CSSProperties} x={cx + 2} y={base - bH} width={barW} height={Math.max(bH, 0)} rx="3" fill="var(--chart-4)">
                <title>{`${d.label} · ${bLabel}: ${formatBRL(d.b)}`}</title>
              </rect>
              {i % step === 0 ? (
                <text x={cx} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted-foreground)">{d.label}</text>
              ) : null}
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap gap-4 text-xs text-muted">
        <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "var(--chart-2)" }} aria-hidden="true" />{aLabel}</li>
        <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: "var(--chart-4)" }} aria-hidden="true" />{bLabel}</li>
      </ul>
    </div>
  );
}

export function BarChart({ data, color = "var(--chart-1)", seriesLabel }: { data: Array<{ label: string; value: number }>; color?: string; seriesLabel: string }): JSX.Element {
  const axis = makeAxis(Math.max(0, ...data.map((d) => d.value)));
  const innerW = W - PAD.left - PAD.right;
  const group = innerW / Math.max(1, data.length);
  const barW = Math.min(34, group * 0.6);
  const step = labelStep(data.length);
  const base = yFor(0, axis.max);
  const summary = data.map((d) => `${d.label}: ${formatBRL(d.value)}`).join("; ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${seriesLabel}. ${summary}`} className="h-auto w-full">
      <Grid axis={axis} />
      {data.map((d, i) => {
        const cx = PAD.left + group * i + group / 2;
        const h = base - yFor(d.value, axis.max);
        return (
          <g key={d.label + i}>
            <rect className="bar-grow" style={{ "--i": i, transformBox: "fill-box" } as React.CSSProperties} x={cx - barW / 2} y={base - h} width={barW} height={Math.max(h, 0)} rx="3" fill={color}>
              <title>{`${d.label}: ${formatBRL(d.value)}`}</title>
            </rect>
            {i % step === 0 ? <text x={cx} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted-foreground)">{d.label}</text> : null}
          </g>
        );
      })}
    </svg>
  );
}

export function AreaChart({ data, seriesLabel }: { data: Array<{ label: string; value: number }>; seriesLabel: string }): JSX.Element {
  const axis = makeAxis(Math.max(0, ...data.map((d) => d.value)));
  const innerW = W - PAD.left - PAD.right;
  const n = data.length;
  const xFor = (i: number): number => (n === 1 ? PAD.left + innerW / 2 : PAD.left + (innerW * i) / (n - 1));
  const points = data.map((d, i) => `${xFor(i)},${yFor(d.value, axis.max)}`);
  const line = points.length > 1 ? `M ${points.join(" L ")}` : "";
  const base = yFor(0, axis.max);
  const area = points.length > 1 ? `${line} L ${xFor(n - 1)},${base} L ${xFor(0)},${base} Z` : "";
  const step = labelStep(n);
  const summary = data.map((d) => `${d.label}: ${formatBRL(d.value)}`).join("; ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${seriesLabel}. ${summary}`} className="h-auto w-full">
      <defs>
        <linearGradient id="area-fill" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="var(--chart-1)" stopOpacity="0.28" />
          <stop offset="100%" stopColor="var(--chart-1)" stopOpacity="0" />
        </linearGradient>
      </defs>
      <Grid axis={axis} />
      {area ? <path d={area} fill="url(#area-fill)" style={{ animation: "fade-in 0.9s ease-out both" }} /> : null}
      {line ? <path d={line} fill="none" stroke="var(--chart-1)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" pathLength={1} className="line-draw" style={{ "--len": 1 } as React.CSSProperties} /> : null}
      {data.map((d, i) => (
        <g key={d.label + i}>
          <circle cx={xFor(i)} cy={yFor(d.value, axis.max)} r="3.5" fill="var(--background)" stroke="var(--chart-1)" strokeWidth="2">
            <title>{`${d.label}: ${formatBRL(d.value)}`}</title>
          </circle>
          {i % step === 0 ? <text x={xFor(i)} y={H - 8} textAnchor="middle" fontSize="10" fill="var(--muted-foreground)">{d.label}</text> : null}
        </g>
      ))}
    </svg>
  );
}

export type DonutSegment = { label: string; value: number; color: string };

export function DonutChart({ segments, centerLabel }: { segments: DonutSegment[]; centerLabel: string }): JSX.Element {
  const total = segments.reduce((acc, s) => acc + s.value, 0);
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const offsets = segments.map((_, i) => segments.slice(0, i).reduce((acc, seg) => acc + (total > 0 ? (seg.value / total) * circumference : 0), 0));
  const summary = segments.map((s) => `${s.label}: ${s.value}`).join("; ");
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row">
      <svg viewBox="0 0 140 140" role="img" aria-label={`${centerLabel}. ${summary}`} className="h-36 w-36 shrink-0 -rotate-90">
        <circle cx="70" cy="70" r={radius} fill="none" stroke="var(--border-subtle)" strokeWidth="14" />
        {segments.map((s, idx) => {
          const length = total > 0 ? (s.value / total) * circumference : 0;
          const el = (
            <circle key={s.label} cx="70" cy="70" r={radius} fill="none" stroke={s.color} strokeWidth="14" strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`} strokeDashoffset={-offsets[idx]} style={{ animation: "fade-in 0.8s ease-out both" }}>
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          );
          return el;
        })}
        <g className="rotate-90" style={{ transformOrigin: "70px 70px" }}>
          <text x="70" y="68" textAnchor="middle" fontSize="22" fontWeight="600" fill="var(--foreground)">{total}</text>
          <text x="70" y="84" textAnchor="middle" fontSize="9" fill="var(--muted-foreground)">{centerLabel}</text>
        </g>
      </svg>
      <ul className="w-full space-y-2 text-sm">
        {segments.map((s) => (
          <li key={s.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-muted"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} aria-hidden="true" />{s.label}</span>
            <span className="font-medium text-foreground">{s.value}<span className="ml-1.5 text-xs font-normal text-muted-foreground">{total > 0 ? `${Math.round((s.value / total) * 100)}%` : ""}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function HBarList({ items, format = "currency" }: { items: Array<{ label: string; value: number; color?: string }>; format?: "currency" | "integer" }): JSX.Element {
  const max = Math.max(0, ...items.map((i) => i.value));
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={item.label + i}>
          <div className="mb-1 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-muted">{item.label}</span>
            <span className="shrink-0 font-medium text-foreground">{format === "currency" ? formatBRL(item.value) : item.value}</span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-border-subtle">
            <div className="bar-grow-x h-full rounded-full" style={{ "--i": i, width: `${max > 0 ? Math.max((item.value / max) * 100, 2) : 0}%`, background: item.color ?? "var(--chart-1)" } as React.CSSProperties} />
          </div>
        </li>
      ))}
    </ul>
  );
}
