"use client";

// Small, dependency-free SVG charts.
// Conventions: one y-axis only; bars <= 24px with 4px rounded data ends; 2px lines;
// 8px end markers with a surface ring; hairline grid; hover tooltip on every chart;
// a legend for 2+ series; and a table view so nothing depends on colour alone.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { BarChart3, Table2 } from "lucide-react";
import { Badge, Card, cn } from "./ui";

/** Chart colours per venture theme — deeper than the UI pastels, validated for colour-blind separation. */
export const CHART_COLOR: Record<string, string> = {
  sage: "#4a7a3d",
  blush: "#d9708a",
  lavender: "#5b4aa8",
  honey: "#d6a535",
  sky: "#4f9fd1",
  clay: "#803a1f",
};
const SURFACE = "#fffdf9";
const GRID = "#ede7de";
const AXIS_TEXT = "#75717a";

export interface Series {
  key: string;
  label: string;
  color: string;
  values: (number | null)[];
  /** Optional extra line per point, shown in the tooltip (e.g. "2 of 4 done"). */
  notes?: (string | null)[];
}

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

function niceTicks(min: number, max: number, count = 4, integer = false): number[] {
  if (min === max) max = min + 1;
  const raw = (max - min) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  let step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  if (integer) step = Math.max(1, Math.ceil(step));
  const lo = Math.floor(min / step) * step;
  const hi = Math.ceil(max / step) * step;
  const ticks: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) ticks.push(Math.round(v * 1e6) / 1e6);
  return ticks;
}

const compact = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 1 });

function Legend({ series }: { series: Series[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />{s.label}</li>
      ))}
    </ul>
  );
}

function Tooltip({ x, width, label, rows, format }: { x: number; width: number; label: string; rows: { s: Series; v: number | null; note?: string | null }[]; format: (n: number) => string }) {
  const left = Math.min(Math.max(x - 80, 0), Math.max(width - 170, 0));
  return (
    <div className="pointer-events-none absolute top-0 z-10 w-[170px] rounded-xl border border-sand bg-ivory px-3 py-2 text-xs shadow-[var(--shadow-lift)]" style={{ left }}>
      <div className="mb-1 font-medium text-charcoal">{label}</div>
      {rows.map(({ s, v, note }) => (
        <div key={s.key} className="text-ink-soft">
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-1.5"><span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: s.color }} /><span className="truncate">{s.label}</span></span>
            <span className="tabular-nums font-medium text-charcoal">{v === null ? "—" : format(v)}</span>
          </div>
          {note && <div className="pl-3.5 text-[11px] text-muted">{note}</div>}
        </div>
      ))}
    </div>
  );
}

interface ChartProps {
  labels: string[];
  series: Series[];
  format?: (n: number) => string;
  height?: number;
  reference?: { value: number; label: string };
  /** Fix the top of the scale (e.g. 100 for percentages). */
  max?: number;
  /** Draw a thin stub for zero values, so "0" reads differently from "no data". */
  showZero?: boolean;
}

