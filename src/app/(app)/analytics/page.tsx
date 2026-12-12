"use client";

import { useMemo, useState } from "react";
import { Activity, Gem } from "lucide-react";
import { useStore } from "@/lib/store";
import { BarList, CHART_COLOR, ChartCard, ColumnChart, LineChart, type Series } from "@/components/charts";
import { Card, EmptyState, PageHeader, Select, cn } from "@/components/ui";
import { dateOf, formatShort, inPeriod, parseISODate, periodFor, periodLabel, today, type Period } from "@/lib/dates";
import { delta, finances, formatNumber, lastPeriods, metricSeries } from "@/lib/metrics";
import { executionIn, isActive, isDone, ventureProgress } from "@/lib/progress";
import type { Venture } from "@/lib/types";

type Grain = "weekly" | "monthly" | "quarterly";
const GRAINS: { id: Grain; label: string; count: number }[] = [
  { id: "weekly", label: "12 weeks", count: 12 },
  { id: "monthly", label: "6 months", count: 6 },
  { id: "quarterly", label: "4 quarters", count: 4 },
];
const monthShort = new Intl.DateTimeFormat(undefined, { month: "short" });

function shortLabel(grain: Grain, p: Period) {
  if (grain === "weekly") return formatShort(p.start);
  if (grain === "monthly") return monthShort.format(parseISODate(p.start));
  return periodLabel("quarterly", p.start).replace(/ 20(\d\d)$/, " ’$1");
}

function SectionTitle({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="mb-3 mt-2">
      <h2 className="flex items-center gap-2 text-2xl font-semibold">{icon}{title}</h2>
      <p className="text-sm text-muted">{children}</p>
    </div>
  );
}

