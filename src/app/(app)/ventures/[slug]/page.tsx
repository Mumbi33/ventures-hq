"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { FolderKanban, Lightbulb, ListTodo, Pencil, Plus, Target, Trophy } from "lucide-react";
import { GoalCard } from "@/components/GoalCard";
import { MetricsCard } from "@/components/MetricsCard";
import { useStore } from "@/lib/store";
import { useForms } from "@/components/forms";
import { PillarManager } from "@/components/PillarManager";
import { LinksCard } from "@/components/LinksCard";
import { TaskItem } from "@/components/TaskItem";
import { VentureIcon } from "@/components/VentureIcon";
import { WinSuggestions } from "@/components/WinSuggestions";
import { Badge, Button, Card, CardTitle, EmptyState, Field, Input, Modal, PRIORITY_TONE, ProgressBar, ProgressRing, Textarea, cn, themeOf } from "@/components/ui";
import { formatLong, formatShort, periodFor, periodLabel, today } from "@/lib/dates";
import { goalsInPeriod, isActive, projectProgress, ventureProgress } from "@/lib/progress";
import type { Venture } from "@/lib/types";

export default function VenturePage() {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useStore();
  const { openTask, openProject, openWin, openIdea, openGoal } = useForms();
  const [pillarFilter, setPillarFilter] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const [editingVenture, setEditingVenture] = useState(false);

  const venture = data.ventures.find((v) => v.slug === slug);
  if (!venture) {
    return <EmptyState title="Venture not found">This venture doesn&apos;t exist. <Link className="underline" href="/">Back to dashboard</Link></EmptyState>;
  }
  const th = themeOf(venture.color);
  const progress = ventureProgress(data.tasks, venture.id);
  const tasks = data.tasks.filter((t) => isActive(t) && t.venture_id === venture.id && (!pillarFilter || t.pillar_id === pillarFilter));
  const open = tasks.filter((t) => t.status !== "done").sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const done = tasks.filter((t) => t.status === "done").sort((a, b) => (b.completed_at ?? "").localeCompare(a.completed_at ?? ""));
  const projects = data.projects.filter((p) => isActive(p) && p.venture_id === venture.id).sort((a, b) => Number(a.status === "completed") - Number(b.status === "completed"));
  const wins = data.wins.filter((w) => w.venture_id === venture.id).sort((a, b) => b.achieved_on.localeCompare(a.achieved_on)).slice(0, 4);
  const ideas = data.ideas.filter((i) => isActive(i) && i.venture_id === venture.id);
  const defaults = { venture_id: venture.id, pillar_id: pillarFilter };
  const quarter = periodFor("quarterly", today());
  const objectives = goalsInPeriod(data.goals, quarter.start, quarter.end, "quarterly").filter((g) => g.venture_id === venture.id);

  return (
    <div className="grid gap-6">
      {/* Overview */}
      <Card className={cn("animate-fade-up flex flex-col gap-5 border-none sm:flex-row sm:items-center", th.soft)}>
        <div className={cn("flex h-14 w-14 shrink-0 items-center justify-center rounded-3xl bg-ivory", th.text)}><VentureIcon icon={venture.icon} size={26} /></div>
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium uppercase tracking-[0.18em] text-muted">Venture</div>
          <h1 className="text-3xl font-semibold sm:text-4xl">{venture.name}</h1>
          {venture.description && <p className="mt-1 text-ink-soft">{venture.description}</p>}
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            <div className="text-xs text-muted">Execution progress</div>
            <div className="text-sm text-ink-soft">{progress.percent === null ? "No tasks yet" : `${progress.done} of ${progress.total} tasks`}</div>
          </div>
          <ProgressRing progress={progress} color={venture.color} size={84} stroke={8} />
          <Button variant="ghost" size="icon" aria-label="Edit venture details" onClick={() => setEditingVenture(true)}><Pencil size={16} /></Button>
        </div>
      </Card>

      <div className="flex flex-wrap gap-2">
        <Button onClick={() => openTask({ defaults })}><Plus size={16} /> Task</Button>
        <Button variant="secondary" onClick={() => openProject({ defaults: { venture_id: venture.id, pillar_id: pillarFilter } })}><FolderKanban size={16} /> Project</Button>
        <Button variant="secondary" onClick={() => openWin({ defaults: { venture_id: venture.id } })}><Trophy size={16} /> Win</Button>
        <Button variant="secondary" onClick={() => openIdea({ defaults: { venture_id: venture.id } })}><Lightbulb size={16} /> Idea</Button>
      </div>

      <WinSuggestions ventureId={venture.id} />

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="grid content-start gap-6 lg:col-span-2">
          <PillarManager venture={venture} selected={pillarFilter} onSelect={setPillarFilter} />
          <LinksCard ventureId={venture.id} />
        </div>

        <div className="grid content-start gap-6 lg:col-span-3">
          {/* Quarterly objectives */}
          <Card>
            <CardTitle icon={<Target size={18} />} action={
              <Button size="sm" variant="ghost" onClick={() => openGoal({ defaults: { timeframe: "quarterly", venture_id: venture.id, period_start: today() } })}><Plus size={14} /> Objective</Button>
            }>Quarterly objectives <span className="font-sans text-sm font-normal text-muted">· {periodLabel("quarterly", quarter.start)}</span></CardTitle>
            {objectives.length ? (
              <div className="grid gap-3">{objectives.map((g) => <GoalCard key={g.id} goal={g} compact />)}</div>
            ) : (
              <EmptyState title="No objectives for this quarter">What would make this quarter a success for {venture.name}?</EmptyState>
            )}
          </Card>

          <MetricsCard venture={venture} />

          {/* Tasks */}
          <Card>
            <CardTitle icon={<ListTodo size={18} />} action={
              <span className="text-xs text-muted">{pillarFilter ? data.pillars.find((p) => p.id === pillarFilter)?.name : "All pillars"}</span>
            }>Tasks</CardTitle>
            {open.length ? (
              <ul className="-mx-2">{open.map((t) => <TaskItem key={t.id} task={t} showVenture={false} showPillar={!pillarFilter} />)}</ul>
            ) : (
              <EmptyState title="No open tasks" action={<Button size="sm" variant="secondary" onClick={() => openTask({ defaults })}><Plus size={14} /> Add a task</Button>} />
            )}
            {done.length > 0 && (
              <div className="mt-3 border-t border-sand pt-3">
                <button type="button" className="text-xs font-medium text-muted hover:underline" onClick={() => setShowDone((s) => !s)}>
                  {showDone ? "Hide" : "Show"} completed ({done.length})
                </button>
                {showDone && <ul className="-mx-2 mt-2">{done.slice(0, 30).map((t) => <TaskItem key={t.id} task={t} showVenture={false} showPillar={!pillarFilter} />)}</ul>}
              </div>
            )}
          </Card>

          {/* Projects */}
          <Card>
            <CardTitle icon={<FolderKanban size={18} />}>Projects</CardTitle>
            {projects.length ? (
              <ul className="grid grid-cols-1 gap-3">
                {projects.map((p) => {
                  const prog = projectProgress(p, data.tasks, data.milestones);
                  return (
                    <li key={p.id}>
                      <Link href={`/projects/${p.id}`} className="block w-full rounded-2xl border border-sand p-3 text-left hover:bg-cream">
                        <div className="mb-2 flex flex-wrap items-center gap-2">
                          <span className="font-medium">{p.name}</span>
                          <Badge tone={p.status === "completed" ? "sage" : p.status === "on_hold" ? "neutral" : "lavender"}>{p.status.replace("_", " ")}</Badge>
                          {p.priority !== "medium" && <Badge tone={PRIORITY_TONE[p.priority]}>{p.priority}</Badge>}
                          {p.target_date && <span className="ml-auto text-xs text-muted">Target {formatShort(p.target_date)}</span>}
                        </div>
                        <ProgressBar progress={prog} color={venture.color} size="sm" label={prog.overridden ? "Manually adjusted" : "Tasks & milestones"} />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState title="No projects yet" action={<Button size="sm" variant="secondary" onClick={() => openProject({ defaults: { venture_id: venture.id } })}><Plus size={14} /> Create project</Button>} />
            )}
          </Card>

          <div className="grid gap-6 sm:grid-cols-2">
            {/* Recent wins */}
            <Card>
              <CardTitle icon={<Trophy size={18} />} action={<Link href="/wins" className="text-xs text-muted hover:underline">All wins</Link>}>Recent wins</CardTitle>
              {wins.length ? (
                <ul className="grid grid-cols-1 gap-2">
                  {wins.map((w) => (
                    <li key={w.id}>
                      <button type="button" onClick={() => openWin({ existing: w })} className="w-full rounded-xl bg-honey-50 px-3 py-2 text-left hover:bg-honey-100">
                        <div className="text-sm font-medium">{w.title}</div>
                        <div className="text-xs text-muted">{formatLong(w.achieved_on)}</div>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">Your first win is on its way.</p>}
            </Card>

            {/* Ideas */}
            <Card>
              <CardTitle icon={<Lightbulb size={18} />}>Ideas</CardTitle>
              {ideas.length ? (
                <ul className="grid grid-cols-1 gap-1">
                  {ideas.map((i) => (
                    <li key={i.id}>
                      <button type="button" onClick={() => openIdea({ existing: i })} className="flex w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-cream">
                        <span className="truncate">{i.title}</span><Badge>{i.status}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-muted">No ideas captured yet.</p>}
            </Card>
          </div>
        </div>
      </div>

      {editingVenture && <VentureEditor venture={venture} onClose={() => setEditingVenture(false)} />}
    </div>
  );
}

function VentureEditor({ venture, onClose }: { venture: Venture; onClose: () => void }) {
  const { update, notify } = useStore();
  const [name, setName] = useState(venture.name);
  const [description, setDescription] = useState(venture.description ?? "");
  return (
    <Modal open onClose={onClose} title="Edit venture">
      <form className="grid gap-4" onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        if (await update("ventures", venture.id, { name: name.trim(), description: description.trim() || null })) { notify("success", "Venture updated"); onClose(); }
      }}>
        <Field label="Name">{(id) => <Input id={id} required value={name} onChange={(e) => setName(e.target.value)} />}</Field>
        <Field label="Description">{(id) => <Textarea id={id} value={description} onChange={(e) => setDescription(e.target.value)} />}</Field>
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit">Save</Button></div>
      </form>
    </Modal>
  );
}