/** Grouped column chart. Handles negative values (e.g. a loss) around a zero baseline. */
export function ColumnChart({ labels, series, format = (n) => compact.format(n), height = 220, reference, max, showZero }: ChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 44, r: 8, t: 10, b: 26 };
  const vals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  if (reference) vals.push(reference.value);
  if (max !== undefined) vals.push(max);
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(0, ...vals, 1), 4, vals.every(Number.isInteger));
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const plotW = Math.max(width - pad.l - pad.r, 10), plotH = height - pad.t - pad.b;
  const y = (v: number) => pad.t + plotH - ((v - lo) / (hi - lo)) * plotH;
  const band = plotW / Math.max(labels.length, 1);
  const gap = 2;
  const barW = Math.max(3, Math.min(24, (band * 0.72 - gap * (series.length - 1)) / Math.max(series.length, 1)));
  const groupW = barW * series.length + gap * (series.length - 1);
  const showEvery = Math.ceil(labels.length / Math.max(1, Math.floor(plotW / 56)));

  const bar = (x: number, v: number) => {
    const y0 = y(0), y1 = y(v), h = Math.abs(y1 - y0), r = Math.min(4, h, barW / 2);
    if (h < 0.5) return showZero ? `M${x},${y0} V${y0 - 2} H${x + barW} V${y0} Z` : "";
    return v >= 0
      ? `M${x},${y0} V${y1 + r} Q${x},${y1} ${x + r},${y1} H${x + barW - r} Q${x + barW},${y1} ${x + barW},${y1 + r} V${y0} Z`
      : `M${x},${y0} V${y1 - r} Q${x},${y1} ${x + r},${y1} H${x + barW - r} Q${x + barW},${y1} ${x + barW},${y1 - r} V${y0} Z`;
  };

  return (
    <div>
      <Legend series={series} />
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`Column chart: ${series.map((s) => s.label).join(", ")}`}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "#ddd5c9" : GRID} strokeWidth={1} />
                <text x={pad.l - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT}>{compact.format(t)}</text>
              </g>
            ))}
            {labels.map((l, i) => (
              <g key={i}>
                {hover === i && <rect x={pad.l + band * i} y={pad.t} width={band} height={plotH} fill="#f5f0e8" />}
                {series.map((s, si) => {
                  const v = s.values[i];
                  if (v === null || v === undefined) return null;
                  const x = pad.l + band * i + (band - groupW) / 2 + si * (barW + gap);
                  return <path key={s.key} d={bar(x, v)} fill={s.color} />;
                })}
                {i % showEvery === 0 && <text x={pad.l + band * i + band / 2} y={height - 8} textAnchor="middle" fontSize={11} fill={AXIS_TEXT}>{l}</text>}
                <rect x={pad.l + band * i} y={pad.t} width={band} height={plotH} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            ))}
            {reference && (
              <g pointerEvents="none">
                <line x1={pad.l} x2={width - pad.r} y1={y(reference.value)} y2={y(reference.value)} stroke={AXIS_TEXT} strokeWidth={1.5} strokeDasharray="6 4" />
                <text x={width - pad.r} y={y(reference.value) - 5} textAnchor="end" fontSize={11} fill={AXIS_TEXT}>{reference.label} {format(reference.value)}</text>
              </g>
            )}
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tooltip x={pad.l + band * hover + band / 2} width={width} label={labels[hover]} rows={series.map((s) => ({ s, v: s.values[hover], note: s.notes?.[hover] }))} format={format} />
        )}
      </div>
    </div>
  );
}

/** Multi-series line chart with crosshair tooltip and direct end labels. */
export function LineChart({ labels, series, format = (n) => compact.format(n), height = 220 }: ChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const direct = width >= 480 && series.length <= 4;
  const pad = { l: 44, r: direct ? 104 : 12, t: 12, b: 26 };
  const vals = series.flatMap((s) => s.values.filter((v): v is number => v !== null));
  const ticks = niceTicks(Math.min(0, ...vals), Math.max(...vals, 1), 4, vals.every(Number.isInteger));
  const lo = ticks[0], hi = ticks[ticks.length - 1];
  const plotW = Math.max(width - pad.l - pad.r, 10), plotH = height - pad.t - pad.b;
  const step = labels.length > 1 ? plotW / (labels.length - 1) : 0;
  const x = (i: number) => pad.l + (labels.length > 1 ? step * i : plotW / 2);
  const y = (v: number) => pad.t + plotH - ((v - lo) / (hi - lo)) * plotH;
  const showEvery = Math.ceil(labels.length / Math.max(1, Math.floor(plotW / 56)));

  const path = (vs: (number | null)[]) => {
    let d = "", pen = false;
    vs.forEach((v, i) => {
      if (v === null || v === undefined) { pen = false; return; }
      d += `${pen ? "L" : "M"}${x(i)},${y(v)} `;
      pen = true;
    });
    return d;
  };
  const lastIdx = (vs: (number | null)[]) => { for (let i = vs.length - 1; i >= 0; i--) if (vs[i] !== null && vs[i] !== undefined) return i; return -1; };

  // Direct labels at line ends, nudged apart so they never overlap.
  const ends = series.map((s) => { const i = lastIdx(s.values); return i < 0 ? null : { s, i, y: y(s.values[i]!) }; }).filter(Boolean) as { s: Series; i: number; y: number }[];
  ends.sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14;

  return (
    <div>
      <Legend series={series} />
      <div ref={ref} className="relative" onMouseLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`Line chart: ${series.map((s) => s.label).join(", ")}`}
            onMouseMove={(e) => {
              const bx = e.currentTarget.getBoundingClientRect().left;
              const i = Math.round((e.clientX - bx - pad.l) / (step || 1));
              setHover(Math.max(0, Math.min(labels.length - 1, i)));
            }}>
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.l} x2={pad.l + plotW} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
                <text x={pad.l - 6} y={y(t)} dy="0.32em" textAnchor="end" fontSize={11} fill={AXIS_TEXT}>{compact.format(t)}</text>
              </g>
            ))}
            {labels.map((l, i) => i % showEvery === 0 && <text key={i} x={x(i)} y={height - 8} textAnchor="middle" fontSize={11} fill={AXIS_TEXT}>{l}</text>)}
            {hover !== null && <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={pad.t + plotH} stroke="#ddd5c9" strokeWidth={1} />}
            {series.map((s) => (
              <g key={s.key}>
                <path d={path(s.values)} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
                {(() => { const i = lastIdx(s.values); return i >= 0 && <circle cx={x(i)} cy={y(s.values[i]!)} r={4} fill={s.color} stroke={SURFACE} strokeWidth={2} />; })()}
                {hover !== null && s.values[hover] !== null && s.values[hover] !== undefined &&
                  <circle cx={x(hover)} cy={y(s.values[hover]!)} r={4.5} fill={s.color} stroke={SURFACE} strokeWidth={2} />}
              </g>
            ))}
            {direct && ends.map((e) => (
              <text key={e.s.key} x={x(e.i) + 9} y={e.y} dy="0.32em" fontSize={11} fill="#4a484f">
                {e.s.label.length > 14 ? e.s.label.slice(0, 13) + "…" : e.s.label}
              </text>
            ))}
          </svg>
        )}
        {hover !== null && width > 0 && (
          <Tooltip x={x(hover)} width={width} label={labels[hover]} rows={series.map((s) => ({ s, v: s.values[hover], note: s.notes?.[hover] }))} format={format} />
        )}
      </div>
    </div>
  );
}

