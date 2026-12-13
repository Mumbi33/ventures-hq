"use client";

import { useMemo, useState } from "react";
import { BarChart3, History, Pencil, Plus, TrendingDown, TrendingUp } from "lucide-react";
import { useStore } from "@/lib/store";
import { delta, finances, formatNumber, lastPeriods, metricSeries, metricValue } from "@/lib/metrics";
import { VENTURE_TYPES, typeForSlug, ventureType, type VentureTypeId } from "@/lib/venture-types";
import { formatLong, periodFor, periodLabel, shiftPeriod, today } from "@/lib/dates";
import type { Metric, Venture } from "@/lib/types";
import { useForms } from "./forms";
import { CHART_COLOR } from "./charts";
import { Badge, Button, Card, CardTitle, Modal, ProgressBar, Select, cn } from "./ui";

function Sparkline({ values, color }: { values: (number | null)[]; color: string }) {
  const pts = values.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (pts.length < 2) return <span className="inline-block w-[72px]" />;
  const min = Math.min(...pts.map((p) => p.v)), max = Math.max(...pts.map((p) => p.v));
  const x = (i: number) => 2 + (i / (values.length - 1)) * 68;
  const y = (v: number) => 20 - (max === min ? 0.5 : (v - min) / (max - min)) * 16;
  return (
    <svg width={72} height={24} aria-hidden className="shrink-0">
      <path d={pts.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.v)}`).join(" ")} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={x(pts[pts.length - 1].i)} cy={y(pts[pts.length - 1].v)} r={2.5} fill={color} />
    </svg>
  );
}

function Delta({ d, invert = false }: { d: ReturnType<typeof delta>; invert?: boolean }) {
  if (!d || d.abs === 0) return null;
  const good = invert ? d.abs < 0 : d.abs > 0;
  const Icon = d.abs > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs", good ? "text-sage-700" : "text-blush-700")}>
      <Icon size={12} />{d.pct !== null ? `${d.abs > 0 ? "+" : ""}${d.pct}%` : `${d.abs > 0 ? "+" : ""}${d.abs}`}
    </span>
  );
}

export function MetricHistory({ metric, onClose }: { metric: Metric; onClose: () => void }) {
  const { data } = useStore();
  const { openEntry } = useForms();
  const cur = data.settings.currency;
  const entries = data.metric_entries.filter((e) => e.metric_id === metric.id).sort((a, b) => b.entry_date.localeCompare(a.entry_date));
  const t0 = today();
  const compare = (["monthly", "quarterly"] as const).map((tf) => {
    const now = periodFor(tf, t0), prev = periodFor(tf, shiftPeriod(tf, t0, -1));
    const a = metricValue(metric, data.metric_entries, now), b = metricValue(metric, data.metric_entries, prev);
    return { tf, nowLabel: periodLabel(tf, now.start), prevLabel: periodLabel(tf, prev.start), a, b, d: delta(a, b) };
  });
  return (
    <Modal open onClose={onClose} title={metric.name} wide>
      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        {compare.map((c) => (
          <div key={c.tf} className="rounded-2xl bg-cream p-3">
            <div className="text-xs text-muted">{c.nowLabel} vs {c.prevLabel}</div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="font-display text-2xl font-semibold">{formatNumber(c.a, metric.unit, cur)}</span>
              <span className="text-sm text-muted">vs {formatNumber(c.b, metric.unit, cur)}</span>
              <Delta d={c.d} invert={metric.category === "expense"} />
            </div>
          </div>
        ))}
      </div>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-sans text-sm font-semibold">All recorded values ({entries.length})</h3>
        <Button size="sm" onClick={() => openEntry({ defaults: { metric_id: metric.id } })}><Plus size={14} /> Record</Button>
      </div>
      {entries.length ? (
        <ul className="grid max-h-80 grid-cols-1 overflow-y-auto">
          {entries.map((e) => (
            <li key={e.id}>
              <button type="button" onClick={() => openEntry({ existing: e })} className="flex w-full items-center gap-3 border-t border-sand px-1 py-2 text-left text-sm hover:bg-cream">
                <span className="w-32 shrink-0 text-muted">{formatLong(e.entry_date)}</span>
                <span className="font-medium tabular-nums">{formatNumber(Number(e.value), metric.unit, cur)}</span>
                {e.note && <span className="min-w-0 flex-1 truncate text-xs text-muted">{e.note}</span>}
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-muted">Nothing recorded yet.</p>}
      <p className="mt-3 text-xs text-muted">{metric.aggregation === "latest" ? "Each value is a running total; the latest one in a period counts." : "Values are added up within each period."} Every entry is kept, so months and quarters can always be compared.</p>
    </Modal>
  );
}

/** Configurable metrics for one venture, split into outcomes (traction) and activity (effort). */
export function MetricsCard({ venture }: { venture: Venture }) {
  const { data, insert, notify, mode } = useStore();
  const { openMetric, openEntry } = useForms();
  const [history, setHistory] = useState<Metric | null>(null);
  const cur = data.settings.currency;
  const t0 = today();
  const metrics = data.metrics.filter((m) => m.venture_id === venture.id && !m.archived_at).sort((a, b) => a.sort_order - b.sort_order);
  const [typeId, setTypeId] = useState<VentureTypeId>(() => typeForSlug(venture.slug));
  const templates = ventureType(typeId).metrics;
  const [picked, setPicked] = useState<Set<string>>(() => new Set(templates.map((t) => t.name)));
  const chooseType = (id: VentureTypeId) => { setTypeId(id); setPicked(new Set(ventureType(id).metrics.map((t) => t.name))); };
  const months = useMemo(() => lastPeriods("monthly", 6, t0), [t0]);
  const color = CHART_COLOR[venture.color] ?? CHART_COLOR.sage;

  const month = periodFor("monthly", t0), prevMonth = periodFor("monthly", shiftPeriod("monthly", t0, -1));
  const fin = finances(data.metrics, data.metric_entries, month, venture.id);
  const finPrev = finances(data.metrics, data.metric_entries, prevMonth, venture.id);
  const hasMoney = metrics.some((m) => m.category === "revenue" || m.category === "expense");

  async function addTemplates() {
    let n = 0;
    for (const [i, t] of templates.filter((t) => picked.has(t.name)).entries()) {
      if (await insert("metrics", { venture_id: venture.id, name: t.name, unit: t.unit, kind: t.kind, category: t.category, aggregation: t.aggregation, target_value: null, target_period: null, sort_order: i })) n++;
      else break;
    }
    if (n) notify("success", `${n} metric${n === 1 ? "" : "s"} added`);
  }

  const row = (m: Metric) => {
    const period = periodFor(m.target_period ?? "monthly", t0);
    const prev = periodFor(m.target_period ?? "monthly", shiftPeriod(m.target_period ?? "monthly", t0, -1));
    const v = metricValue(m, data.metric_entries, period);
    const d = delta(v, metricValue(m, data.metric_entries, prev));
    const series = metricSeries(m, data.metric_entries, months);
    return (
      <li key={m.id} className="rounded-2xl px-3 py-2.5 hover:bg-cream">
        <div className="flex items-center gap-2">
          <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setHistory(m)} title="Show history and comparisons">
            <div className="flex items-center gap-1 text-sm font-medium"><span className="truncate">{m.name}</span><History size={12} className="shrink-0 text-faint" /></div>
            <div className="flex flex-wrap items-baseline gap-x-2">
              <span className="whitespace-nowrap font-display text-xl font-semibold tabular-nums">{formatNumber(v, m.unit, cur)}</span>
              <span className="flex items-baseline gap-1.5 whitespace-nowrap">
                <Delta d={d} invert={m.category === "expense"} />
                <span className="text-[11px] text-muted">{m.aggregation === "latest" ? "now" : `this ${(m.target_period ?? "monthly").replace("ly", "")}`}</span>
              </span>
            </div>
          </button>
          <span className="hidden sm:block"><Sparkline values={series} color={color} /></span>
          <Button size="icon" variant="ghost" aria-label={`Record ${m.name}`} onClick={() => openEntry({ defaults: { metric_id: m.id } })}><Plus size={15} /></Button>
          <Button size="icon" variant="ghost" aria-label={`Edit ${m.name}`} onClick={() => openMetric({ existing: m })}><Pencil size={14} /></Button>
        </div>
        {m.target_value != null && (
          <div className="mt-1.5">
            <ProgressBar size="sm" color="honey"
              progress={{ done: v ?? 0, total: m.target_value, percent: m.target_value > 0 ? Math.min(100, Math.max(0, Math.round(((v ?? 0) / m.target_value) * 100))) : null }}
              label={`Target ${formatNumber(m.target_value, m.unit, cur)} per ${(m.target_period ?? "monthly").replace("ly", "")}`} />
          </div>
        )}
      </li>
    );
  };

  const outcomes = metrics.filter((m) => m.kind === "outcome");
  const activity = metrics.filter((m) => m.kind === "activity");

  return (
    <Card>
      <CardTitle icon={<BarChart3 size={18} />} action={metrics.length > 0 && (
        <div className="flex gap-1">
          <Button size="sm" variant="secondary" onClick={() => openEntry({ defaults: { venture_id: venture.id } })}><Plus size={14} /> Record</Button>
          <Button size="sm" variant="ghost" onClick={() => openMetric({ defaults: { venture_id: venture.id } })}>Add metric</Button>
        </div>
      )}>Metrics</CardTitle>

      {metrics.length === 0 ? (
        <div className="grid gap-3">
          <p className="text-sm text-muted">Choose what to track for {venture.name}. You can rename, add or archive metrics any time.</p>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Suggestions for</span>
            <Select className="w-auto!" value={typeId} onChange={(e) => chooseType(e.target.value as VentureTypeId)}>
              {VENTURE_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </Select>
          </label>
          <ul className="grid gap-1 sm:grid-cols-2">
            {templates.map((t) => (
              <li key={t.name}>
                <label className="flex items-center gap-2 rounded-xl px-2 py-1.5 text-sm hover:bg-cream">
                  <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={picked.has(t.name)}
                    onChange={() => setPicked((s) => { const n = new Set(s); if (n.has(t.name)) n.delete(t.name); else n.add(t.name); return n; })} />
                  <span className="flex-1">{t.name}</span>
                  <Badge tone={t.kind === "outcome" ? "honey" : "lavender"}>{t.kind}</Badge>
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void addTemplates()} disabled={!picked.size}>Add {picked.size} metric{picked.size === 1 ? "" : "s"}</Button>
            <Button variant="ghost" onClick={() => openMetric({ defaults: { venture_id: venture.id } })}>Create my own</Button>
          </div>
          {mode === "live" && <p className="text-xs text-muted">Needs the Phase 3 database update (docs/SETUP.md).</p>}
        </div>
      ) : (
        <div className="grid gap-4">
          {hasMoney && (
            <div className="grid grid-cols-3 gap-2 rounded-2xl bg-cream p-3">
              {([["Revenue", fin.revenue, finPrev.revenue, false], ["Expenses", fin.expenses, finPrev.expenses, true], ["Profit", fin.profit, finPrev.profit, false]] as const).map(([label, v, pv, inv]) => (
                <div key={label}>
                  <div className="text-[11px] text-muted">{label} · {periodLabel("monthly", month.start).split(" ")[0]}</div>
                  <div className={cn("font-display text-lg font-semibold tabular-nums", label === "Profit" && v !== null && v < 0 && "text-blush-700")}>{formatNumber(v, "currency", cur)}</div>
                  <Delta d={delta(v, pv)} invert={inv} />
                </div>
              ))}
            </div>
          )}
          {outcomes.length > 0 && (
            <section>
              <h3 className="mb-1 px-3 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-honey-700">Outcomes · traction</h3>
              <ul className="grid grid-cols-1">{outcomes.map(row)}</ul>
            </section>
          )}
          {activity.length > 0 && (
            <section>
              <h3 className="mb-1 px-3 font-sans text-[11px] font-semibold uppercase tracking-[0.14em] text-lavender-700">Activity · effort</h3>
              <ul className="grid grid-cols-1">{activity.map(row)}</ul>
            </section>
          )}
        </div>
      )}
      {history && <MetricHistory metric={data.metrics.find((m) => m.id === history.id) ?? history} onClose={() => setHistory(null)} />}
    </Card>
  );
}
