"use client";

import Link from "next/link";
import { Suspense, useMemo, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRightCircle, ChevronLeft, ChevronRight, Flag, FolderKanban, Plus, Target, Trophy, TrendingUp } from "lucide-react";
import { useStore, type Data } from "@/lib/store";
import { useForms } from "@/components/forms";
import { GoalCard } from "@/components/GoalCard";
import { PlanningTabs } from "@/components/PlanningTabs";
import { TaskItem } from "@/components/TaskItem";
import { WeeklyReview } from "@/components/WeeklyReview";
import { Button, Card, CardTitle, EmptyState, PageHeader, ProgressBar, ProgressRing, Select, cn, themeOf } from "@/components/ui";
import { addDays, dateOf, formatShort, formatWeekday, inPeriod, periodFor, periodLabel, periodTense, shiftPeriod, today, type Period } from "@/lib/dates";
import { completedBetween, goalsInPeriod, isActive, isOverdue, projectProgress, ratio, taskProgress } from "@/lib/progress";
import type { Goal, Task, Timeframe } from "@/lib/types";

const LEVELS: { id: Timeframe; label: string }[] = [
  { id: "daily", label: "Day" },
  { id: "weekly", label: "Week" },
  { id: "monthly", label: "Month" },
  { id: "quarterly", label: "Quarter" },
];
const NOUN: Record<Timeframe, string> = { daily: "day", weekly: "week", monthly: "month", quarterly: "quarter" };

function Stat({ label, value, tone }: { label: string; value: ReactNode; tone: string }) {
  return (
    <div className={cn("rounded-2xl px-4 py-3", tone)}>
      <div className="font-display text-3xl font-semibold tabular-nums">{value}</div>
      <div className="text-xs text-ink-soft">{label}</div>
    </div>
  );
}

/** Goals for a period with an add button. */
function GoalsSection({ goals, level, refDate, ventureId, title }: { goals: Goal[]; level: Exclude<Timeframe, "daily">; refDate: string; ventureId: string; title: string }) {
  const { openGoal } = useForms();
  return (
    <Card>
      <CardTitle icon={<Target size={18} />} action={
        <Button size="sm" variant="secondary" onClick={() => openGoal({ defaults: { timeframe: level, period_start: refDate, venture_id: ventureId || null } })}><Plus size={14} /> Goal</Button>
      }>{title}</CardTitle>
      {goals.length ? (
        <div className="grid gap-3 md:grid-cols-2">{goals.map((g) => <GoalCard key={g.id} goal={g} compact />)}</div>
      ) : (
        <EmptyState title={`No ${level} goals yet`}>Goals give your tasks direction. Link tasks to a goal and its progress updates automatically.</EmptyState>
      )}
    </Card>
  );
}

/** Offers to move unfinished tasks of a period into the next one. */
function CarryBar({ tasks, level, period }: { tasks: Task[]; level: Timeframe; period: Period }) {
  const { carryOver } = useStore();
  const unfinished = tasks.filter((t) => t.status !== "done");
  const tense = periodTense(level, period.start);
  if (!unfinished.length || tense === "future") return null;
  const next = periodFor(level, shiftPeriod(level, period.start, 1));
  const target = level === "daily" ? (tense === "past" ? today() : addDays(today(), 1)) : next.start;
  return (
    <div className={cn("flex flex-col gap-2 rounded-2xl p-3 sm:flex-row sm:items-center", tense === "past" ? "bg-blush-50 text-blush-700" : "bg-cream text-ink-soft")}>
      <span className="flex flex-1 items-center gap-2 text-sm">
        <AlertTriangle size={15} /> {unfinished.length} unfinished task{unfinished.length === 1 ? "" : "s"} {tense === "past" ? `left in this ${NOUN[level]}` : `still open this ${NOUN[level]}`}
      </span>
      <Button size="sm" variant={tense === "past" ? "primary" : "secondary"} onClick={() => void carryOver(unfinished.map((t) => t.id), target)}>
        <ArrowRightCircle size={15} /> Carry to {level === "daily" ? (tense === "past" ? "today" : "tomorrow") : `next ${NOUN[level]} (${formatShort(target)})`}
      </Button>
    </div>
  );
}

