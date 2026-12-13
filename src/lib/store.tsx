"use client";

// Central data store.
// - Loads all of your records once after sign-in (a personal workspace is small).
// - Every change is applied to the screen immediately (so progress bars update instantly),
//   then saved to Supabase. If saving fails, the change is rolled back and you see an error.
// - In Preview mode, sample data is used and nothing is saved anywhere.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, supabaseConfigured } from "./supabase";
import { DEFAULT_VENTURES } from "./defaults";
import { nextOccurrence } from "./dates";
import type { DismissedSuggestion, Goal, Idea, LinkItem, Metric, MetricEntry, Milestone, Pillar, Project, QuarterlyReview, Quote, Task, UserSettings, Venture, WeeklyReview, Win } from "./types";
import type { WinSuggestion } from "./suggestions";

export interface Data {
  ventures: Venture[];
  pillars: Pillar[];
  tasks: Task[];
  projects: Project[];
  milestones: Milestone[];
  goals: Goal[];
  weekly_reviews: WeeklyReview[];
  metrics: Metric[];
  metric_entries: MetricEntry[];
  quarterly_reviews: QuarterlyReview[];
  settings: UserSettings;
  ideas: Idea[];
  wins: Win[];
  links: LinkItem[];
  quotes: Quote[];
  dismissed: string[];
}

export type RowKey = "ventures" | "pillars" | "tasks" | "projects" | "milestones" | "goals" | "weekly_reviews" | "metrics" | "metric_entries" | "quarterly_reviews" | "ideas" | "wins" | "links";
type Row<K extends RowKey> = Data[K][number];
/** Tables that have no archived_at column (rows are edited or deleted instead). */
const NO_ARCHIVE: RowKey[] = ["milestones", "wins", "links", "weekly_reviews", "metric_entries", "quarterly_reviews"];
export const DEFAULT_SETTINGS: UserSettings = { currency: "USD" };

const EMPTY: Data = {
  ventures: [], pillars: [], tasks: [], projects: [], milestones: [], goals: [], weekly_reviews: [], metrics: [], metric_entries: [], quarterly_reviews: [], settings: DEFAULT_SETTINGS, ideas: [], wins: [], links: [], quotes: [], dismissed: [],
};

export type Mode = "live" | "preview";
export type Status = "checking" | "signed_out" | "loading" | "ready" | "error";

interface Toast {
  id: number;
  kind: "success" | "error";
  message: string;
}

interface StoreValue {
  mode: Mode;
  status: Status;
  error: string | null;
  session: Session | null;
  /** What the screens show: records of archived ventures are left out. */
  data: Data;
  /** Everything, including archived ventures' records (for backups and managing ventures). */
  allData: Data;
  toasts: Toast[];
  notify: (kind: Toast["kind"], message: string) => void;
  dismissToast: (id: number) => void;
  enterPreview: () => void;
  exitPreview: () => void;
  signOut: () => Promise<void>;
  reload: () => Promise<void>;
  insert: <K extends RowKey>(key: K, row: Partial<Row<K>>) => Promise<Row<K> | null>;
  update: <K extends RowKey>(key: K, id: string, patch: Partial<Row<K>>) => Promise<boolean>;
  remove: <K extends RowKey>(key: K, id: string) => Promise<boolean>;
  toggleTask: (task: Task) => Promise<void>;
  carryOver: (taskIds: string[], newDate: string) => Promise<void>;
  acceptSuggestion: (s: WinSuggestion) => Promise<void>;
  saveSettings: (patch: Partial<UserSettings>) => Promise<boolean>;
  dismissSuggestion: (key: string) => Promise<void>;
}

const StoreContext = createContext<StoreValue | null>(null);
const PREVIEW_FLAG = "vhq-preview";

/** Fetch every row of a table, paging past Supabase's 1000-row response limit. */
async function fetchAll<T>(table: string): Promise<T[]> {
  const sb = getSupabase()!;
  const pageSize = 1000;
  const rows: T[] = [];
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await sb.from(table).select("*").order("created_at").range(from, from + pageSize - 1);
    if (error) throw new Error(`${table}: ${error.message}`);
    rows.push(...(data as T[]));
    if (!data || data.length < pageSize) break;
  }
  return rows;
}

