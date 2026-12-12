"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Check, CheckCircle2, Flag, ListTodo, Pencil, Plus, RotateCcw, SlidersHorizontal, Trash2, Trophy, X } from "lucide-react";
import { useStore } from "@/lib/store";
import { useForms } from "@/components/forms";
import { TaskItem } from "@/components/TaskItem";
import { Badge, Button, Card, CardTitle, EmptyState, Field, Input, PRIORITY_TONE, ProgressBar, ProgressRing, Textarea, cn, themeOf } from "@/components/ui";
import { dateOf, formatLong, formatShort, relativeDue, today } from "@/lib/dates";
import { isActive, projectProgress, ratio } from "@/lib/progress";
import type { Milestone, Project } from "@/lib/types";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const { data, update, notify } = useStore();
  const { openProject, openTask, openWin } = useForms();
  const project = data.projects.find((p) => p.id === id);
  if (!project) return <EmptyState title="Project not found"><Link className="underline" href="/projects">Back to projects</Link></EmptyState>;

  const venture = data.ventures.find((v) => v.id === project.venture_id);
  const pillar = data.pillars.find((p) => p.id === project.pillar_id);
  const prog = projectProgress(project, data.tasks, data.milestones);
  const tasks = data.tasks.filter((t) => t.project_id === project.id && isActive(t));
  const open = tasks.filter((t) => t.status !== "done").sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const done = tasks.filter((t) => t.status === "done");
  const wins = data.wins.filter((w) => w.project_id === project.id);
  const color = venture?.color ?? "lavender";

  return (
    <div className="grid gap-6">
      <Link href="/projects" className="inline-flex w-fit items-center gap-1 text-sm text-muted hover:text-charcoal"><ArrowLeft size={15} /> Projects</Link>

      <Card className={cn("flex flex-col gap-5 border-none sm:flex-row sm:items-center", themeOf(color).soft)}>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted">
            {venture && <Link href={`/ventures/${venture.slug}`} className="hover:underline">{venture.name}</Link>}{pillar && ` · ${pillar.name}`}
          </div>
          <h1 className="text-3xl font-semibold sm:text-4xl">{project.name}</h1>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={project.status === "completed" ? "sage" : project.status === "on_hold" ? "honey" : "lavender"}>{project.status.replace("_", " ")}</Badge>
            {project.priority !== "medium" && <Badge tone={PRIORITY_TONE[project.priority]}>{project.priority}</Badge>}
            {project.start_date && <Badge>Started {formatShort(project.start_date)}</Badge>}
            {project.target_date && <Badge tone={project.status !== "completed" && project.target_date < today() ? "blush" : "neutral"}>Target {formatShort(project.target_date)}{relativeDue(project.target_date) !== formatShort(project.target_date) && ` · ${relativeDue(project.target_date)}`}</Badge>}
            {project.archived_at && <Badge tone="blush">archived</Badge>}
          </div>
        </div>
        <ProgressRing progress={prog} color={color} size={92} stroke={8} />
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openTask({ defaults: { project_id: project.id, venture_id: project.venture_id, pillar_id: project.pillar_id } })}><Plus size={16} /> Task</Button>
        <Button variant="secondary" onClick={() => openProject({ existing: project })}><Pencil size={15} /> Edit project</Button>
        {project.status !== "completed" ? (
          <Button variant="secondary" onClick={async () => { if (await update("projects", project.id, { status: "completed", completed_at: new Date().toISOString() })) notify("success", "Project completed 🎉"); }}>
            <CheckCircle2 size={15} /> Mark completed
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => openWin({ defaults: { venture_id: project.venture_id, project_id: project.id, title: `Delivered: ${project.name}`, category: "Project delivered" } })}><Trophy size={15} /> Record as a win</Button>
        )}
        {project.archived_at && <Button variant="secondary" onClick={() => void update("projects", project.id, { archived_at: null })}><RotateCcw size={15} /> Restore</Button>}
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="grid content-start gap-6 lg:col-span-3">
          <Milestones project={project} color={color} />
          <Card>
            <CardTitle icon={<ListTodo size={18} />}>Related tasks</CardTitle>
            {open.length ? <ul className="-mx-2">{open.map((t) => <TaskItem key={t.id} task={t} showVenture={false} />)}</ul> : <EmptyState title="No open tasks" />}
            {done.length > 0 && (
              <details className="mt-3 border-t border-sand pt-3">
                <summary className="cursor-pointer text-xs font-medium text-muted">Completed ({done.length})</summary>
                <ul className="-mx-2 mt-2">{done.map((t) => <TaskItem key={t.id} task={t} showVenture={false} />)}</ul>
              </details>
            )}
          </Card>
        </div>
        <div className="grid content-start gap-6 lg:col-span-2">
          <ProgressOverride project={project} />
          <Card>
            <CardTitle>About</CardTitle>
            {project.description ? <p className="whitespace-pre-wrap text-sm text-ink-soft">{project.description}</p> : <p className="text-sm text-muted">No description.</p>}
            {project.notes && (<><h3 className="mb-1 mt-4 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-muted">Notes</h3><p className="whitespace-pre-wrap text-sm text-ink-soft">{project.notes}</p></>)}
            {project.completed_at && <p className="mt-4 text-xs text-muted">Completed {formatLong(dateOf(project.completed_at)!)}</p>}
          </Card>
          {wins.length > 0 && (
            <Card>
              <CardTitle icon={<Trophy size={18} />}>Wins from this project</CardTitle>
              <ul className="grid grid-cols-1 gap-2">{wins.map((w) => <li key={w.id} className="rounded-xl bg-honey-50 px-3 py-2 text-sm font-medium">{w.title}</li>)}</ul>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

/** Measurable checkpoints. Each counts towards project progress. */
function Milestones({ project, color }: { project: Project; color: string }) {
  const { data, insert, update, remove } = useStore();
  const ms = data.milestones.filter((m) => m.project_id === project.id).sort((a, b) => a.sort_order - b.sort_order);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [draft, setDraft] = useState({ title: "", due: "" });

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const max = ms.reduce((m, x) => Math.max(m, x.sort_order), -1);
    if (await insert("milestones", { project_id: project.id, title: title.trim(), due_date: due || null, completed_at: null, sort_order: max + 1 })) { setTitle(""); setDue(""); }
  }
  async function move(m: Milestone, dir: -1 | 1) {
    const i = ms.findIndex((x) => x.id === m.id), j = i + dir;
    if (j < 0 || j >= ms.length) return;
    const r = [...ms];
    [r[i], r[j]] = [r[j], r[i]];
    await Promise.all(r.map((x, idx) => (x.sort_order !== idx ? update("milestones", x.id, { sort_order: idx }) : Promise.resolve(true))));
  }

  return (
    <Card>
      <CardTitle icon={<Flag size={18} />}>Milestones</CardTitle>
      <ProgressBar progress={ratio(ms.filter((m) => m.completed_at).length, ms.length)} color={color} size="sm" label="Milestones reached" />
      <ul className="mt-3 grid grid-cols-1 gap-1">
        {ms.map((m, i) => editing === m.id ? (
          <li key={m.id} className="flex flex-wrap gap-2 rounded-2xl bg-cream p-2">
            <Input aria-label="Milestone title" className="min-w-40 flex-1" value={draft.title} autoFocus onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
            <Input aria-label="Milestone due date" type="date" className="w-auto!" value={draft.due} onChange={(e) => setDraft((d) => ({ ...d, due: e.target.value }))} />
            <Button size="icon" variant="ghost" aria-label="Cancel" onClick={() => setEditing(null)}><X size={15} /></Button>
            <Button size="icon" aria-label="Save milestone" onClick={async () => { if (draft.title.trim() && await update("milestones", m.id, { title: draft.title.trim(), due_date: draft.due || null })) setEditing(null); }}><Check size={15} /></Button>
          </li>
        ) : (
          <li key={m.id} className="group flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-cream">
            <button type="button" role="checkbox" aria-checked={!!m.completed_at} aria-label={`Mark milestone ${m.title} ${m.completed_at ? "not reached" : "reached"}`}
              onClick={() => void update("milestones", m.id, { completed_at: m.completed_at ? null : new Date().toISOString() })}
              className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2", m.completed_at ? "border-honey-500 bg-honey-500 text-ivory" : "border-sand-dark hover:border-honey-500")}>
              {m.completed_at && <Check size={14} strokeWidth={3} className="animate-pop" />}
            </button>
            <div className="min-w-0 flex-1">
              <div className={cn("truncate text-sm font-medium", m.completed_at && "text-faint line-through")}>{m.title}</div>
              {m.due_date && <div className={cn("text-xs text-muted", !m.completed_at && m.due_date < today() && "text-blush-700")}>{m.completed_at ? `Reached ${formatShort(dateOf(m.completed_at)!)}` : relativeDue(m.due_date)}</div>}
            </div>
            <div className="flex opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
              <Button size="icon" variant="ghost" aria-label={`Move ${m.title} up`} disabled={i === 0} onClick={() => void move(m, -1)}><ArrowUp size={14} /></Button>
              <Button size="icon" variant="ghost" aria-label={`Move ${m.title} down`} disabled={i === ms.length - 1} onClick={() => void move(m, 1)}><ArrowDown size={14} /></Button>
              <Button size="icon" variant="ghost" aria-label={`Edit ${m.title}`} onClick={() => { setEditing(m.id); setDraft({ title: m.title, due: m.due_date ?? "" }); }}><Pencil size={14} /></Button>
              <Button size="icon" variant="ghost" aria-label={`Delete ${m.title}`} onClick={() => { if (confirm(`Delete the milestone “${m.title}”?`)) void remove("milestones", m.id); }}><Trash2 size={14} /></Button>
            </div>
          </li>
        ))}
      </ul>
      {!ms.length && <p className="mt-2 text-sm text-muted">Break the project into measurable checkpoints.</p>}
      <form onSubmit={add} className="mt-3 flex flex-wrap gap-2 border-t border-sand pt-3">
        <Input aria-label="New milestone" placeholder="New milestone" className="min-w-40 flex-1" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Input aria-label="Milestone due date" type="date" className="w-auto!" value={due} onChange={(e) => setDue(e.target.value)} />
        <Button type="submit" disabled={!title.trim()}><Plus size={15} /> Add</Button>
      </form>
    </Card>
  );
}

/** Manual progress only with a written reason; the calculated value is always shown alongside. */
function ProgressOverride({ project }: { project: Project }) {
  const { data, update, notify } = useStore();
  const [editing, setEditing] = useState(false);
  const [pct, setPct] = useState(String(project.progress_override ?? ""));
  const [reason, setReason] = useState(project.progress_override_reason ?? "");
  const calc = projectProgress({ ...project, progress_override: null }, data.tasks, data.milestones);
  const overridden = project.progress_override != null;

  return (
    <Card>
      <CardTitle icon={<SlidersHorizontal size={18} />}>Progress</CardTitle>
      <p className="text-sm text-ink-soft">
        Calculated: <span className="font-semibold">{calc.percent === null ? "nothing to measure yet" : `${calc.percent}%`}</span>
        {calc.total > 0 && <span className="text-muted"> ({calc.done} of {calc.total} tasks & milestones)</span>}
      </p>
      {overridden && !editing && (
        <div className="mt-3 rounded-2xl bg-honey-50 p-3 text-sm">
          <div className="font-medium">Manually set to {project.progress_override}%</div>
          <div className="mt-0.5 text-ink-soft">Reason: {project.progress_override_reason}</div>
        </div>
      )}
      {editing ? (
        <form className="mt-3 grid gap-3" onSubmit={async (e) => {
          e.preventDefault();
          const n = Number(pct);
          if (!Number.isFinite(n) || n < 0 || n > 100 || !reason.trim()) return;
          if (await update("projects", project.id, { progress_override: Math.round(n), progress_override_reason: reason.trim() })) { setEditing(false); notify("success", "Progress adjusted"); }
        }}>
          <Field label="Progress (%)">{(id) => <Input id={id} type="number" min="0" max="100" required value={pct} onChange={(e) => setPct(e.target.value)} />}</Field>
          <Field label="Reason (required)" hint="Why the calculated figure doesn't reflect reality.">{(id) => <Textarea id={id} required value={reason} onChange={(e) => setReason(e.target.value)} />}</Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setEditing(false)}>Cancel</Button>
            <Button type="submit" disabled={!reason.trim() || pct === ""}>Save</Button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>{overridden ? "Change adjustment" : "Adjust manually…"}</Button>
          {overridden && (
            <Button size="sm" variant="ghost" onClick={async () => { if (await update("projects", project.id, { progress_override: null, progress_override_reason: null })) notify("success", "Back to calculated progress"); }}>
              Use calculated progress
            </Button>
          )}
        </div>
      )}
    </Card>
  );
}
