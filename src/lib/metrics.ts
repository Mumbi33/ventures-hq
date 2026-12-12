// Business metrics: how entries roll up into periods, and suggested starting metrics.
// Outcome metrics (traction) are kept apart from activity metrics (effort) everywhere.
import type { Metric, MetricAggregation, MetricCategory, MetricEntry, MetricKind, Timeframe } from "./types";
import { addMonths, periodFor, shiftPeriod, type Period } from "./dates";

const live = (m: Metric) => !m.archived_at;

/** Value of a metric for a period: summed, or the latest value recorded up to the period's end. */
export function metricValue(metric: Metric, entries: MetricEntry[], p: Period): number | null {
  const own = entries.filter((e) => e.metric_id === metric.id);
  if (metric.aggregation === "latest") {
    const upTo = own.filter((e) => e.entry_date <= p.end).sort((a, b) => a.entry_date.localeCompare(b.entry_date) || a.created_at.localeCompare(b.created_at));
    return upTo.length ? Number(upTo[upTo.length - 1].value) : null;
  }
  const inP = own.filter((e) => e.entry_date >= p.start && e.entry_date <= p.end);
  return inP.length ? inP.reduce((s, e) => s + Number(e.value), 0) : null;
}

/** The last `count` periods (oldest first) ending with the one containing `ref`. */
export function lastPeriods(timeframe: Exclude<Timeframe, "daily">, count: number, ref: string): Period[] {
  return Array.from({ length: count }, (_, i) => periodFor(timeframe, shiftPeriod(timeframe, ref, i - count + 1)));
}

export function metricSeries(metric: Metric, entries: MetricEntry[], periods: Period[]): (number | null)[] {
  return periods.map((p) => metricValue(metric, entries, p));
}

/** Sum of every live metric in a category for a venture (or all ventures) in a period. */
export function categoryTotal(metrics: Metric[], entries: MetricEntry[], category: MetricCategory, p: Period, ventureId?: string): number | null {
  const ms = metrics.filter((m) => live(m) && m.category === category && (!ventureId || m.venture_id === ventureId));
  const vals = ms.map((m) => metricValue(m, entries, p)).filter((v): v is number => v !== null);
  return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
}

export interface Finances { revenue: number | null; expenses: number | null; profit: number | null }

export function finances(metrics: Metric[], entries: MetricEntry[], p: Period, ventureId?: string): Finances {
  const revenue = categoryTotal(metrics, entries, "revenue", p, ventureId);
  const expenses = categoryTotal(metrics, entries, "expense", p, ventureId);
  const profit = revenue === null && expenses === null ? null : (revenue ?? 0) - (expenses ?? 0);
  return { revenue, expenses, profit };
}

/** Change of a metric between two periods (for "this month vs last month"). */
export function delta(curr: number | null, prev: number | null): { abs: number; pct: number | null } | null {
  if (curr === null || prev === null) return null;
  return { abs: curr - prev, pct: prev === 0 ? null : Math.round(((curr - prev) / Math.abs(prev)) * 100) };
}

export function formatNumber(n: number | null, unit?: string | null, currency?: string): string {
  if (n === null) return "—";
  const isMoney = unit === "currency";
  const fmt = new Intl.NumberFormat(undefined, isMoney && currency
    ? { style: "currency", currency, maximumFractionDigits: Math.abs(n) >= 1000 ? 0 : 2 }
    : { maximumFractionDigits: 2 });
  try {
    const s = fmt.format(n);
    return isMoney || !unit ? s : `${s} ${unit}`;
  } catch {
    return `${n}${unit && !isMoney ? ` ${unit}` : ""}`;
  }
}

export const previousYearSamePeriod = (p: Period): Period => ({ start: addMonths(p.start, -12), end: addMonths(p.end, -12) });

// ---------------------------------------------------------------------------
// Suggested metrics per venture (offered, never created automatically).
// unit "currency" means: shown in your currency from Settings.
// ---------------------------------------------------------------------------
export interface MetricTemplate {
  name: string;
  unit: string | null;
  kind: MetricKind;
  category: MetricCategory;
  aggregation: MetricAggregation;
}

const T = (name: string, category: MetricCategory, unit: string | null, kind: MetricKind, aggregation: MetricAggregation): MetricTemplate => ({ name, category, unit, kind, aggregation });

const COMMON = [
  T("Revenue", "revenue", "currency", "outcome", "sum"),
  T("Expenses", "expense", "currency", "outcome", "sum"),
  T("Time invested", "time", "hours", "activity", "sum"),
];

export const METRIC_TEMPLATES: Record<string, MetricTemplate[]> = {
  revops: [
    ...COMMON,
    T("Leads generated", "leads", "leads", "outcome", "sum"),
    T("Discovery calls", "engagement", "calls", "outcome", "sum"),
    T("Paying clients", "customers", "clients", "outcome", "latest"),
    T("LinkedIn followers", "audience", "followers", "outcome", "latest"),
    T("Automations delivered", "projects", "automations", "activity", "sum"),
  ],
  tgs: [
    ...COMMON,
    T("Customers", "customers", "customers", "outcome", "latest"),
    T("Orders", "leads", "orders", "outcome", "sum"),
    T("Social followers", "audience", "followers", "outcome", "latest"),
    T("Engagement", "engagement", "interactions", "outcome", "sum"),
    T("Partnerships", "partnerships", "partners", "outcome", "latest"),
  ],
  "remote-hunt": [
    ...COMMON,
    T("Subscribers", "audience", "subscribers", "outcome", "latest"),
    T("Community members", "audience", "members", "outcome", "latest"),
    T("Paid consultations", "customers", "consultations", "outcome", "sum"),
    T("Leads", "leads", "leads", "outcome", "sum"),
  ],
  "ee-career": [
    T("Time invested", "time", "hours", "activity", "sum"),
    T("Applications sent", "leads", "applications", "activity", "sum"),
    T("Companies contacted", "engagement", "companies", "activity", "sum"),
    T("Interviews", "customers", "interviews", "outcome", "sum"),
    T("Projects completed", "projects", "projects", "activity", "sum"),
    T("Skills completed", "other", "skills", "activity", "sum"),
  ],
};

export const templatesFor = (slug: string): MetricTemplate[] => METRIC_TEMPLATES[slug] ?? COMMON;
