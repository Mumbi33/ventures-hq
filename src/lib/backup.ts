// Backups: full JSON export, spreadsheet-friendly CSV export, and a restore that only ADDS
// records that are missing. A restore never changes or deletes anything that already exists.
import { getSupabase } from "./supabase";
import type { Data } from "./store";
import { today } from "./dates";

export const BACKUP_APP = "2027 Ventures HQ";
const LAST_BACKUP_KEY = "vhq-last-backup";

/** Tables in the order they must be restored (parents before children). */
const RESTORE_ORDER = [
  "ventures", "pillars", "projects", "milestones", "goals", "tasks", "metrics", "metric_entries",
  "wins", "ideas", "links", "weekly_reviews", "quarterly_reviews", "dismissed_suggestions", "quotes",
] as const;
type TableName = (typeof RESTORE_ORDER)[number];
const DATA_KEY: Record<TableName, keyof Data> = {
  ventures: "ventures", pillars: "pillars", projects: "projects", milestones: "milestones", goals: "goals", tasks: "tasks",
  metrics: "metrics", metric_entries: "metric_entries", wins: "wins", ideas: "ideas", links: "links",
  weekly_reviews: "weekly_reviews", quarterly_reviews: "quarterly_reviews", dismissed_suggestions: "dismissed", quotes: "quotes",
};

type Row = Record<string, unknown>;
/** What makes a record "the same record" in each table. */
const identity = (table: TableName, r: Row) => (table === "dismissed_suggestions" ? r.suggestion_key : r.id);
const conflictCols = (table: TableName) => (table === "dismissed_suggestions" ? "user_id,suggestion_key" : "id");

function download(name: string, body: string, type: string) {
  const blob = new Blob([body], { type });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function lastBackup(): string | null {
  try { return localStorage.getItem(LAST_BACKUP_KEY); } catch { return null; }
}

export function exportJson(data: Data, isSample: boolean) {
  const { quotes, settings, ...rest } = data;
  const payload = {
    exported_at: new Date().toISOString(),
    app: BACKUP_APP,
    format: 2,
    sample_data: isSample,
    settings,
    ...rest,
    quotes: quotes.filter((q) => q.user_id), // only quotes you added
  };
  download(`ventures-hq-backup-${today()}.json`, JSON.stringify(payload, null, 2), "application/json");
  if (!isSample) try { localStorage.setItem(LAST_BACKUP_KEY, new Date().toISOString()); } catch { /* private mode */ }
}

// ---------------------------------------------------------------- CSV
function cell(v: unknown): string {
  if (v === null || v === undefined) return "";
  let s = typeof v === "object" ? JSON.stringify(v) : String(v);
  // Stop spreadsheet apps treating text as a formula.
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows: Row[], columns: string[]): string {
  return "﻿" + [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c])).join(","))].join("\r\n");
}

export const CSV_TABLES = [
  { id: "tasks", label: "Tasks" },
  { id: "metric_entries", label: "Metric values (revenue, customers…)" },
  { id: "projects", label: "Projects" },
  { id: "milestones", label: "Milestones" },
  { id: "goals", label: "Goals" },
  { id: "wins", label: "Wins" },
  { id: "ideas", label: "Ideas" },
  { id: "weekly_reviews", label: "Weekly reviews" },
  { id: "quarterly_reviews", label: "Quarterly reviews" },
] as const;
export type CsvTable = (typeof CSV_TABLES)[number]["id"];

/** Readable CSV: ids replaced by names where it helps, internal columns left out. */
export function exportCsv(data: Data, table: CsvTable) {
  const venture = (id: unknown) => data.ventures.find((v) => v.id === id)?.name ?? "";
  const pillar = (id: unknown) => data.pillars.find((p) => p.id === id)?.name ?? "";
  const project = (id: unknown) => data.projects.find((p) => p.id === id)?.name ?? "";
  const goal = (id: unknown) => data.goals.find((g) => g.id === id)?.title ?? "";
  const skip = new Set(["user_id", "id", "venture_id", "pillar_id", "project_id", "goal_id", "parent_goal_id", "metric_id", "recurrence_root_id", "suggestion_key", "attachment_path"]);

  let rows: Row[];
  if (table === "metric_entries") {
    rows = data.metric_entries.map((e) => {
      const m = data.metrics.find((x) => x.id === e.metric_id);
      return {
        date: e.entry_date, venture: venture(m?.venture_id), metric: m?.name ?? "", value: Number(e.value),
        unit: m?.unit === "currency" ? data.settings.currency : m?.unit ?? "", type: m?.kind ?? "", category: m?.category ?? "", note: e.note,
      };
    }).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  } else {
    const src = data[table] as unknown as Row[];
    rows = src.map((r) => {
      const out: Row = {};
      if ("venture_id" in r) out.venture = venture(r.venture_id);
      if ("pillar_id" in r) out.pillar = pillar(r.pillar_id);
      if ("project_id" in r) out.project = project(r.project_id);
      if ("goal_id" in r) out.goal = goal(r.goal_id);
      if ("parent_goal_id" in r) out.parent_goal = goal(r.parent_goal_id);
      for (const [k, v] of Object.entries(r)) if (!skip.has(k)) out[k] = v;
      return out;
    });
  }
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  download(`ventures-hq-${table.replace("_", "-")}-${today()}.csv`, toCsv(rows, columns.length ? columns : ["(no records)"]), "text/csv;charset=utf-8");
}

