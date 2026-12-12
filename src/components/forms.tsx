"use client";

// Create/edit forms for tasks, wins, projects and ideas, opened from anywhere via useForms().
import { createContext, useCallback, useContext, useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Archive, Paperclip, Trash2 } from "lucide-react";
import { useStore } from "@/lib/store";
import { getSupabase } from "@/lib/supabase";
import { periodFor, periodLabel, today } from "@/lib/dates";
import { GOAL_TIMEFRAMES, METRIC_CATEGORIES, PRIORITIES, PROJECT_STATUSES, TIMEFRAMES, WIN_CATEGORIES, type Goal, type Idea, type Metric, type MetricEntry, type Project, type Task, type Win } from "@/lib/types";
import { Button, Field, Input, Modal, Select, Textarea } from "./ui";

type FormState =
  | { kind: "task"; existing?: Task; defaults?: Partial<Task> }
  | { kind: "win"; existing?: Win; defaults?: Partial<Win> }
  | { kind: "project"; existing?: Project; defaults?: Partial<Project> }
  | { kind: "idea"; existing?: Idea; defaults?: Partial<Idea> }
  | { kind: "goal"; existing?: Goal; defaults?: Partial<Goal> }
  | { kind: "metric"; existing?: Metric; defaults?: Partial<Metric> }
  | { kind: "entry"; existing?: MetricEntry; defaults?: Partial<MetricEntry> & { venture_id?: string } }
  | null;

interface FormsApi {
  openTask: (opts?: { existing?: Task; defaults?: Partial<Task> }) => void;
  openWin: (opts?: { existing?: Win; defaults?: Partial<Win> }) => void;
  openProject: (opts?: { existing?: Project; defaults?: Partial<Project> }) => void;
  openIdea: (opts?: { existing?: Idea; defaults?: Partial<Idea> }) => void;
  openGoal: (opts?: { existing?: Goal; defaults?: Partial<Goal> }) => void;
  openMetric: (opts?: { existing?: Metric; defaults?: Partial<Metric> }) => void;
  openEntry: (opts?: { existing?: MetricEntry; defaults?: Partial<MetricEntry> & { venture_id?: string } }) => void;
}

const FormsContext = createContext<FormsApi | null>(null);
export const useForms = () => {
  const c = useContext(FormsContext);
  if (!c) throw new Error("useForms must be used inside <FormsProvider>");
  return c;
};

export function FormsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<FormState>(null);
  const close = useCallback(() => setState(null), []);
  const api = useMemo<FormsApi>(() => ({
    openTask: (o) => setState({ kind: "task", ...o }),
    openWin: (o) => setState({ kind: "win", ...o }),
    openProject: (o) => setState({ kind: "project", ...o }),
    openIdea: (o) => setState({ kind: "idea", ...o }),
    openGoal: (o) => setState({ kind: "goal", ...o }),
    openMetric: (o) => setState({ kind: "metric", ...o }),
    openEntry: (o) => setState({ kind: "entry", ...o }),
  }), []);
  return (
    <FormsContext.Provider value={api}>
      {children}
      {state?.kind === "task" && <TaskForm existing={state.existing} defaults={state.defaults} onClose={close} />}
      {state?.kind === "win" && <WinForm existing={state.existing} defaults={state.defaults} onClose={close} />}
      {state?.kind === "project" && <ProjectForm existing={state.existing} defaults={state.defaults} onClose={close} />}
      {state?.kind === "idea" && <IdeaForm existing={state.existing} defaults={state.defaults} onClose={close} />}
      {state?.kind === "goal" && <GoalForm existing={state.existing} defaults={state.defaults} onClose={close} />}
      {state?.kind === "metric" && <MetricForm existing={state.existing} defaults={state.defaults} onClose={close} />}
      {state?.kind === "entry" && <EntryForm existing={state.existing} defaults={state.defaults} onClose={close} />}
    </FormsContext.Provider>
  );
}

const label = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).replace("_", " ");

function useVentureOptions() {
  const { data } = useStore();
  return data.ventures.filter((v) => !v.archived_at).sort((a, b) => a.sort_order - b.sort_order);
}

function FormActions({ saving, onClose, extra, submitLabel }: { saving: boolean; onClose: () => void; extra?: ReactNode; submitLabel: string }) {
  return (
    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-sand pt-4">
      <div className="flex gap-2">{extra}</div>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : submitLabel}</Button>
      </div>
    </div>
  );
}

