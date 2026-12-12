"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, CornerDownRight, Forward, Pencil, Plus, Target } from "lucide-react";
import { useStore } from "@/lib/store";
import { goalProgress, isActive } from "@/lib/progress";
import { periodFor, periodLabel, periodTense, shiftPeriod, today } from "@/lib/dates";
import type { Goal } from "@/lib/types";
import { useForms } from "./forms";
import { TaskItem } from "./TaskItem";
import { Badge, Button, ProgressBar, cn, themeOf } from "./ui";

const STATUS_TONE = { active: "lavender", achieved: "sage", missed: "blush", dropped: "neutral" } as const;
const CHILD_LEVEL = { quarterly: "monthly", monthly: "weekly", weekly: null } as const;

/** One goal with live execution progress, its measurable target, linked tasks and sub-goals. */
export function GoalCard({ goal, compact = false }: { goal: Goal; compact?: boolean }) {
  const { data, update, insert, notify } = useStore();
  const { openGoal, openTask } = useForms();
  const [open, setOpen] = useState(false);
  const venture = data.ventures.find((v) => v.id === goal.venture_id);
  const parent = data.goals.find((g) => g.id === goal.parent_goal_id);
  const prog = goalProgress(goal, data.tasks, data.goals);
  const tasks = data.tasks.filter((t) => t.goal_id === goal.id && isActive(t))
    .sort((a, b) => Number(a.status === "done") - Number(b.status === "done") || (a.due_date ?? "").localeCompare(b.due_date ?? ""));
  const children = data.goals.filter((g) => g.parent_goal_id === goal.id && isActive(g));
  const tense = periodTense(goal.timeframe, goal.period_start);
  const color = venture?.color ?? "lavender";
  const childLevel = CHILD_LEVEL[goal.timeframe];
  const t0 = today();

  async function carryForward() {
    const next = periodFor(goal.timeframe, shiftPeriod(goal.timeframe, goal.period_start, 1));
    const exists = data.goals.some((g) => isActive(g) && g.title === goal.title && g.period_start === next.start && g.timeframe === goal.timeframe);
    if (exists) { notify("error", "This goal already exists in the next period"); return; }
    const copy = await insert("goals", {
      title: goal.title, description: goal.description, venture_id: goal.venture_id, pillar_id: goal.pillar_id,
      parent_goal_id: null, timeframe: goal.timeframe, period_start: next.start, period_end: next.end,
      target_value: goal.target_value, target_unit: goal.target_unit, current_value: goal.current_value, status: "active",
    });
    if (copy) notify("success", `Carried into ${periodLabel(goal.timeframe, next.start)}`);
  }

  return (
    <div className={cn("rounded-2xl border p-4", goal.status === "achieved" ? "border-sage-200 bg-sage-50/60" : "border-sand bg-ivory")}>
      <div className="flex items-start gap-3">
        <Target size={18} className={cn("mt-0.5 shrink-0", themeOf(color).text)} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("font-medium", goal.status === "achieved" && "text-sage-700")}>{goal.title}</span>
            {goal.status !== "active" && <Badge tone={STATUS_TONE[goal.status]}>{goal.status}</Badge>}
          </div>
          <div className="mt-0.5 flex flex-wrap gap-x-2 text-xs text-muted">
            {venture ? <span className="inline-flex items-center gap-1"><span className={cn("h-2 w-2 rounded-full", themeOf(venture.color).dot)} />{venture.name}</span> : <span>All ventures</span>}
            {!compact && <span>· {periodLabel(goal.timeframe, goal.period_start)}</span>}
            {parent && <span className="inline-flex items-center gap-0.5">· <CornerDownRight size={11} />{parent.title}</span>}
          </div>
        </div>
        <Button size="icon" variant="ghost" aria-label={`Edit goal ${goal.title}`} onClick={() => openGoal({ existing: goal })}><Pencil size={14} /></Button>
      </div>

      <div className="mt-3 grid gap-2.5">
        <ProgressBar progress={prog} color={color} size="sm" label={childLevel && children.length ? "Tasks & sub-goals" : "Linked tasks"} />
        {prog.measured && (
          <ProgressBar progress={prog.measured} color="honey" size="sm"
            label={<span>Result: <span className="font-medium text-charcoal">{goal.current_value ?? 0} / {goal.target_value} {goal.target_unit ?? ""}</span></span>} />
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <Button size="sm" variant="ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          <ChevronDown size={14} className={cn("transition-transform", open && "rotate-180")} />
          {tasks.length} task{tasks.length === 1 ? "" : "s"}{children.length ? ` · ${children.length} sub-goal${children.length === 1 ? "" : "s"}` : ""}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => openTask({ defaults: {
          goal_id: goal.id, venture_id: goal.venture_id ?? undefined, pillar_id: goal.pillar_id,
          due_date: t0 >= goal.period_start && t0 <= goal.period_end ? t0 : goal.period_start,
          timeframe: goal.timeframe === "quarterly" ? "monthly" : goal.timeframe === "monthly" ? "weekly" : "daily",
        } })}><Plus size={14} /> Task</Button>
        {childLevel && (
          <Button size="sm" variant="ghost" onClick={() => openGoal({ defaults: {
            parent_goal_id: goal.id, venture_id: goal.venture_id, pillar_id: goal.pillar_id, timeframe: childLevel,
            period_start: t0 >= goal.period_start && t0 <= goal.period_end ? t0 : goal.period_start,
          } })}><Plus size={14} /> {childLevel} goal</Button>
        )}
        {goal.status === "active" && (
          <Button size="sm" variant="ghost" className="text-sage-700" onClick={async () => { if (await update("goals", goal.id, { status: "achieved" })) notify("success", "Goal achieved 🎉"); }}>
            <CheckCircle2 size={14} /> Mark achieved
          </Button>
        )}
        {goal.status === "active" && tense === "past" && (
          <Button size="sm" variant="ghost" onClick={() => void carryForward()}><Forward size={14} /> Carry to next {goal.timeframe.replace("ly", "")}</Button>
        )}
      </div>

      {open && (
        <div className="mt-2 border-t border-sand pt-2">
          {children.length > 0 && (
            <ul className="mb-2 grid grid-cols-1 gap-1">
              {children.map((c) => {
                const cp = goalProgress(c, data.tasks, data.goals);
                return (
                  <li key={c.id}>
                    <button type="button" onClick={() => openGoal({ existing: c })} className="flex w-full items-center gap-2 rounded-xl px-2 py-1.5 text-left text-sm hover:bg-cream">
                      <CornerDownRight size={13} className="text-muted" />
                      <span className="min-w-0 flex-1 truncate">{c.title}</span>
                      <span className="text-xs text-muted">{c.timeframe} · {c.status === "achieved" ? "achieved" : cp.percent === null ? "no tasks" : `${cp.percent}%`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          {tasks.length ? (
            <ul className="-mx-2">{tasks.map((t) => <TaskItem key={t.id} task={t} />)}</ul>
          ) : (
            <p className="px-2 py-1 text-sm text-muted">No tasks linked yet. Linked tasks drive this goal&apos;s progress.</p>
          )}
        </div>
      )}
    </div>
  );
}