export default function AnalyticsPage() {
  const { data } = useStore();
  const [grain, setGrain] = useState<Grain>("monthly");
  const [ventureId, setVentureId] = useState("");
  const t0 = today();
  const cur = data.settings.currency;
  const allVentures = data.ventures.filter(isActive).sort((a, b) => a.sort_order - b.sort_order);
  const ventures = allVentures.filter((v) => !ventureId || v.id === ventureId);
  const periods = useMemo(() => lastPeriods(grain, GRAINS.find((g) => g.id === grain)!.count, t0), [grain, t0]);
  const labels = periods.map((p) => shortLabel(grain, p));
  const tasks = data.tasks.filter(isActive);
  const colorOf = (v: Venture) => CHART_COLOR[v.color] ?? CHART_COLOR.sage;
  const money = (n: number) => formatNumber(n, "currency", cur);

  // ---- Activity ----
  const completedSeries: Series[] = ventures.map((v) => ({
    key: v.id, label: v.name, color: colorOf(v),
    values: periods.map((p) => tasks.filter((t) => t.venture_id === v.id && isDone(t) && inPeriod(dateOf(t.completed_at), p)).length),
  }));
  const rateSeries: Series[] = ventures.map((v) => {
    const ex = periods.map((p) => executionIn(tasks, p, v.id));
    return {
      key: v.id, label: v.name, color: colorOf(v),
      values: ex.map((e) => e.percent),
      notes: ex.map((e) => (e.total ? `${e.done} of ${e.total} planned done` : "Nothing planned")),
    };
  });
  const quarter = periodFor("quarterly", t0);
  const projectsDone = data.projects.filter((p) => isActive(p) && (!ventureId || p.venture_id === ventureId));
  const projectSeries: Series[] = [{
    key: "projects", label: "Projects completed", color: CHART_COLOR.lavender,
    values: periods.map((p) => projectsDone.filter((x) => inPeriod(dateOf(x.completed_at), p)).length),
  }];

  // ---- Outcomes ----
  const fin = periods.map((p) => finances(data.metrics, data.metric_entries, p, ventureId || undefined));
  const hasMoney = data.metrics.some((m) => !m.archived_at && (m.category === "revenue" || m.category === "expense") && (!ventureId || m.venture_id === ventureId));
  const finSeries: Series[] = [
    { key: "rev", label: "Revenue", color: CHART_COLOR.sage, values: fin.map((f) => f.revenue) },
    { key: "exp", label: "Expenses", color: CHART_COLOR.blush, values: fin.map((f) => f.expenses) },
    { key: "profit", label: "Profit", color: CHART_COLOR.lavender, values: fin.map((f) => f.profit) },
  ];
  const growthMetrics = data.metrics.filter((m) => !m.archived_at && (m.category === "customers" || m.category === "audience" || m.category === "partnerships") && (!ventureId || m.venture_id === ventureId))
    .sort((a, b) => allVentures.findIndex((v) => v.id === a.venture_id) - allVentures.findIndex((v) => v.id === b.venture_id) || a.sort_order - b.sort_order);

  // ---- Quarterly history ----
  const quarters = lastPeriods("quarterly", 4, t0).reverse();

  const tableFrom = (series: Series[], fmt: (n: number) => string = String) => ({
    columns: ["Period", ...series.map((s) => s.label)],
    rows: labels.map((l, i) => [l, ...series.map((s) => (s.values[i] === null ? "—" : fmt(s.values[i]!)))]),
  });

  return (
    <div className="grid grid-cols-1 gap-6">
      <PageHeader title="Analytics & Progress" subtitle="Effort and results, kept side by side but never mixed." />

      <div className="flex flex-wrap gap-2">
        <div className="flex gap-1 rounded-full bg-cream p-1 ring-1 ring-sand">
          {GRAINS.map((g) => (
            <button key={g.id} type="button" onClick={() => setGrain(g.id)}
              className={cn("rounded-full px-3.5 py-1.5 text-sm", grain === g.id ? "bg-charcoal font-medium text-ivory" : "text-muted hover:text-charcoal")}>{g.label}</button>
          ))}
        </div>
        <Select aria-label="Filter by venture" className="w-auto! sm:ml-auto" value={ventureId} onChange={(e) => setVentureId(e.target.value)}>
          <option value="">All ventures</option>
          {allVentures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
      </div>

      {/* ================= ACTIVITY ================= */}
      <section className="grid gap-6">
        <SectionTitle icon={<Activity size={20} className="text-lavender-600" />} title="Activity">What you did: tasks, execution and projects. Effort is necessary, but it isn’t traction.</SectionTitle>
        <div className="grid gap-6 xl:grid-cols-2">
          <ChartCard title="Tasks completed" subtitle={`Per ${grain.replace("ly", "")}, by venture`} kind="activity" table={tableFrom(completedSeries)}>
            <ColumnChart labels={labels} series={completedSeries} format={(n) => `${n} task${n === 1 ? "" : "s"}`} />
          </ChartCard>
          <ChartCard title="Execution rate" kind="activity"
            subtitle={`Of the tasks planned for each ${grain.replace("ly", "")}, how many you finished. 100% = you did everything you planned. Tasks without a due date count in the ${grain.replace("ly", "")} you created them.`}
            table={{ columns: ["Period", ...rateSeries.map((s) => s.label)], rows: labels.map((l, i) => [l, ...rateSeries.map((s) => (s.values[i] === null ? "—" : `${s.values[i]}% (${s.notes?.[i]?.split(" planned")[0]})`))]) }}>
            <ColumnChart labels={labels} series={rateSeries} format={(n) => `${n}%`} max={100} showZero />
          </ChartCard>
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <ChartCard title="Venture progress" subtitle="Overall execution: completed ÷ all tasks" kind="activity"
            table={{ columns: ["Venture", "Overall", `This quarter (${periodLabel("quarterly", quarter.start)})`], rows: ventures.map((v) => {
              const q = executionIn(tasks, quarter, v.id);
              const o = ventureProgress(data.tasks, v.id);
              return [v.name, o.percent === null ? "—" : `${o.percent}% (${o.done}/${o.total})`, q.percent === null ? "—" : `${q.percent}% (${q.done}/${q.total})`];
            }) }}>
            <BarList max={100} items={ventures.map((v) => {
              const p = ventureProgress(data.tasks, v.id);
              return { key: v.id, label: v.name, value: p.percent, color: colorOf(v), note: p.total ? `${p.done}/${p.total}` : undefined };
            })} />
          </ChartCard>
          <ChartCard title="Projects completed" subtitle={`${projectsDone.filter((p) => p.status === "completed").length} completed · ${projectsDone.filter((p) => p.status === "active").length} active · ${projectsDone.filter((p) => p.status === "on_hold").length} on hold`} kind="activity" table={tableFrom(projectSeries)}>
            <ColumnChart labels={labels} series={projectSeries} format={(n) => `${n} project${n === 1 ? "" : "s"}`} />
          </ChartCard>
        </div>
      </section>

      {/* ================= OUTCOMES ================= */}
      <section className="grid gap-6">
        <SectionTitle icon={<Gem size={20} className="text-honey-600" />} title="Outcomes">What the market gave back: money, customers and audience. This is the evidence for viability.</SectionTitle>
        {hasMoney ? (
          <ChartCard title="Revenue, expenses & profit" subtitle={`In ${cur}, per ${grain.replace("ly", "")}${ventureId ? "" : ", all ventures"}`} kind="outcome" table={tableFrom(finSeries, money)}>
            <ColumnChart labels={labels} series={finSeries} format={money} />
          </ChartCard>
        ) : (
          <EmptyState title="No revenue or expense metrics yet">Add “Revenue” and “Expenses” metrics on a venture page, then record amounts as they happen.</EmptyState>
        )}
        {growthMetrics.length > 0 ? (
          <div>
            <h3 className="mb-3 text-lg font-semibold">Customer & audience growth</h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {growthMetrics.map((m) => {
                const v = allVentures.find((x) => x.id === m.venture_id);
                const values = metricSeries(m, data.metric_entries, periods);
                const last = values[values.length - 1], first = values.find((x) => x !== null) ?? null;
                const d = delta(last, first);
                const fmt = (n: number) => formatNumber(n, m.unit, cur);
                return (
                  <ChartCard key={m.id} title={m.name} subtitle={v?.name} kind="outcome"
                    table={{ columns: ["Period", m.name], rows: labels.map((l, i) => [l, values[i] === null ? "—" : fmt(values[i]!)]) }}>
                    <div className="mb-1 flex items-baseline gap-2">
                      <span className="font-display text-2xl font-semibold">{formatNumber(last, m.unit, cur)}</span>
                      {d && d.abs !== 0 && <span className={cn("text-xs", d.abs > 0 ? "text-sage-700" : "text-blush-700")}>{d.abs > 0 ? "+" : ""}{fmt(d.abs)} over this range</span>}
                    </div>
                    {values.some((x) => x !== null) ? (
                      <LineChart labels={labels} height={150} format={fmt}
                        series={[{ key: m.id, label: m.name, color: v ? colorOf(v) : CHART_COLOR.sage, values }]} />
                    ) : <p className="py-6 text-center text-sm text-muted">No values recorded in this range yet.</p>}
                  </ChartCard>
                );
              })}
            </div>
          </div>
        ) : (
          <EmptyState title="No customer or audience metrics yet">Track customers, subscribers or followers on a venture page to see growth here.</EmptyState>
        )}
      </section>

      {/* ================= QUARTERS ================= */}
      <section>
        <h2 className="mb-1 text-2xl font-semibold">Quarter by quarter</h2>
        <p className="mb-3 text-sm text-muted">Activity and outcomes for each venture over the last four quarters, with the decision you recorded.</p>
        <div className="grid gap-4 lg:grid-cols-2">
          {ventures.map((v) => (
            <Card key={v.id} className="overflow-x-auto">
              <h3 className="mb-2 flex items-center gap-2 font-sans text-sm font-semibold"><span className="h-2.5 w-2.5 rounded-full" style={{ background: colorOf(v) }} />{v.name}</h3>
              <table className="w-full min-w-[420px] text-sm">
                <thead className="text-left text-xs text-muted">
                  <tr><th className="py-1 font-medium">Quarter</th><th className="py-1 text-right font-medium">Tasks done</th><th className="py-1 text-right font-medium">Execution</th><th className="py-1 text-right font-medium">Revenue</th><th className="py-1 text-right font-medium">Profit</th><th className="py-1 text-right font-medium">Wins</th><th className="py-1 text-right font-medium">Decision</th></tr>
                </thead>
                <tbody>
                  {quarters.map((q) => {
                    const doneQ = tasks.filter((t) => t.venture_id === v.id && isDone(t) && inPeriod(dateOf(t.completed_at), q)).length;
                    const exec = executionIn(tasks, q, v.id);
                    const f = finances(data.metrics, data.metric_entries, q, v.id);
                    const wins = data.wins.filter((w) => w.venture_id === v.id && inPeriod(w.achieved_on, q)).length;
                    const y = Number(q.start.slice(0, 4)), qn = Math.floor((Number(q.start.slice(5, 7)) - 1) / 3) + 1;
                    const review = data.quarterly_reviews.find((r) => r.venture_id === v.id && r.year === y && r.quarter === qn);
                    return (
                      <tr key={q.start} className="border-t border-sand">
                        <td className="py-1.5">{periodLabel("quarterly", q.start)}</td>
                        <td className="py-1.5 text-right tabular-nums">{doneQ}</td>
                        <td className="py-1.5 text-right tabular-nums">{exec.percent === null ? "—" : `${exec.percent}%`}</td>
                        <td className="py-1.5 text-right tabular-nums">{formatNumber(f.revenue, "currency", cur)}</td>
                        <td className={cn("py-1.5 text-right tabular-nums", f.profit !== null && f.profit < 0 && "text-blush-700")}>{formatNumber(f.profit, "currency", cur)}</td>
                        <td className="py-1.5 text-right tabular-nums">{wins}</td>
                        <td className="py-1.5 text-right capitalize">{review?.decision ?? <span className="text-faint">—</span>}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
          ))}
        </div>
      </section>
      <p className="text-xs text-muted">Every chart has a table view (top-right toggle). Hover or tap a chart for exact values.</p>
    </div>
  );
}