// ======================= TASK =======================
function TaskForm({ existing, defaults, onClose }: { existing?: Task; defaults?: Partial<Task>; onClose: () => void }) {
  const { data, insert, update, remove, notify } = useStore();
  const ventures = useVentureOptions();
  const init = { ...defaults, ...existing };
  const [f, setF] = useState({
    title: init.title ?? "",
    venture_id: init.venture_id ?? ventures[0]?.id ?? "",
    pillar_id: init.pillar_id ?? "",
    project_id: init.project_id ?? "",
    goal_id: init.goal_id ?? "",
    description: init.description ?? "",
    priority: init.priority ?? "medium",
    status: init.status ?? "todo",
    due_date: init.due_date ?? today(),
    timeframe: init.timeframe ?? "daily",
    is_recurring: init.is_recurring ?? false,
    recurrence: init.recurrence ?? "weekly",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const pillars = data.pillars.filter((p) => p.venture_id === f.venture_id && (!p.archived_at || p.id === f.pillar_id)).sort((a, b) => a.sort_order - b.sort_order);
  const projects = data.projects.filter((p) => p.venture_id === f.venture_id && (!p.archived_at || p.id === f.project_id));
  // Goals for this venture (or cross-venture goals) that haven't ended yet.
  const goalOptions = data.goals
    .filter((g) => g.id === f.goal_id || (!g.archived_at && g.status === "active" && (!g.venture_id || g.venture_id === f.venture_id) && g.period_end >= today()))
    .sort((a, b) => a.period_start.localeCompare(b.period_start));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim() || !f.venture_id) return;
    setSaving(true);
    const row: Partial<Task> = {
      title: f.title.trim(), venture_id: f.venture_id, pillar_id: f.pillar_id || null, project_id: f.project_id || null,
      goal_id: f.goal_id || null,
      description: f.description.trim() || null, priority: f.priority as Task["priority"], status: f.status as Task["status"],
      due_date: f.due_date || null, timeframe: f.timeframe as Task["timeframe"], is_recurring: f.is_recurring,
      recurrence: f.is_recurring ? (f.recurrence as Task["recurrence"]) : null,
    };
    if (existing) {
      if (row.status === "done" && existing.status !== "done") row.completed_at = new Date().toISOString();
      if (row.status !== "done") row.completed_at = null;
      if (await update("tasks", existing.id, row)) { notify("success", "Task updated"); onClose(); }
    } else {
      row.completed_at = row.status === "done" ? new Date().toISOString() : null;
      if (await insert("tasks", { ...row, recurrence_root_id: null, carried_over_count: 0 })) { notify("success", "Task added"); onClose(); }
    }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit task" : "New task"} wide>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Task name">{(id) => <Input id={id} required autoFocus value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="What needs doing?" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venture">{(id) => (
            <Select id={id} value={f.venture_id} onChange={(e) => setF((p) => ({ ...p, venture_id: e.target.value, pillar_id: "", project_id: "", goal_id: "" }))}>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Growth pillar">{(id) => (
            <Select id={id} value={f.pillar_id} onChange={(e) => set("pillar_id", e.target.value)}>
              <option value="">— None —</option>
              {pillars.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Contributes to goal" hint="Completing this task moves the goal's progress.">{(id) => (
            <Select id={id} value={f.goal_id} onChange={(e) => set("goal_id", e.target.value)}>
              <option value="">— None —</option>
              {goalOptions.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.timeframe}, {periodLabel(g.timeframe, g.period_start)})</option>)}
            </Select>
          )}</Field>
          <Field label="Related project">{(id) => (
            <Select id={id} value={f.project_id} onChange={(e) => set("project_id", e.target.value)}>
              <option value="">— None —</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Due date">{(id) => <Input id={id} type="date" value={f.due_date} onChange={(e) => set("due_date", e.target.value)} />}</Field>
          <Field label="Priority">{(id) => (
            <Select id={id} value={f.priority} onChange={(e) => set("priority", e.target.value)}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
            </Select>
          )}</Field>
          <Field label="Timeframe" hint="Which planning level this belongs to.">{(id) => (
            <Select id={id} value={f.timeframe} onChange={(e) => set("timeframe", e.target.value)}>
              {TIMEFRAMES.map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </Select>
          )}</Field>
          <Field label="Status">{(id) => (
            <Select id={id} value={f.status} onChange={(e) => set("status", e.target.value)}>
              <option value="todo">To do</option>
              <option value="in_progress">In progress</option>
              <option value="done">Done</option>
            </Select>
          )}</Field>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center gap-2 pt-7 text-sm font-medium text-ink-soft">
              <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={f.is_recurring} onChange={(e) => set("is_recurring", e.target.checked)} />
              Recurring task
            </label>
            {f.is_recurring && (
              <Select aria-label="Repeats" value={f.recurrence} onChange={(e) => set("recurrence", e.target.value)}>
                {TIMEFRAMES.map((t) => <option key={t} value={t}>Repeats {t}</option>)}
              </Select>
            )}
          </div>
        </div>
        {f.is_recurring && !f.due_date && <p className="text-xs text-blush-700">Recurring tasks need a due date to schedule the next one.</p>}
        <Field label="Description">{(id) => <Textarea id={id} value={f.description} onChange={(e) => set("description", e.target.value)} />}</Field>
        <FormActions
          saving={saving} onClose={onClose} submitLabel={existing ? "Save task" : "Add task"}
          extra={existing && (
            <>
              <Button variant="secondary" size="sm" onClick={async () => { if (await update("tasks", existing.id, { archived_at: new Date().toISOString() })) { notify("success", "Task archived"); onClose(); } }}>
                <Archive size={15} /> Archive
              </Button>
              <Button variant="danger" size="sm" onClick={async () => {
                if (!confirm(`Permanently delete “${existing.title}”? This cannot be undone. (Archive keeps it in your history instead.)`)) return;
                if (await remove("tasks", existing.id)) { notify("success", "Task deleted"); onClose(); }
              }}>
                <Trash2 size={15} /> Delete
              </Button>
            </>
          )}
        />
      </form>
    </Modal>
  );
}

// ======================= WIN =======================
function WinForm({ existing, defaults, onClose }: { existing?: Win; defaults?: Partial<Win>; onClose: () => void }) {
  const { data, insert, update, remove, notify, mode, session } = useStore();
  const ventures = useVentureOptions();
  const init = { ...defaults, ...existing };
  const [f, setF] = useState({
    title: init.title ?? "",
    venture_id: init.venture_id ?? ventures[0]?.id ?? "",
    category: init.category ?? "Milestone",
    achieved_on: init.achieved_on ?? today(),
    description: init.description ?? "",
    project_id: init.project_id ?? "",
    financial_value: init.financial_value != null ? String(init.financial_value) : "",
  });
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const projects = data.projects.filter((p) => p.venture_id === f.venture_id && (!p.archived_at || p.id === f.project_id));

  async function uploadAttachment(winId: string): Promise<string | null> {
    if (!file || !session) return null;
    const safe = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${session.user.id}/${winId}/${Date.now()}-${safe}`;
    const { error } = await getSupabase()!.storage.from("win-attachments").upload(path, file, { upsert: false });
    if (error) { notify("error", `Attachment not uploaded: ${error.message}`); return null; }
    return path;
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return;
    if (file && file.size > 10 * 1024 * 1024) { notify("error", "Attachments must be under 10 MB"); return; }
    setSaving(true);
    const row: Partial<Win> = {
      title: f.title.trim(), venture_id: f.venture_id || null, category: f.category, achieved_on: f.achieved_on,
      description: f.description.trim() || null, project_id: f.project_id || null,
      financial_value: f.financial_value === "" ? null : Number(f.financial_value),
    };
    if (existing) {
      const path = await uploadAttachment(existing.id);
      if (path) row.attachment_path = path;
      if (await update("wins", existing.id, row)) { notify("success", "Win updated"); onClose(); }
    } else {
      const saved = await insert("wins", { ...row, attachment_path: null, suggestion_key: null });
      if (saved) {
        const path = await uploadAttachment(saved.id);
        if (path) await update("wins", saved.id, { attachment_path: path });
        notify("success", "Win recorded 🎉");
        onClose();
      }
    }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit win" : "Record a win"} wide>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Achievement">{(id) => <Input id={id} required autoFocus value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. First paying AI automation client" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venture">{(id) => (
            <Select id={id} value={f.venture_id} onChange={(e) => setF((p) => ({ ...p, venture_id: e.target.value, project_id: "" }))}>
              <option value="">— All ventures / personal —</option>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Category">{(id) => (
            <Select id={id} value={f.category} onChange={(e) => set("category", e.target.value)}>
              {[...new Set([...WIN_CATEGORIES, f.category])].map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          )}</Field>
          <Field label="Date achieved">{(id) => <Input id={id} type="date" required value={f.achieved_on} onChange={(e) => set("achieved_on", e.target.value)} />}</Field>
          <Field label="Relevant project">{(id) => (
            <Select id={id} value={f.project_id} onChange={(e) => set("project_id", e.target.value)}>
              <option value="">— None —</option>
              {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Financial value (optional)">{(id) => <Input id={id} type="number" step="0.01" min="0" value={f.financial_value} onChange={(e) => set("financial_value", e.target.value)} placeholder="0.00" />}</Field>
          <Field label="Image or attachment (optional)" hint={mode === "preview" ? "Attachments are disabled in Preview mode." : existing?.attachment_path ? "Uploading a new file replaces the current one." : "Up to 10 MB."}>
            {(id) => (
              <label htmlFor={id} className={`flex h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-sand-dark px-3 text-sm text-muted hover:bg-sand/40 ${mode === "preview" ? "pointer-events-none opacity-50" : ""}`}>
                <Paperclip size={15} /> <span className="truncate">{file ? file.name : "Choose file"}</span>
                <input id={id} type="file" className="sr-only" disabled={mode === "preview"} accept="image/*,application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
              </label>
            )}
          </Field>
        </div>
        <Field label="Description">{(id) => <Textarea id={id} value={f.description} onChange={(e) => set("description", e.target.value)} placeholder="What happened, and why it matters." />}</Field>
        <FormActions saving={saving} onClose={onClose} submitLabel={existing ? "Save win" : "Record win"}
          extra={existing && (
            <Button variant="danger" size="sm" onClick={async () => {
              if (!confirm(`Permanently delete the win “${existing.title}”? This cannot be undone.`)) return;
              if (await remove("wins", existing.id)) {
                if (existing.attachment_path) await getSupabase()?.storage.from("win-attachments").remove([existing.attachment_path]);
                notify("success", "Win deleted"); onClose();
              }
            }}><Trash2 size={15} /> Delete</Button>
          )}
        />
      </form>
    </Modal>
  );
}

// ======================= PROJECT =======================
function ProjectForm({ existing, defaults, onClose }: { existing?: Project; defaults?: Partial<Project>; onClose: () => void }) {
  const { data, insert, update, notify } = useStore();
  const ventures = useVentureOptions();
  const init = { ...defaults, ...existing };
  const [f, setF] = useState({
    name: init.name ?? "",
    venture_id: init.venture_id ?? ventures[0]?.id ?? "",
    pillar_id: init.pillar_id ?? "",
    description: init.description ?? "",
    status: init.status ?? "active",
    priority: init.priority ?? "medium",
    start_date: init.start_date ?? today(),
    target_date: init.target_date ?? "",
    notes: init.notes ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const pillars = data.pillars.filter((p) => p.venture_id === f.venture_id && (!p.archived_at || p.id === f.pillar_id));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return;
    setSaving(true);
    const row: Partial<Project> = {
      name: f.name.trim(), venture_id: f.venture_id, pillar_id: f.pillar_id || null, description: f.description.trim() || null,
      status: f.status as Project["status"], priority: f.priority as Project["priority"], start_date: f.start_date || null,
      target_date: f.target_date || null, notes: f.notes.trim() || null,
    };
    if (row.status === "completed" && existing?.status !== "completed") row.completed_at = new Date().toISOString();
    if (row.status !== "completed") row.completed_at = null;
    const ok = existing ? await update("projects", existing.id, row) : await insert("projects", { ...row, progress_override: null, progress_override_reason: null });
    if (ok) { notify("success", existing ? "Project updated" : "Project created"); onClose(); }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit project" : "New project"} wide>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Project name">{(id) => <Input id={id} required autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venture">{(id) => (
            <Select id={id} value={f.venture_id} onChange={(e) => setF((p) => ({ ...p, venture_id: e.target.value, pillar_id: "" }))}>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Growth pillar">{(id) => (
            <Select id={id} value={f.pillar_id} onChange={(e) => set("pillar_id", e.target.value)}>
              <option value="">— None —</option>
              {pillars.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Status">{(id) => (
            <Select id={id} value={f.status} onChange={(e) => set("status", e.target.value)}>
              {PROJECT_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </Select>
          )}</Field>
          <Field label="Priority">{(id) => (
            <Select id={id} value={f.priority} onChange={(e) => set("priority", e.target.value)}>
              {PRIORITIES.map((p) => <option key={p} value={p}>{label(p)}</option>)}
            </Select>
          )}</Field>
          <Field label="Start date">{(id) => <Input id={id} type="date" value={f.start_date} onChange={(e) => set("start_date", e.target.value)} />}</Field>
          <Field label="Target completion">{(id) => <Input id={id} type="date" value={f.target_date} onChange={(e) => set("target_date", e.target.value)} />}</Field>
        </div>
        <Field label="Description">{(id) => <Textarea id={id} value={f.description} onChange={(e) => set("description", e.target.value)} />}</Field>
        <Field label="Notes">{(id) => <Textarea id={id} value={f.notes} onChange={(e) => set("notes", e.target.value)} />}</Field>
        <FormActions saving={saving} onClose={onClose} submitLabel={existing ? "Save project" : "Create project"}
          extra={existing && (
            <Button variant="secondary" size="sm" onClick={async () => { if (await update("projects", existing.id, { archived_at: new Date().toISOString() })) { notify("success", "Project archived"); onClose(); } }}>
              <Archive size={15} /> Archive
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}

// ======================= IDEA =======================
function IdeaForm({ existing, defaults, onClose }: { existing?: Idea; defaults?: Partial<Idea>; onClose: () => void }) {
  const { insert, update, notify } = useStore();
  const ventures = useVentureOptions();
  const init = { ...defaults, ...existing };
  const [f, setF] = useState({ title: init.title ?? "", venture_id: init.venture_id ?? "", notes: init.notes ?? "", status: init.status ?? "new" });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return;
    setSaving(true);
    const row: Partial<Idea> = { title: f.title.trim(), venture_id: f.venture_id || null, notes: f.notes.trim() || null, status: f.status as Idea["status"] };
    const ok = existing ? await update("ideas", existing.id, row) : await insert("ideas", row);
    if (ok) { notify("success", existing ? "Idea updated" : "Idea captured"); onClose(); }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit idea" : "Capture an idea"}>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Idea">{(id) => <Input id={id} required autoFocus value={f.title} onChange={(e) => set("title", e.target.value)} />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venture">{(id) => (
            <Select id={id} value={f.venture_id} onChange={(e) => set("venture_id", e.target.value)}>
              <option value="">— Unassigned —</option>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Status">{(id) => (
            <Select id={id} value={f.status} onChange={(e) => set("status", e.target.value)}>
              {["new", "exploring", "adopted", "parked"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </Select>
          )}</Field>
        </div>
        <Field label="Notes">{(id) => <Textarea id={id} value={f.notes} onChange={(e) => set("notes", e.target.value)} />}</Field>
        <FormActions saving={saving} onClose={onClose} submitLabel={existing ? "Save idea" : "Save idea"}
          extra={existing && (
            <Button variant="secondary" size="sm" onClick={async () => { if (await update("ideas", existing.id, { archived_at: new Date().toISOString() })) { notify("success", "Idea archived"); onClose(); } }}>
              <Archive size={15} /> Archive
            </Button>
          )}
        />
      </form>
    </Modal>
  );
}

// ======================= GOAL =======================
const LEVEL_ORDER = { weekly: 0, monthly: 1, quarterly: 2 } as const;

function GoalForm({ existing, defaults, onClose }: { existing?: Goal; defaults?: Partial<Goal>; onClose: () => void }) {
  const { data, insert, update, remove, notify } = useStore();
  const ventures = useVentureOptions();
  const init = { ...defaults, ...existing };
  const [f, setF] = useState({
    title: init.title ?? "",
    venture_id: init.venture_id ?? "",
    pillar_id: init.pillar_id ?? "",
    timeframe: init.timeframe ?? "weekly",
    ref_date: init.period_start ?? today(),
    parent_goal_id: init.parent_goal_id ?? "",
    target_value: init.target_value != null ? String(init.target_value) : "",
    target_unit: init.target_unit ?? "",
    current_value: init.current_value != null ? String(init.current_value) : "",
    status: init.status ?? "active",
    description: init.description ?? "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF((p) => ({ ...p, [k]: v }));
  const period = periodFor(f.timeframe as Goal["timeframe"], f.ref_date || today());
  const pillars = data.pillars.filter((p) => p.venture_id === f.venture_id && (!p.archived_at || p.id === f.pillar_id));
  // A goal can roll up into a bigger goal (weekly → monthly/quarterly, monthly → quarterly) whose period contains it.
  const parents = data.goals.filter((g) =>
    g.id !== existing?.id && (g.id === f.parent_goal_id || (
      !g.archived_at && LEVEL_ORDER[g.timeframe] > LEVEL_ORDER[f.timeframe as Goal["timeframe"]] &&
      g.period_start <= period.start && g.period_end >= period.end &&
      (!f.venture_id || !g.venture_id || g.venture_id === f.venture_id))));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.title.trim()) return;
    setSaving(true);
    const num = (s: string) => (s.trim() === "" ? null : Number(s));
    const row: Partial<Goal> = {
      title: f.title.trim(), venture_id: f.venture_id || null, pillar_id: f.pillar_id || null,
      timeframe: f.timeframe as Goal["timeframe"], period_start: period.start, period_end: period.end,
      parent_goal_id: f.parent_goal_id || null, target_value: num(f.target_value), target_unit: f.target_unit.trim() || null,
      current_value: num(f.current_value), status: f.status as Goal["status"], description: f.description.trim() || null,
    };
    const ok = existing ? await update("goals", existing.id, row) : await insert("goals", row);
    if (ok) { notify("success", existing ? "Goal updated" : "Goal set"); onClose(); }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit goal" : "New goal"} wide>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Goal">{(id) => <Input id={id} required autoFocus value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Book 3 discovery calls" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Planning level">{(id) => (
            <Select id={id} value={f.timeframe} onChange={(e) => setF((p) => ({ ...p, timeframe: e.target.value as Goal["timeframe"], parent_goal_id: "" }))}>
              {GOAL_TIMEFRAMES.map((t) => <option key={t} value={t}>{label(t)}</option>)}
            </Select>
          )}</Field>
          <Field label="Period" hint={`Applies to: ${periodLabel(f.timeframe as Goal["timeframe"], period.start)}`}>{(id) => (
            <Input id={id} type="date" required value={f.ref_date} onChange={(e) => set("ref_date", e.target.value)} />
          )}</Field>
          <Field label="Venture">{(id) => (
            <Select id={id} value={f.venture_id} onChange={(e) => setF((p) => ({ ...p, venture_id: e.target.value, pillar_id: "" }))}>
              <option value="">— All ventures —</option>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Growth pillar">{(id) => (
            <Select id={id} value={f.pillar_id} onChange={(e) => set("pillar_id", e.target.value)} disabled={!f.venture_id}>
              <option value="">— None —</option>
              {pillars.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Rolls up into" hint="Link to a bigger monthly or quarterly goal.">{(id) => (
            <Select id={id} value={f.parent_goal_id} onChange={(e) => set("parent_goal_id", e.target.value)} disabled={f.timeframe === "quarterly"}>
              <option value="">— None —</option>
              {parents.map((g) => <option key={g.id} value={g.id}>{g.title} ({g.timeframe})</option>)}
            </Select>
          )}</Field>
          <Field label="Status">{(id) => (
            <Select id={id} value={f.status} onChange={(e) => set("status", e.target.value)}>
              {["active", "achieved", "missed", "dropped"].map((s) => <option key={s} value={s}>{label(s)}</option>)}
            </Select>
          )}</Field>
        </div>
        <fieldset className="grid gap-3 rounded-2xl bg-cream p-4">
          <legend className="px-1 text-sm font-medium text-ink-soft">Measurable target (optional)</legend>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Target">{(id) => <Input id={id} type="number" step="any" min="0" value={f.target_value} onChange={(e) => set("target_value", e.target.value)} placeholder="10" />}</Field>
            <Field label="Unit">{(id) => <Input id={id} value={f.target_unit} onChange={(e) => set("target_unit", e.target.value)} placeholder="calls" />}</Field>
            <Field label="Reached so far">{(id) => <Input id={id} type="number" step="any" min="0" value={f.current_value} onChange={(e) => set("current_value", e.target.value)} placeholder="0" />}</Field>
          </div>
          <p className="text-xs text-muted">Shown separately from task progress, so effort and results stay distinct.</p>
        </fieldset>
        <Field label="Description">{(id) => <Textarea id={id} value={f.description} onChange={(e) => set("description", e.target.value)} />}</Field>
        <FormActions saving={saving} onClose={onClose} submitLabel={existing ? "Save goal" : "Set goal"}
          extra={existing && (
            <>
              <Button variant="secondary" size="sm" onClick={async () => { if (await update("goals", existing.id, { archived_at: new Date().toISOString() })) { notify("success", "Goal archived"); onClose(); } }}>
                <Archive size={15} /> Archive
              </Button>
              <Button variant="danger" size="sm" onClick={async () => {
                if (!confirm(`Permanently delete the goal “${existing.title}”? Linked tasks are kept but unlinked. This cannot be undone.`)) return;
                if (await remove("goals", existing.id)) { notify("success", "Goal deleted"); onClose(); }
              }}><Trash2 size={15} /> Delete</Button>
            </>
          )}
        />
      </form>
    </Modal>
  );
}

// ======================= METRIC (definition) =======================
function MetricForm({ existing, defaults, onClose }: { existing?: Metric; defaults?: Partial<Metric>; onClose: () => void }) {
  const { data, insert, update, remove, notify } = useStore();
  const ventures = useVentureOptions();
  const init = { ...defaults, ...existing };
  const [f, setF] = useState({
    name: init.name ?? "",
    venture_id: init.venture_id ?? ventures[0]?.id ?? "",
    category: init.category ?? "other",
    kind: init.kind ?? "activity",
    aggregation: init.aggregation ?? "sum",
    money: init.unit === "currency",
    unit: init.unit && init.unit !== "currency" ? init.unit : "",
    target_value: init.target_value != null ? String(init.target_value) : "",
    target_period: init.target_period ?? "monthly",
  });
  const [saving, setSaving] = useState(false);
  const set = (k: keyof typeof f, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const entryCount = existing ? data.metric_entries.filter((e) => e.metric_id === existing.id).length : 0;

  function pickCategory(c: string) {
    const def = METRIC_CATEGORIES.find((x) => x.id === c)!;
    setF((p) => ({ ...p, category: def.id, kind: def.kind, aggregation: def.aggregation, money: def.id === "revenue" || def.id === "expense" ? true : p.money }));
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return;
    setSaving(true);
    const row: Partial<Metric> = {
      name: f.name.trim(), venture_id: f.venture_id, category: f.category as Metric["category"], kind: f.kind as Metric["kind"],
      aggregation: f.aggregation as Metric["aggregation"], unit: f.money ? "currency" : f.unit.trim() || null,
      target_value: f.target_value.trim() === "" ? null : Number(f.target_value),
      target_period: f.target_value.trim() === "" ? null : (f.target_period as Metric["target_period"]),
    };
    if (existing) {
      if (await update("metrics", existing.id, row)) { notify("success", "Metric updated"); onClose(); }
    } else {
      const order = data.metrics.filter((m) => m.venture_id === f.venture_id).length;
      if (await insert("metrics", { ...row, sort_order: order })) { notify("success", "Metric added"); onClose(); }
    }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit metric" : "New metric"} wide>
      <form onSubmit={submit} className="grid gap-4">
        <Field label="Metric name">{(id) => <Input id={id} required autoFocus value={f.name} onChange={(e) => set("name", e.target.value)} placeholder="e.g. Discovery calls" />}</Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venture">{(id) => (
            <Select id={id} value={f.venture_id} onChange={(e) => set("venture_id", e.target.value)} disabled={!!existing}>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Category">{(id) => (
            <Select id={id} value={f.category} onChange={(e) => pickCategory(e.target.value)}>
              {METRIC_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </Select>
          )}</Field>
          <Field label="Type" hint="Activity = effort you put in. Outcome = results the market gives back.">{(id) => (
            <Select id={id} value={f.kind} onChange={(e) => set("kind", e.target.value)}>
              <option value="activity">Activity (effort)</option>
              <option value="outcome">Outcome (traction)</option>
            </Select>
          )}</Field>
          <Field label="How values combine" hint={f.aggregation === "sum" ? "Each entry is added up per period (e.g. revenue this month)." : "Each entry is a running total; the latest one counts (e.g. subscribers)."}>{(id) => (
            <Select id={id} value={f.aggregation} onChange={(e) => set("aggregation", e.target.value)}>
              <option value="sum">Add up entries</option>
              <option value="latest">Use latest value</option>
            </Select>
          )}</Field>
          <div className="flex flex-col gap-1.5">
            <label className="flex items-center gap-2 text-sm font-medium text-ink-soft">
              <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={f.money} onChange={(e) => set("money", e.target.checked)} />
              This is money (shown in {data.settings.currency})
            </label>
            {!f.money && <Input aria-label="Unit" value={f.unit} onChange={(e) => set("unit", e.target.value)} placeholder="Unit, e.g. calls, hours, followers" />}
          </div>
        </div>
        <fieldset className="grid gap-3 rounded-2xl bg-cream p-4">
          <legend className="px-1 text-sm font-medium text-ink-soft">Target (optional)</legend>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Target value">{(id) => <Input id={id} type="number" step="any" value={f.target_value} onChange={(e) => set("target_value", e.target.value)} />}</Field>
            <Field label="Per">{(id) => (
              <Select id={id} value={f.target_period} onChange={(e) => set("target_period", e.target.value)}>
                <option value="weekly">Week</option><option value="monthly">Month</option><option value="quarterly">Quarter</option>
              </Select>
            )}</Field>
          </div>
        </fieldset>
        <FormActions saving={saving} onClose={onClose} submitLabel={existing ? "Save metric" : "Add metric"}
          extra={existing && (
            <>
              <Button variant="secondary" size="sm" onClick={async () => { if (await update("metrics", existing.id, { archived_at: new Date().toISOString() })) { notify("success", "Metric archived — its history is kept"); onClose(); } }}>
                <Archive size={15} /> Archive
              </Button>
              <Button variant="danger" size="sm" onClick={async () => {
                if (!confirm(`Permanently delete “${existing.name}” and all ${entryCount} recorded value${entryCount === 1 ? "" : "s"}? This cannot be undone. Archive keeps the history instead.`)) return;
                if (await remove("metrics", existing.id)) { notify("success", "Metric deleted"); onClose(); }
              }}><Trash2 size={15} /> Delete</Button>
            </>
          )}
        />
      </form>
    </Modal>
  );
}

// ======================= METRIC ENTRY (record a value) =======================
function EntryForm({ existing, defaults, onClose }: { existing?: MetricEntry; defaults?: Partial<MetricEntry> & { venture_id?: string }; onClose: () => void }) {
  const { data, insert, update, remove, notify } = useStore();
  const ventures = useVentureOptions();
  const startMetric = data.metrics.find((m) => m.id === (existing?.metric_id ?? defaults?.metric_id));
  const [ventureId, setVentureId] = useState(startMetric?.venture_id ?? defaults?.venture_id ?? ventures[0]?.id ?? "");
  const metrics = data.metrics.filter((m) => m.venture_id === ventureId && (!m.archived_at || m.id === startMetric?.id)).sort((a, b) => a.sort_order - b.sort_order);
  const [metricId, setMetricId] = useState(startMetric?.id ?? metrics[0]?.id ?? "");
  const [value, setValue] = useState(existing ? String(existing.value) : "");
  const [date, setDate] = useState(existing?.entry_date ?? defaults?.entry_date ?? today());
  const [note, setNote] = useState(existing?.note ?? "");
  const [saving, setSaving] = useState(false);
  const metric = data.metrics.find((m) => m.id === metricId);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!metricId || value.trim() === "") return;
    setSaving(true);
    const row: Partial<MetricEntry> = { metric_id: metricId, value: Number(value), entry_date: date, note: note.trim() || null };
    const ok = existing ? await update("metric_entries", existing.id, row) : await insert("metric_entries", row);
    if (ok) { notify("success", existing ? "Entry updated" : `${metric?.name ?? "Metric"} recorded`); onClose(); }
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={existing ? "Edit entry" : "Record a metric"}>
      <form onSubmit={submit} className="grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Venture">{(id) => (
            <Select id={id} value={ventureId} disabled={!!existing} onChange={(e) => {
              setVentureId(e.target.value);
              setMetricId(data.metrics.find((m) => m.venture_id === e.target.value && !m.archived_at)?.id ?? "");
            }}>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
          )}</Field>
          <Field label="Metric">{(id) => (
            <Select id={id} value={metricId} disabled={!!existing || !metrics.length} onChange={(e) => setMetricId(e.target.value)}>
              {!metrics.length && <option value="">No metrics yet</option>}
              {metrics.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </Select>
          )}</Field>
        </div>
        {!metrics.length ? (
          <p className="rounded-xl bg-cream p-3 text-sm text-muted">This venture has no metrics yet. Set them up on the venture page under “Metrics”.</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={metric?.unit === "currency" ? `Amount (${data.settings.currency})` : `Value${metric?.unit ? ` (${metric.unit})` : ""}`}
                hint={metric?.aggregation === "latest" ? "Enter the current total, not the change." : "Enter the amount for this date; entries add up."}>
                {(id) => <Input id={id} type="number" step="any" required autoFocus value={value} onChange={(e) => setValue(e.target.value)} />}
              </Field>
              <Field label="Date">{(id) => <Input id={id} type="date" required value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
            </div>
            <Field label="Note (optional)">{(id) => <Input id={id} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Invoice #12, client X" />}</Field>
          </>
        )}
        <FormActions saving={saving} onClose={onClose} submitLabel={existing ? "Save entry" : "Record"}
          extra={existing && (
            <Button variant="danger" size="sm" onClick={async () => {
              if (!confirm("Delete this recorded value? This cannot be undone.")) return;
              if (await remove("metric_entries", existing.id)) { notify("success", "Entry deleted"); onClose(); }
            }}><Trash2 size={15} /> Delete</Button>
          )}
        />
      </form>
    </Modal>
  );
}