/** Create the starting ventures, pillars and links — only for ventures that don't exist yet. */
async function seedWorkspace(userId: string) {
  const sb = getSupabase()!;
  const { data: inserted, error } = await sb
    .from("ventures")
    .upsert(
      DEFAULT_VENTURES.map((v, i) => ({
        user_id: userId, slug: v.slug, name: v.name, description: v.description, color: v.color, icon: v.icon, sort_order: i,
      })),
      { onConflict: "user_id,slug", ignoreDuplicates: true },
    )
    .select();
  if (error) throw new Error(`Setting up ventures: ${error.message}`);
  const created = (inserted ?? []) as Venture[];
  const pillarRows = created.flatMap((v) => {
    const def = DEFAULT_VENTURES.find((d) => d.slug === v.slug);
    return (def?.pillars ?? []).map((p, i) => ({ user_id: userId, venture_id: v.id, name: p.name, description: p.description ?? null, sort_order: i }));
  });
  const linkRows = created.flatMap((v) => {
    const def = DEFAULT_VENTURES.find((d) => d.slug === v.slug);
    return (def?.links ?? []).map((l, i) => ({ user_id: userId, venture_id: v.id, label: l.label, url: l.url, sort_order: i }));
  });
  if (pillarRows.length) {
    const { error: e } = await sb.from("pillars").insert(pillarRows);
    if (e) throw new Error(`Setting up pillars: ${e.message}`);
  }
  if (linkRows.length) {
    const { error: e } = await sb.from("links").insert(linkRows);
    if (e) throw new Error(`Setting up links: ${e.message}`);
  }
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Mode>("live");
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<Data>(EMPTY);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dataRef = useRef(data);
  dataRef.current = data;
  const modeRef = useRef(mode);
  modeRef.current = mode;

  const notify = useCallback((kind: Toast["kind"], message: string) => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, kind, message }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === "error" ? 7000 : 3500);
  }, []);
  const dismissToast = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const load = useCallback(async (s: Session) => {
    setStatus("loading");
    setError(null);
    try {
      let ventures = await fetchAll<Venture>("ventures");
      if (ventures.length === 0) {
        await seedWorkspace(s.user.id);
        ventures = await fetchAll<Venture>("ventures");
      }
      const [pillars, tasks, projects, milestones, goals, weekly_reviews, metrics, metric_entries, quarterly_reviews, settings, ideas, wins, links, quotes, dismissed] = await Promise.all([
        fetchAll<Pillar>("pillars"),
        fetchAll<Task>("tasks"),
        fetchAll<Project>("projects"),
        fetchAll<Milestone>("milestones"),
        fetchAll<Goal>("goals"),
        fetchAll<WeeklyReview>("weekly_reviews"),
        fetchAll<Metric>("metrics"),
        fetchAll<MetricEntry>("metric_entries"),
        fetchAll<QuarterlyReview>("quarterly_reviews"),
        // Settings are optional: if the Phase 3 migration hasn't run yet, fall back to defaults.
        getSupabase()!.from("user_settings").select("currency").maybeSingle().then(({ data, error }) =>
          error ? DEFAULT_SETTINGS : { ...DEFAULT_SETTINGS, ...(data ?? {}) } as UserSettings),
        fetchAll<Idea>("ideas"),
        fetchAll<Win>("wins"),
        fetchAll<LinkItem>("links"),
        fetchAll<Quote>("quotes"),
        getSupabase()!.from("dismissed_suggestions").select("*").then(({ data, error }) => {
          if (error) throw new Error(`dismissed_suggestions: ${error.message}`);
          return (data as DismissedSuggestion[]).map((d) => d.suggestion_key);
        }),
      ]);
      setData({ ventures, pillars, tasks, projects, milestones, goals, weekly_reviews, metrics, metric_entries, quarterly_reviews, settings, ideas, wins, links, quotes, dismissed });
      setStatus("ready");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("error");
    }
  }, []);

  const startPreview = useCallback(async () => {
    const { buildSampleData } = await import("./sample-data");
    setMode("preview");
    setData(buildSampleData());
    setStatus("ready");
  }, []);

  // Session bootstrap
  useEffect(() => {
    if (sessionStorage.getItem(PREVIEW_FLAG) === "1") {
      void startPreview();
      return;
    }
    const sb = getSupabase();
    if (!sb) {
      setStatus("signed_out");
      return;
    }
    let lastUser: string | null = null;
    sb.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s) {
        lastUser = s.user.id;
        void load(s);
      } else setStatus("signed_out");
    });
    const { data: sub } = sb.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) {
        lastUser = null;
        setData(EMPTY);
        setStatus("signed_out");
      } else if (s.user.id !== lastUser) {
        lastUser = s.user.id;
        void load(s);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, [load, startPreview]);

  const enterPreview = useCallback(() => {
    sessionStorage.setItem(PREVIEW_FLAG, "1");
    void startPreview();
  }, [startPreview]);

  const exitPreview = useCallback(() => {
    sessionStorage.removeItem(PREVIEW_FLAG);
    window.location.href = "/login";
  }, []);

  const signOut = useCallback(async () => {
    await getSupabase()?.auth.signOut();
  }, []);

  const reload = useCallback(async () => {
    if (session) await load(session);
  }, [session, load]);

  // ---------------- generic optimistic mutations ----------------
  const insert = useCallback(async <K extends RowKey>(key: K, row: Partial<Row<K>>): Promise<Row<K> | null> => {
    const full = { id: crypto.randomUUID(), created_at: new Date().toISOString(), archived_at: null, ...row } as Row<K>;
    if (NO_ARCHIVE.includes(key)) {
      delete (full as unknown as Record<string, unknown>).archived_at;
    }
    setData((d) => ({ ...d, [key]: [...d[key], full] }));
    if (modeRef.current === "preview") return full;
    const { data: saved, error: err } = await getSupabase()!.from(key).insert(full).select().single();
    if (err) {
      setData((d) => ({ ...d, [key]: (d[key] as Row<K>[]).filter((r) => r.id !== full.id) }));
      notify("error", `Couldn't save: ${err.message}`);
      return null;
    }
    setData((d) => ({ ...d, [key]: (d[key] as Row<K>[]).map((r) => (r.id === full.id ? saved : r)) }));
    return saved as Row<K>;
  }, [notify]);

  const update = useCallback(async <K extends RowKey>(key: K, id: string, patch: Partial<Row<K>>): Promise<boolean> => {
    const prev = (dataRef.current[key] as Row<K>[]).find((r) => r.id === id);
    if (!prev) return false;
    setData((d) => ({ ...d, [key]: (d[key] as Row<K>[]).map((r) => (r.id === id ? { ...r, ...patch } : r)) }));
    if (modeRef.current === "preview") return true;
    const { error: err } = await getSupabase()!.from(key).update(patch as Record<string, unknown>).eq("id", id);
    if (err) {
      setData((d) => ({ ...d, [key]: (d[key] as Row<K>[]).map((r) => (r.id === id ? prev : r)) }));
      notify("error", `Couldn't save: ${err.message}`);
      return false;
    }
    return true;
  }, [notify]);

  const remove = useCallback(async <K extends RowKey>(key: K, id: string): Promise<boolean> => {
    const prev = (dataRef.current[key] as Row<K>[]).find((r) => r.id === id);
    if (!prev) return false;
    setData((d) => ({ ...d, [key]: (d[key] as Row<K>[]).filter((r) => r.id !== id) }));
    if (modeRef.current === "preview") return true;
    const { error: err } = await getSupabase()!.from(key).delete().eq("id", id);
    if (err) {
      setData((d) => ({ ...d, [key]: [...(d[key] as Row<K>[]), prev] }));
      notify("error", `Couldn't delete: ${err.message}`);
      return false;
    }
    return true;
  }, [notify]);

  // ---------------- task helpers ----------------
  const toggleTask = useCallback(async (task: Task) => {
    if (task.status === "done") {
      await update("tasks", task.id, { status: "todo", completed_at: null });
      return;
    }
    const ok = await update("tasks", task.id, { status: "done", completed_at: new Date().toISOString() });
    if (!ok || !task.is_recurring || !task.recurrence || !task.due_date) return;
    // Recurring: create the next occurrence once (never duplicated).
    const rootId = task.recurrence_root_id ?? task.id;
    const nextDue = nextOccurrence(task.due_date, task.recurrence);
    const exists = dataRef.current.tasks.some(
      (t) => (t.recurrence_root_id === rootId || t.id === rootId) && t.due_date === nextDue,
    );
    if (exists) return;
    await insert("tasks", {
      venture_id: task.venture_id, pillar_id: task.pillar_id, project_id: task.project_id, goal_id: task.goal_id,
      title: task.title, description: task.description, priority: task.priority, status: "todo",
      due_date: nextDue, timeframe: task.timeframe, is_recurring: true, recurrence: task.recurrence,
      recurrence_root_id: rootId, carried_over_count: 0, completed_at: null,
    });
  }, [update, insert]);

  const carryOver = useCallback(async (taskIds: string[], newDate: string) => {
    let moved = 0;
    for (const id of taskIds) {
      const t = dataRef.current.tasks.find((x) => x.id === id);
      if (!t) continue;
      if (await update("tasks", id, { due_date: newDate, carried_over_count: t.carried_over_count + 1 })) moved++;
    }
    if (moved) notify("success", `Carried ${moved} task${moved === 1 ? "" : "s"} forward`);
  }, [update, notify]);

  // ---------------- win suggestions ----------------
  const acceptSuggestion = useCallback(async (s: WinSuggestion) => {
    if (dataRef.current.wins.some((w) => w.suggestion_key === s.key)) return;
    const today = new Date();
    const iso = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const w = await insert("wins", {
      title: s.title, description: s.description, category: s.category, venture_id: s.venture_id,
      project_id: s.project_id, achieved_on: iso, financial_value: null, attachment_path: null, suggestion_key: s.key,
    });
    if (w) notify("success", "Win recorded 🎉");
  }, [insert, notify]);

  const dismissSuggestion = useCallback(async (key: string) => {
    setData((d) => ({ ...d, dismissed: [...d.dismissed, key] }));
    if (modeRef.current === "preview") return;
    const { error: err } = await getSupabase()!.from("dismissed_suggestions").upsert({ suggestion_key: key }, { ignoreDuplicates: true });
    if (err) {
      setData((d) => ({ ...d, dismissed: d.dismissed.filter((k) => k !== key) }));
      notify("error", `Couldn't dismiss: ${err.message}`);
    }
  }, [notify]);

  const saveSettings = useCallback(async (patch: Partial<UserSettings>) => {
    const prev = dataRef.current.settings;
    setData((d) => ({ ...d, settings: { ...d.settings, ...patch } }));
    if (modeRef.current === "preview") return true;
    const { error: err } = await getSupabase()!.from("user_settings").upsert({ ...prev, ...patch, updated_at: new Date().toISOString() });
    if (err) {
      setData((d) => ({ ...d, settings: prev }));
      notify("error", `Couldn't save settings: ${err.message}`);
      return false;
    }
    return true;
  }, [notify]);

  // Archiving a venture pauses it: its tasks, projects, goals and metrics leave the active screens
  // (they're kept, and come back when the venture is restored). Wins and reviews stay as history.
  const visible = useMemo<Data>(() => {
    const live = new Set(data.ventures.filter((v) => !v.archived_at).map((v) => v.id));
    if (live.size === data.ventures.length && data.tasks.every((t) => live.has(t.venture_id))) return data;
    const keep = <T extends { venture_id?: string | null }>(rows: T[]) => rows.filter((r) => !r.venture_id || live.has(r.venture_id));
    const projects = keep(data.projects);
    const projectIds = new Set(projects.map((p) => p.id));
    const metrics = keep(data.metrics);
    const metricIds = new Set(metrics.map((m) => m.id));
    return {
      ...data, projects, metrics,
      tasks: keep(data.tasks), goals: keep(data.goals), ideas: keep(data.ideas), links: keep(data.links), pillars: keep(data.pillars),
      milestones: data.milestones.filter((m) => projectIds.has(m.project_id)),
      metric_entries: data.metric_entries.filter((e) => metricIds.has(e.metric_id)),
    };
  }, [data]);

  const value = useMemo<StoreValue>(() => ({
    mode, status, error, session, data: visible, allData: data, toasts, notify, dismissToast, enterPreview, exitPreview, signOut, reload,
    insert, update, remove, toggleTask, carryOver, acceptSuggestion, dismissSuggestion, saveSettings,
  }), [mode, status, error, session, visible, data, toasts, notify, dismissToast, enterPreview, exitPreview, signOut, reload,
    insert, update, remove, toggleTask, carryOver, acceptSuggestion, dismissSuggestion, saveSettings]);

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside <StoreProvider>");
  return ctx;
}

export { supabaseConfigured };