function TaskList({ tasks, empty, addDefaults }: { tasks: Task[]; empty: string; addDefaults?: Partial<Task> }) {
  const { openTask } = useForms();
  const sorted = [...tasks].sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  return sorted.length ? (
    <ul className="-mx-2">{sorted.map((t) => <TaskItem key={t.id} task={t} />)}</ul>
  ) : (
    <EmptyState title={empty} action={addDefaults && <Button size="sm" variant="secondary" onClick={() => openTask({ defaults: addDefaults })}><Plus size={14} /> Add task</Button>} />
  );
}

function snapshot(data: Data, tasks: Task[], p: Period) {
  const done = completedBetween(tasks, p.start, p.end);
  return {
    done,
    projectsAdvanced: data.projects.filter((x) => isActive(x) && done.some((t) => t.project_id === x.id)),
    projectsCompleted: data.projects.filter((x) => isActive(x) && inPeriod(dateOf(x.completed_at), p)),
    milestonesDone: data.milestones.filter((m) => inPeriod(dateOf(m.completed_at), p)),
    wins: data.wins.filter((w) => inPeriod(w.achieved_on, p)),
  };
}

function PlanningInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { data } = useStore();
  const { openTask } = useForms();
  const level = (LEVELS.find((l) => l.id === params.get("level"))?.id ?? "weekly") as Timeframe;
  const refDate = params.get("date") || today();
  const ventureId = params.get("venture") || "";
  const period = periodFor(level, refDate);
  const t0 = today();
  const ventures = data.ventures.filter(isActive).sort((a, b) => a.sort_order - b.sort_order);

  const go = (next: { level?: Timeframe; date?: string; venture?: string }) => {
    const q = new URLSearchParams({ level: next.level ?? level, date: next.date ?? refDate });
    const v = next.venture ?? ventureId;
    if (v) q.set("venture", v);
    router.replace(`/planning?${q.toString()}`);
  };

  const scoped = useMemo(() => data.tasks.filter((t) => isActive(t) && (!ventureId || t.venture_id === ventureId)), [data.tasks, ventureId]);
  const scopedGoals = data.goals.filter((g) => !ventureId || !g.venture_id || g.venture_id === ventureId);
  const dueInPeriod = scoped.filter((t) => inPeriod(t.due_date, period));
  const levelTasks = dueInPeriod.filter((t) => t.timeframe === level);
  const snap = snapshot(data, scoped, period);
  const tense = periodTense(level, refDate);
  const addDefaults: Partial<Task> = { due_date: level === "daily" ? refDate : (tense === "current" ? t0 : period.start), timeframe: level, venture_id: ventureId || undefined };

  return (
    <div className="grid gap-6">
      <PageHeader title="Tasks & Planning" subtitle="Plan each day, week, month and quarter, and watch it all connect."
        actions={<Button onClick={() => openTask({ defaults: addDefaults })}><Plus size={16} /> New task</Button>} />
      <PlanningTabs />

      {/* Level + period navigation */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="flex gap-1 rounded-full bg-cream p-1 ring-1 ring-sand">
          {LEVELS.map((l) => (
            <button key={l.id} type="button" onClick={() => go({ level: l.id })}
              className={cn("flex-1 rounded-full px-4 py-1.5 text-sm transition-colors", level === l.id ? "bg-charcoal font-medium text-ivory" : "text-muted hover:text-charcoal")}>
              {l.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button size="icon" variant="ghost" aria-label={`Previous ${NOUN[level]}`} onClick={() => go({ date: shiftPeriod(level, refDate, -1) })}><ChevronLeft size={18} /></Button>
          <div className="min-w-44 text-center font-display text-xl font-semibold">{periodLabel(level, refDate)}</div>
          <Button size="icon" variant="ghost" aria-label={`Next ${NOUN[level]}`} onClick={() => go({ date: shiftPeriod(level, refDate, 1) })}><ChevronRight size={18} /></Button>
          {tense !== "current" && <Button size="sm" variant="secondary" onClick={() => go({ date: t0 })}>Back to {level === "daily" ? "today" : `this ${NOUN[level]}`}</Button>}
        </div>
        <Select aria-label="Filter by venture" className="w-auto! lg:ml-auto" value={ventureId} onChange={(e) => go({ venture: e.target.value })}>
          <option value="">All ventures</option>
          {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
      </div>

      {level === "daily" && <DayView tasks={scoped} dueToday={dueInPeriod} date={refDate} goals={goalsInPeriod(scopedGoals, refDate, refDate, "weekly")} addDefaults={addDefaults} />}

      {level === "weekly" && (
        <>
          <GoalsSection goals={goalsInPeriod(scopedGoals, period.start, period.end, "weekly")} level="weekly" refDate={refDate} ventureId={ventureId} title="Weekly priorities" />
          <SnapshotCard snap={snap} period={period} progress={taskProgress(dueInPeriod)} label="Tasks due this week" />
          <Card>
            <CardTitle icon={<Flag size={18} />}>Deliverables by day</CardTitle>
            <div className="grid gap-4">
              <CarryBar tasks={dueInPeriod} level="weekly" period={period} />
              {Array.from({ length: 7 }, (_, i) => addDays(period.start, i)).map((d) => {
                const dayTasks = dueInPeriod.filter((t) => t.due_date === d);
                return (
                  <div key={d}>
                    <div className="mb-1 flex items-center justify-between px-2">
                      <h3 className={cn("font-sans text-xs font-semibold uppercase tracking-[0.14em]", d === t0 ? "text-sage-700" : "text-muted")}>
                        {formatWeekday(d)}{d === t0 && " · today"}
                      </h3>
                      <button type="button" className="text-xs text-muted hover:text-charcoal" onClick={() => openTask({ defaults: { ...addDefaults, due_date: d, timeframe: "daily" } })}>+ add</button>
                    </div>
                    {dayTasks.length ? <TaskList tasks={dayTasks} empty="" /> : <p className="px-2 pb-1 text-sm text-faint">Nothing planned</p>}
                  </div>
                );
              })}
            </div>
          </Card>
          <WeeklyReview weekStart={period.start} />
        </>
      )}

      {level === "monthly" && (
        <>
          <GoalsSection goals={goalsInPeriod(scopedGoals, period.start, period.end, "monthly")} level="monthly" refDate={refDate} ventureId={ventureId} title="Monthly objectives" />
          <SnapshotCard snap={snap} period={period} progress={taskProgress(dueInPeriod)} label="Tasks due this month" />
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardTitle icon={<Flag size={18} />}>Monthly tasks</CardTitle>
              <div className="grid gap-3">
                <CarryBar tasks={levelTasks} level="monthly" period={period} />
                <TaskList tasks={levelTasks} empty="No monthly-level tasks" addDefaults={addDefaults} />
              </div>
            </Card>
            <ProjectsDue period={period} ventureId={ventureId} />
          </div>
        </>
      )}

      {level === "quarterly" && <QuarterView period={period} refDate={refDate} ventureId={ventureId} tasks={scoped} goals={scopedGoals} snap={snap} levelTasks={levelTasks} />}
    </div>
  );
}

function SnapshotCard({ snap, period, progress, label }: { snap: ReturnType<typeof snapshot>; period: Period; progress: ReturnType<typeof taskProgress>; label: string }) {
  return (
    <Card>
      <CardTitle icon={<TrendingUp size={18} />} action={<span className="text-xs text-muted">{formatShort(period.start)} – {formatShort(period.end)}</span>}>Snapshot</CardTitle>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <Stat label="Tasks completed" value={snap.done.length} tone="bg-sage-50" />
        <Stat label="Projects advanced" value={snap.projectsAdvanced.length} tone="bg-lavender-50" />
        <Stat label="Projects completed" value={snap.projectsCompleted.length} tone="bg-blush-50" />
        <Stat label="Milestones reached" value={snap.milestonesDone.length} tone="bg-honey-50" />
        <Stat label="Wins recorded" value={snap.wins.length} tone="bg-sand/60" />
      </div>
      <div className="mt-4"><ProgressBar progress={progress} color="sage" label={label} /></div>
      {(snap.milestonesDone.length > 0 || snap.wins.length > 0) && (
        <div className="mt-4 flex flex-wrap gap-2">
          {snap.milestonesDone.map((m) => <span key={m.id} className="inline-flex items-center gap-1.5 rounded-full bg-honey-100 px-3 py-1 text-xs font-medium text-honey-700"><Flag size={12} /> {m.title}</span>)}
          {snap.wins.map((w) => <Link key={w.id} href="/wins" className="inline-flex items-center gap-1.5 rounded-full bg-blush-100 px-3 py-1 text-xs font-medium text-blush-700"><Trophy size={12} /> {w.title}</Link>)}
        </div>
      )}
    </Card>
  );
}

function DayView({ tasks, dueToday, date, goals, addDefaults }: { tasks: Task[]; dueToday: Task[]; date: string; goals: Goal[]; addDefaults: Partial<Task> }) {
  const t0 = today();
  const overdue = date === t0 ? tasks.filter((t) => isOverdue(t, t0)) : [];
  const doneThatDay = completedBetween(tasks, date, date);
  return (
    <div className="grid gap-6 lg:grid-cols-5">
      <div className="grid content-start gap-6 lg:col-span-3">
        <Card>
          <CardTitle action={<ProgressRing progress={taskProgress(dueToday)} size={48} stroke={5} />}>{date === t0 ? "Today's commitments" : "Planned for this day"}</CardTitle>
          <div className="grid gap-3">
            <CarryBar tasks={dueToday} level="daily" period={{ start: date, end: date }} />
            <TaskList tasks={dueToday} empty="Nothing planned for this day" addDefaults={addDefaults} />
          </div>
        </Card>
        {overdue.length > 0 && (
          <Card>
            <CardTitle icon={<AlertTriangle size={18} />}>Overdue</CardTitle>
            <CarryBar tasks={overdue} level="daily" period={{ start: addDays(t0, -1), end: addDays(t0, -1) }} />
            <div className="mt-2"><TaskList tasks={overdue} empty="" /></div>
          </Card>
        )}
      </div>
      <div className="grid content-start gap-6 lg:col-span-2">
        <Card>
          <CardTitle icon={<Target size={18} />}>This week&apos;s priorities</CardTitle>
          {goals.length ? <div className="grid gap-3">{goals.map((g) => <GoalCard key={g.id} goal={g} compact />)}</div> : <p className="text-sm text-muted">No weekly goals set. Add them in the Week view.</p>}
        </Card>
        <Card>
          <CardTitle>Completed this day</CardTitle>
          <p className="font-display text-4xl font-semibold">{doneThatDay.length}</p>
          <p className="text-xs text-muted">tasks ticked off</p>
        </Card>
      </div>
    </div>
  );
}

function ProjectsDue({ period, ventureId }: { period: Period; ventureId: string }) {
  const { data } = useStore();
  const projects = data.projects.filter((p) => isActive(p) && (!ventureId || p.venture_id === ventureId) &&
    (inPeriod(p.target_date, period) || (p.status === "active" && (!p.target_date || p.target_date >= period.start))));
  const milestones = data.milestones.filter((m) => inPeriod(m.due_date, period) && projects.some((p) => p.id === m.project_id));
  return (
    <Card>
      <CardTitle icon={<FolderKanban size={18} />} action={<Link href="/projects" className="text-xs text-muted hover:underline">All projects</Link>}>Projects in play</CardTitle>
      {projects.length ? (
        <ul className="grid grid-cols-1 gap-3">
          {projects.map((p) => {
            const v = data.ventures.find((x) => x.id === p.venture_id);
            const ms = milestones.filter((m) => m.project_id === p.id);
            return (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="block rounded-2xl border border-sand p-3 hover:bg-cream">
                  <div className="mb-2 flex items-center gap-2 text-sm">
                    <span className={cn("h-2 w-2 rounded-full", themeOf(v?.color).dot)} />
                    <span className="min-w-0 flex-1 truncate font-medium">{p.name}</span>
                    {p.target_date && <span className="text-xs text-muted">Due {formatShort(p.target_date)}</span>}
                  </div>
                  <ProgressBar progress={projectProgress(p, data.tasks, data.milestones)} color={v?.color} size="sm" label="Tasks & milestones" />
                  {ms.length > 0 && (
                    <ul className="mt-2 grid gap-0.5 text-xs text-muted">
                      {ms.map((m) => <li key={m.id} className={cn(m.completed_at && "line-through")}><Flag size={11} className="mr-1 inline" />{m.title} · {formatShort(m.due_date!)}</li>)}
                    </ul>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      ) : <EmptyState title="No projects in this period" />}
    </Card>
  );
}

function QuarterView({ period, refDate, ventureId, tasks, goals, snap, levelTasks }: {
  period: Period; refDate: string; ventureId: string; tasks: Task[]; goals: Goal[]; snap: ReturnType<typeof snapshot>; levelTasks: Task[];
}) {
  const { data } = useStore();
  const { openGoal } = useForms();
  const ventures = data.ventures.filter((v) => isActive(v) && (!ventureId || v.id === ventureId)).sort((a, b) => a.sort_order - b.sort_order);
  const qGoals = goalsInPeriod(goals, period.start, period.end, "quarterly");
  const due = tasks.filter((t) => inPeriod(t.due_date, period));
  return (
    <>
      <Card>
        <CardTitle icon={<Target size={18} />}>Strategic objectives</CardTitle>
        <div className="grid gap-6">
          {[...ventures.map((v) => ({ id: v.id, name: v.name, color: v.color })), ...(ventureId ? [] : [{ id: "", name: "Across all ventures", color: "lavender" }])].map((v) => {
            const vg = qGoals.filter((g) => (g.venture_id ?? "") === v.id);
            if (!v.id && !vg.length) return null;
            return (
              <section key={v.id || "all"}>
                <div className="mb-2 flex items-center justify-between">
                  <h3 className="flex items-center gap-2 font-sans text-sm font-semibold"><span className={cn("h-2.5 w-2.5 rounded-full", themeOf(v.color).dot)} />{v.name}</h3>
                  <Button size="sm" variant="ghost" onClick={() => openGoal({ defaults: { timeframe: "quarterly", period_start: refDate, venture_id: v.id || null } })}><Plus size={14} /> Objective</Button>
                </div>
                {vg.length ? <div className="grid gap-3 md:grid-cols-2">{vg.map((g) => <GoalCard key={g.id} goal={g} compact />)}</div> : <p className="text-sm text-faint">No objectives set for this quarter.</p>}
              </section>
            );
          })}
        </div>
      </Card>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardTitle icon={<TrendingUp size={18} />}>Execution by venture</CardTitle>
          <div className="grid gap-4">
            {ventures.map((v) => {
              const vt = due.filter((t) => t.venture_id === v.id);
              return <ProgressBar key={v.id} color={v.color} label={v.name} progress={ratio(vt.filter((t) => t.status === "done").length, vt.length)} />;
            })}
          </div>
          <p className="mt-3 text-xs text-muted">Tasks due this quarter that are complete. Business results (revenue, customers) arrive with metrics in Phase 3.</p>
          <div className="mt-4 grid grid-cols-3 gap-3">
            <Stat label="Tasks completed" value={snap.done.length} tone="bg-sage-50" />
            <Stat label="Milestones" value={snap.milestonesDone.length} tone="bg-honey-50" />
            <Stat label="Wins" value={snap.wins.length} tone="bg-blush-50" />
          </div>
        </Card>
        <ProjectsDue period={period} ventureId={ventureId} />
      </div>
      {levelTasks.length > 0 && (
        <Card>
          <CardTitle icon={<Flag size={18} />}>Quarterly tasks</CardTitle>
          <div className="grid gap-3">
            <CarryBar tasks={levelTasks} level="quarterly" period={period} />
            <TaskList tasks={levelTasks} empty="" />
          </div>
        </Card>
      )}
    </>
  );
}

export default function PlanningPage() {
  return <Suspense><PlanningInner /></Suspense>;
}
