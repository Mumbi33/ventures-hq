"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  ArrowRight, CalendarClock, Flag, Target, LineChart as LineChartIcon, CheckSquare, FolderPlus, Lightbulb, Quote as QuoteIcon, Sun, Trophy, TrendingUp, AlertTriangle,
} from "lucide-react";
import { useStore } from "@/lib/store";
import { useForms } from "@/components/forms";
import { TaskItem } from "@/components/TaskItem";
import { VentureIcon } from "@/components/VentureIcon";
import { WinSuggestions } from "@/components/WinSuggestions";
import { Button, Card, CardTitle, EmptyState, ProgressBar, ProgressRing, cn, themeOf } from "@/components/ui";
import { addDays, dateOf, dayOfYear, formatShort, formatWeekday, inPeriod, periodFor, relativeDue, today } from "@/lib/dates";
import { completedBetween, dueOn, goalsInPeriod, isActive, isOverdue, ratio, taskProgress, ventureProgress } from "@/lib/progress";
import { GoalCard } from "@/components/GoalCard";

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default function DashboardPage() {
  const { data } = useStore();
  const { openTask, openWin, openProject, openIdea, openGoal, openEntry } = useForms();
  const t0 = today();
  const week = periodFor("weekly", t0);
  const ventures = data.ventures.filter(isActive).sort((a, b) => a.sort_order - b.sort_order);
  const liveTasks = data.tasks.filter(isActive);

  // Quote of the day: walks through every quote before any repeats.
  const quote = useMemo(() => {
    const qs = [...data.quotes].sort((a, b) => a.text.localeCompare(b.text));
    if (!qs.length) return null;
    const n = new Date().getFullYear() * 366 + dayOfYear();
    return qs[n % qs.length];
  }, [data.quotes]);

  const todays = dueOn(liveTasks, t0).sort((a, b) => Number(a.status === "done") - Number(b.status === "done"));
  const overdue = liveTasks.filter((t) => isOverdue(t, t0));
  const todayProgress = taskProgress(todays);

  // Weekly snapshot
  const doneThisWeek = completedBetween(liveTasks, week.start, week.end);
  const projectsAdvanced = data.projects.filter((p) => isActive(p) && doneThisWeek.some((t) => t.project_id === p.id));
  const projectsCompleted = data.projects.filter((p) => isActive(p) && inPeriod(dateOf(p.completed_at), week));
  const winsThisWeek = data.wins.filter((w) => inPeriod(w.achieved_on, week));
  const milestonesThisWeek = data.milestones.filter((m) => inPeriod(dateOf(m.completed_at), week));
  const weeklyGoals = goalsInPeriod(data.goals, week.start, week.end, "weekly");
  const weekDue = liveTasks.filter((t) => inPeriod(t.due_date, week));

  // Upcoming (next 14 days, excluding today)
  const horizon = addDays(t0, 14);
  const upcoming = [
    ...liveTasks.filter((t) => t.status !== "done" && t.due_date && t.due_date > t0 && t.due_date <= horizon)
      .map((t) => ({ kind: "task" as const, id: t.id, date: t.due_date!, title: t.title, ventureId: t.venture_id, task: t })),
    ...data.projects.filter((p) => isActive(p) && p.status !== "completed" && p.target_date && p.target_date >= t0 && p.target_date <= addDays(t0, 30))
      .map((p) => ({ kind: "project" as const, id: p.id, date: p.target_date!, title: p.name, ventureId: p.venture_id, task: null })),
    ...data.milestones.filter((m) => !m.completed_at && m.due_date && m.due_date >= t0 && m.due_date <= horizon)
      .flatMap((m) => {
        const p = data.projects.find((x) => x.id === m.project_id && isActive(x));
        return p ? [{ kind: "milestone" as const, id: m.id, date: m.due_date!, title: `${m.title} · ${p.name}`, ventureId: p.venture_id, task: null, projectId: p.id }] : [];
      }),
  ].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8);

  return (
    <div className="grid gap-6">
      <header className="animate-fade-up">
        <div className="mb-1 text-xs font-medium uppercase tracking-[0.18em] text-muted">{formatWeekday(t0)}</div>
        <h1 className="text-3xl font-semibold sm:text-4xl">{greeting()}.</h1>
      </header>

      {quote && (
        <Card className="animate-fade-up relative overflow-hidden border-none bg-gradient-to-br from-lavender-100 via-blush-50 to-sage-100 px-6 py-8 sm:px-10">
          <QuoteIcon className="absolute right-6 top-5 text-lavender-300" size={56} aria-hidden />
          <blockquote className="relative max-w-3xl">
            <p className="font-display text-2xl leading-snug font-medium text-charcoal sm:text-3xl">“{quote.text}”</p>
            {quote.author && <footer className="mt-3 text-sm text-ink-soft">— {quote.author}</footer>}
          </blockquote>
        </Card>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {[
          { label: "Add task", icon: <CheckSquare size={17} />, run: () => openTask(), tone: "bg-sage-50 text-sage-700 hover:bg-sage-100" },
          { label: "Record win", icon: <Trophy size={17} />, run: () => openWin(), tone: "bg-honey-50 text-honey-700 hover:bg-honey-100" },
          { label: "Create project", icon: <FolderPlus size={17} />, run: () => openProject(), tone: "bg-lavender-50 text-lavender-700 hover:bg-lavender-100" },
          { label: "Add idea", icon: <Lightbulb size={17} />, run: () => openIdea(), tone: "bg-blush-50 text-blush-700 hover:bg-blush-100" },
          { label: "Record metric", icon: <LineChartIcon size={17} />, run: () => openEntry(), tone: "bg-sand/60 text-ink-soft hover:bg-sand col-span-2 sm:col-span-1" },
        ].map((a) => (
          <button key={a.label} type="button" onClick={a.run} className={cn("flex items-center justify-center gap-2 rounded-2xl px-4 py-3.5 text-sm font-medium transition-colors", a.tone)}>
            {a.icon}{a.label}
          </button>
        ))}
      </div>

      <WinSuggestions />

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Today */}
        <Card className="lg:col-span-3">
          <CardTitle icon={<Sun size={18} />} action={<ProgressRing progress={todayProgress} size={48} stroke={5} color="sage" />}>Today</CardTitle>
          {overdue.length > 0 && (
            <Link href="/tasks?view=overdue" className="mb-3 flex items-center gap-2 rounded-xl bg-blush-50 px-3 py-2 text-sm text-blush-700 hover:bg-blush-100">
              <AlertTriangle size={15} /> {overdue.length} overdue task{overdue.length === 1 ? "" : "s"} — review or carry forward <ArrowRight size={14} className="ml-auto" />
            </Link>
          )}
          {todays.length ? (
            <ul className="-mx-2">{todays.map((t) => <TaskItem key={t.id} task={t} />)}</ul>
          ) : (
            <EmptyState title="Nothing due today" action={<Button size="sm" variant="secondary" onClick={() => openTask({ defaults: { due_date: t0 } })}>Plan a task for today</Button>} />
          )}
        </Card>

        {/* Upcoming */}
        <Card className="lg:col-span-2">
          <CardTitle icon={<CalendarClock size={18} />}>Upcoming</CardTitle>
          {upcoming.length ? (
            <ul className="grid grid-cols-1 gap-1">
              {upcoming.map((u) => {
                const v = data.ventures.find((x) => x.id === u.ventureId);
                return (
                  <li key={u.kind + u.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-cream">
                    <div className="w-14 shrink-0 text-center">
                      <div className="text-xs text-muted">{formatShort(u.date)}</div>
                    </div>
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", themeOf(v?.color).dot)} />
                    <div className="min-w-0 flex-1">
                      {u.kind === "task" ? (
                        <button type="button" onClick={() => openTask({ existing: u.task! })} className="block w-full truncate text-left text-sm">{u.title}</button>
                      ) : (
                        <Link href={`/projects/${"projectId" in u ? u.projectId : u.id}`} className="block truncate text-sm hover:underline">
                          <span className="font-medium">{u.kind === "milestone" ? <><Flag size={12} className="mr-1 inline" />Milestone:</> : "Project due:"}</span> {u.title}
                        </Link>
                      )}
                      <div className="text-xs text-muted">{relativeDue(u.date)}</div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState title="No deadlines in the next two weeks" />
          )}
        </Card>
      </div>

      {/* Weekly priorities */}
      <Card>
        <CardTitle icon={<Target size={18} />} action={
          weeklyGoals.length ? <Link href="/planning?level=weekly" className="text-xs text-muted hover:underline">Plan the week</Link>
            : <Button size="sm" variant="secondary" onClick={() => openGoal({ defaults: { timeframe: "weekly", period_start: t0 } })}>Set a weekly goal</Button>
        }>This week&apos;s priorities</CardTitle>
        {weeklyGoals.length ? (
          <div className="grid gap-3 md:grid-cols-2">{weeklyGoals.map((g) => <GoalCard key={g.id} goal={g} compact />)}</div>
        ) : (
          <p className="text-sm text-muted">No weekly goals yet. Set two or three priorities to give the week focus.</p>
        )}
      </Card>

      {/* Venture overview */}
      <section>
        <h2 className="mb-3 text-2xl font-semibold">Ventures</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {ventures.map((v) => {
            const p = ventureProgress(data.tasks, v.id);
            const th = themeOf(v.color);
            const open = liveTasks.filter((t) => t.venture_id === v.id && t.status !== "done").length;
            return (
              <Link key={v.id} href={`/ventures/${v.slug}`} className="group">
                <Card className="h-full transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                  <div className="flex items-start justify-between gap-3">
                    <div className={cn("flex h-10 w-10 items-center justify-center rounded-2xl", th.soft, th.text)}><VentureIcon icon={v.icon} size={19} /></div>
                    <ProgressRing progress={p} color={v.color} size={58} stroke={6} />
                  </div>
                  <h3 className="mt-3 text-lg font-semibold leading-tight">{v.name}</h3>
                  <p className="mt-1 text-xs text-muted">
                    {p.percent === null ? "No tasks yet" : `${p.done} of ${p.total} tasks complete · ${open} open`}
                  </p>
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Weekly snapshot */}
      <Card>
        <CardTitle icon={<TrendingUp size={18} />} action={<span className="text-xs text-muted">{formatShort(week.start)} – {formatShort(week.end)}</span>}>This week</CardTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: "Tasks completed", value: doneThisWeek.length, tone: "bg-sage-50" },
            { label: "Projects advanced", value: projectsAdvanced.length, tone: "bg-lavender-50" },
            { label: "Projects completed", value: projectsCompleted.length, tone: "bg-blush-50" },
            { label: "Milestones reached", value: milestonesThisWeek.length, tone: "bg-honey-50" },
            { label: "Wins recorded", value: winsThisWeek.length, tone: "bg-sand/60" },
          ].map((s) => (
            <div key={s.label} className={cn("rounded-2xl px-4 py-3", s.tone)}>
              <div className="font-display text-3xl font-semibold tabular-nums">{s.value}</div>
              <div className="text-xs text-ink-soft">{s.label}</div>
            </div>
          ))}
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {ventures.map((v) => {
            const vt = weekDue.filter((t) => t.venture_id === v.id);
            return (
              <ProgressBar key={v.id} color={v.color} label={v.name}
                progress={ratio(vt.filter((t) => t.status === "done").length, vt.length)} />
            );
          })}
        </div>
        <p className="mt-3 text-xs text-muted">Bars show tasks due this week that are complete.</p>
        {winsThisWeek.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {winsThisWeek.map((w) => (
              <Link key={w.id} href="/wins" className="inline-flex items-center gap-1.5 rounded-full bg-honey-100 px-3 py-1 text-xs font-medium text-honey-700">
                <Trophy size={12} /> {w.title}
              </Link>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