/** Horizontal bars for comparing a few named items (e.g. ventures). Value at the bar tip. */
export function BarList({ items, format = (n) => `${n}%`, max }: { items: { key: string; label: string; value: number | null; color: string; note?: string }[]; format?: (n: number) => string; max?: number }) {
  const top = max ?? Math.max(1, ...items.map((i) => i.value ?? 0));
  return (
    <ul className="grid gap-3">
      {items.map((it) => (
        <li key={it.key} title={`${it.label}: ${it.value === null ? "no data" : format(it.value)}${it.note ? ` · ${it.note}` : ""}`}>
          <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
            <span className="truncate text-ink-soft">{it.label}</span>
            <span className="shrink-0 tabular-nums font-medium">{it.value === null ? "—" : format(it.value)}{it.note && <span className="ml-1 text-xs font-normal text-muted">{it.note}</span>}</span>
          </div>
          <div className="h-3 w-full">
            <div className="h-full rounded-r-[4px] transition-[width] duration-500" style={{ width: `${it.value ? Math.max(1, (it.value / top) * 100) : 0}%`, background: it.color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Card wrapper with a Chart/Table toggle and an Activity/Outcome tag. */
export function ChartCard({ title, subtitle, kind, table, children, className }: {
  title: string; subtitle?: string; kind: "activity" | "outcome"; className?: string; children: ReactNode;
  table: { columns: string[]; rows: (string | number)[][] };
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  return (
    <Card className={className}>
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-semibold">{title}</h3>
            <Badge tone={kind === "outcome" ? "honey" : "lavender"}>{kind === "outcome" ? "Outcome" : "Activity"}</Badge>
          </div>
          {subtitle && <p className="text-xs text-muted">{subtitle}</p>}
        </div>
        <div className="flex shrink-0 rounded-full bg-cream p-0.5 ring-1 ring-sand">
          {(["chart", "table"] as const).map((v) => (
            <button key={v} type="button" aria-label={v === "chart" ? "Show chart" : "Show table"} aria-pressed={view === v} onClick={() => setView(v)}
              className={cn("rounded-full p-1.5", view === v ? "bg-ivory text-charcoal shadow-[var(--shadow-soft)]" : "text-muted")}>
              {v === "chart" ? <BarChart3 size={14} /> : <Table2 size={14} />}
            </button>
          ))}
        </div>
      </div>
      {view === "chart" ? children : (
        <div className="max-h-72 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 bg-ivory text-left text-xs text-muted">
              <tr>{table.columns.map((c, i) => <th key={c} className={cn("py-1.5 pr-3 font-medium", i > 0 && "text-right")}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((r, ri) => (
                <tr key={ri} className="border-t border-sand">
                  {r.map((c, ci) => <td key={ci} className={cn("py-1.5 pr-3", ci > 0 && "text-right tabular-nums")}>{c}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