// ---------------------------------------------------------------- Restore
export interface RestorePlan {
  exportedAt: string;
  add: { table: TableName; rows: Row[] }[];
  existing: number;
  total: number;
}

/** Reads a backup file and works out which records are missing. Changes nothing. */
export function planRestore(json: unknown, data: Data): RestorePlan {
  const b = json as Row;
  if (!b || typeof b !== "object" || b.app !== BACKUP_APP) throw new Error("This isn't a Ventures HQ backup file.");
  if (b.sample_data) throw new Error("This file was exported from Preview mode (sample data), so it can't be restored.");

  // A venture already in your account with the same short name (slug) keeps its id;
  // records from the backup that point at the old id are re-pointed to it.
  // Same for pillars (same venture + same name) and links (same venture + same address).
  const idMap = new Map<string, string>();
  for (const v of (b.ventures as Row[] | undefined) ?? []) {
    const mine = data.ventures.find((x) => x.slug === v.slug);
    if (mine && mine.id !== v.id) idMap.set(String(v.id), mine.id);
  }
  const vid = (id: unknown) => (typeof id === "string" ? idMap.get(id) ?? id : id);
  for (const pl of (b.pillars as Row[] | undefined) ?? []) {
    const mine = data.pillars.find((x) => x.venture_id === vid(pl.venture_id) && x.name.trim().toLowerCase() === String(pl.name ?? "").trim().toLowerCase());
    if (mine && mine.id !== pl.id) idMap.set(String(pl.id), mine.id);
  }
  const sameLink = (l: Row) => data.links.some((x) => x.venture_id === vid(l.venture_id) && x.url === l.url);

  const add: RestorePlan["add"] = [];
  let total = 0;
  for (const table of RESTORE_ORDER) {
    const key = table === "dismissed_suggestions" ? "dismissed" : table;
    let rows = Array.isArray(b[key]) ? (b[key] as Row[]) : [];
    if (table === "quotes") rows = rows.filter((r) => r.user_id);
    const have = new Set((data[DATA_KEY[table]] as unknown as Row[]).map((r) => identity(table, r)));
    total += rows.length;
    const missing = rows
      .filter((r) => !idMap.has(String(r.id)))
      .filter((r) => !(table === "links" && sameLink(r)))
      .filter((r) => identity(table, r) != null && !have.has(identity(table, r)))
      .map((r) => {
        const { user_id: _u, ...rest } = r; // your account id is filled in by the database
        void _u;
        for (const k of ["venture_id", "pillar_id"]) if (typeof rest[k] === "string" && idMap.has(rest[k] as string)) rest[k] = idMap.get(rest[k] as string);
        return rest;
      });
    // Parents first within self-referencing tables.
    if (table === "goals") missing.sort((x, y) => Number(!!x.parent_goal_id) - Number(!!y.parent_goal_id));
    if (table === "tasks") missing.sort((x, y) => Number(!!x.recurrence_root_id) - Number(!!y.recurrence_root_id));
    if (missing.length) add.push({ table, rows: missing });
  }
  const existing = total - add.reduce((s, a) => s + a.rows.length, 0);
  return { exportedAt: String(b.exported_at ?? ""), add, existing, total };
}

/** Inserts the missing records. Rows that clash with something you already have are skipped, never overwritten. */
export async function runRestore(plan: RestorePlan, onProgress?: (msg: string) => void): Promise<{ added: number; skipped: number }> {
  const sb = getSupabase();
  if (!sb) throw new Error("Not connected to Supabase.");
  let added = 0, skipped = 0;
  for (const { table, rows } of plan.add) {
    onProgress?.(`Restoring ${table.replace("_", " ")}…`);
    for (let i = 0; i < rows.length; i += 200) {
      const batch = rows.slice(i, i + 200);
      const { error } = await sb.from(table).upsert(batch, { onConflict: conflictCols(table), ignoreDuplicates: true });
      if (!error) { added += batch.length; continue; }
      // A batch failed (e.g. one row clashes with an existing review): try rows one by one.
      for (const row of batch) {
        const { error: e } = await sb.from(table).upsert(row, { onConflict: conflictCols(table), ignoreDuplicates: true });
        if (e) skipped++; else added++;
      }
    }
  }
  return { added, skipped };
}
