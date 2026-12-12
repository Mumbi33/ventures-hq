// All "date" values are local calendar days in YYYY-MM-DD form.
// Weeks start on Monday.
import type { Timeframe } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

export function toISODate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function parseISODate(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function today(): string {
  return toISODate(new Date());
}

export function addDays(iso: string, days: number): string {
  const d = parseISODate(iso);
  d.setDate(d.getDate() + days);
  return toISODate(d);
}

export function addMonths(iso: string, months: number): string {
  const d = parseISODate(iso);
  const day = d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return toISODate(d);
}

export function startOfWeek(iso: string): string {
  const d = parseISODate(iso);
  const dow = (d.getDay() + 6) % 7; // Monday = 0
  d.setDate(d.getDate() - dow);
  return toISODate(d);
}

export function startOfMonth(iso: string): string {
  return iso.slice(0, 8) + "01";
}

export function startOfQuarter(iso: string): string {
  const d = parseISODate(iso);
  const q = Math.floor(d.getMonth() / 3);
  return toISODate(new Date(d.getFullYear(), q * 3, 1));
}

export interface Period {
  start: string;
  end: string; // inclusive
}

export function periodFor(timeframe: Timeframe, iso: string = today()): Period {
  switch (timeframe) {
    case "daily":
      return { start: iso, end: iso };
    case "weekly": {
      const start = startOfWeek(iso);
      return { start, end: addDays(start, 6) };
    }
    case "monthly": {
      const start = startOfMonth(iso);
      return { start, end: addDays(addMonths(start, 1), -1) };
    }
    case "quarterly": {
      const start = startOfQuarter(iso);
      return { start, end: addDays(addMonths(start, 3), -1) };
    }
  }
}

/** Next occurrence date for a recurring task. */
export function nextOccurrence(iso: string, rule: Timeframe): string {
  switch (rule) {
    case "daily":
      return addDays(iso, 1);
    case "weekly":
      return addDays(iso, 7);
    case "monthly":
      return addMonths(iso, 1);
    case "quarterly":
      return addMonths(iso, 3);
  }
}

export function inPeriod(iso: string | null | undefined, p: Period): boolean {
  return !!iso && iso >= p.start && iso <= p.end;
}

/** Local date portion of a timestamp. */
export function dateOf(timestamp: string | null | undefined): string | null {
  return timestamp ? toISODate(new Date(timestamp)) : null;
}

export function dayOfYear(d: Date = new Date()): number {
  const start = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - start.getTime()) / 86_400_000);
}

const fmtShort = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const fmtLong = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "long", year: "numeric" });
const fmtWeekday = new Intl.DateTimeFormat(undefined, { weekday: "long", day: "numeric", month: "long" });

export function formatShort(iso: string): string {
  return fmtShort.format(parseISODate(iso));
}
export function formatLong(iso: string): string {
  return fmtLong.format(parseISODate(iso));
}
export function formatWeekday(iso: string): string {
  return fmtWeekday.format(parseISODate(iso));
}

/** Human label relative to today: "Today", "Tomorrow", "3 days overdue", "Fri 14 Mar". */
export function relativeDue(iso: string, ref: string = today()): string {
  const diff = Math.round((parseISODate(iso).getTime() - parseISODate(ref).getTime()) / 86_400_000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  if (diff === -1) return "Yesterday";
  if (diff < 0) return `${-diff} days overdue`;
  if (diff < 7) return `In ${diff} days`;
  return formatShort(iso);
}

/** Move a reference date one period backwards (-1) or forwards (+1). */
export function shiftPeriod(timeframe: Timeframe, iso: string, dir: number): string {
  switch (timeframe) {
    case "daily": return addDays(iso, dir);
    case "weekly": return addDays(startOfWeek(iso), 7 * dir);
    case "monthly": return addMonths(startOfMonth(iso), dir);
    case "quarterly": return addMonths(startOfQuarter(iso), 3 * dir);
  }
}

const fmtMonth = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });

/** Human label for a period, e.g. "Week of 7 Dec", "December 2026", "Q4 2026". */
export function periodLabel(timeframe: Timeframe, iso: string): string {
  const p = periodFor(timeframe, iso);
  switch (timeframe) {
    case "daily": return formatWeekday(iso);
    case "weekly": return `${formatShort(p.start)} – ${formatShort(p.end)}`;
    case "monthly": return fmtMonth.format(parseISODate(p.start));
    case "quarterly": {
      const d = parseISODate(p.start);
      return `Q${Math.floor(d.getMonth() / 3) + 1} ${d.getFullYear()}`;
    }
  }
}

/** Is the period containing `iso` the current one, in the past, or in the future? */
export function periodTense(timeframe: Timeframe, iso: string, ref: string = today()): "past" | "current" | "future" {
  const p = periodFor(timeframe, iso);
  if (p.end < ref) return "past";
  if (p.start > ref) return "future";
  return "current";
}
