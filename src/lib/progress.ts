// Execution progress is always calculated from real completion data:
// progress = completed items / total items. Archived items are excluded.
// Business traction (revenue, customers…) is tracked separately in metrics.
import type { Goal, Milestone, Project, Task, Timeframe } from "./types";
import { dateOf, inPeriod, periodFor, today } from "./dates";

export interface Progress {
  done: number;
  total: number;
  /** 0–100, or null when there is nothing to measure yet. */
  percent: number | null;
}

export function ratio(done: number, total: number): Progress {
  return { done, total, percent: total === 0 ? null : Math.round((done / total) * 100) };
}

export const isActive = (t: { archived_at: string | null }) => !t.archived_at;
export const isDone = (t: Task) => t.status === "done";

export function taskProgress(tasks: Task[]): Progress {
  const live = tasks.filter(isActive);
  return ratio(live.filter(isDone).length, live.length);
}

export function ventureProgress(tasks: Task[], ventureId: string): Progress {
  return taskProgress(tasks.filter((t) => t.venture_id === ventureId));
}

export function pillarProgress(tasks: Task[], pillarId: string): Progress {
  return taskProgress(tasks.filter((t) => t.pillar_id === pillarId));
}

/** Project progress counts both its milestones and its tasks. */
export function projectProgress(project: Project, tasks: Task[], milestones: Milestone[]): Progress & { overridden: boolean } {
  const pTasks = tasks.filter((t) => t.project_id === project.id && isActive(t));
  const pMs = milestones.filter((m) => m.project_id === project.id);
  const done = pTasks.filter(isDone).length + pMs.filter((m) => m.completed_at).length;
  const calc = ratio(done, pTasks.length + pMs.length);
  if (project.progress_override != null && project.progress_override_reason) {
    return { ...calc, percent: project.progress_override, overridden: true };
  }
  return { ...calc, overridden: false };
}

/** Tasks that belong to the current period of a planning level. */
export function tasksInPeriod(tasks: Task[], timeframe: Timeframe, ref: string = today()): Task[] {
  const p = periodFor(timeframe, ref);
  return tasks.filter((t) => isActive(t) && t.timeframe === timeframe && inPeriod(t.due_date, p));
}

export function periodProgress(tasks: Task[], timeframe: Timeframe, ref: string = today()): Progress {
  return taskProgress(tasksInPeriod(tasks, timeframe, ref));
}

/**
 * Execution in a period: of the tasks planned for it, how many got done.
 * "Planned for" = its due date; a task without a due date counts in the period it was created.
 */
export function plannedDate(t: Task): string | null {
  return t.due_date ?? dateOf(t.created_at);
}
export function executionIn(tasks: Task[], p: { start: string; end: string }, ventureId?: string): Progress {
  const planned = tasks.filter((t) => isActive(t) && (!ventureId || t.venture_id === ventureId) && inPeriod(plannedDate(t), p));
  return taskProgress(planned);
}

/** Everything due on a given day, regardless of planning level. */
export function dueOn(tasks: Task[], iso: string): Task[] {
  return tasks.filter((t) => isActive(t) && t.due_date === iso);
}

export function isOverdue(t: Task, ref: string = today()): boolean {
  return isActive(t) && !isDone(t) && !!t.due_date && t.due_date < ref;
}

export function completedBetween(tasks: Task[], start: string, end: string): Task[] {
  return tasks.filter((t) => isActive(t) && isDone(t) && inPeriod(dateOf(t.completed_at), { start, end }));
}

/**
 * Goal execution progress: linked tasks plus linked sub-goals (a sub-goal counts as done once
 * achieved). Dropped sub-goals are left out. A numeric target is reported separately as
 * `measured` (business outcome), never mixed into execution progress.
 */
export function goalProgress(goal: Goal, tasks: Task[], goals: Goal[]): Progress & { measured: Progress | null } {
  const gTasks = tasks.filter((t) => t.goal_id === goal.id && isActive(t));
  const children = goals.filter((g) => g.parent_goal_id === goal.id && isActive(g) && g.status !== "dropped");
  const done = gTasks.filter(isDone).length + children.filter((g) => g.status === "achieved").length;
  const exec = ratio(done, gTasks.length + children.length);
  let measured: Progress | null = null;
  if (goal.target_value != null && goal.target_value > 0) {
    const cur = goal.current_value ?? 0;
    measured = { done: cur, total: goal.target_value, percent: Math.min(100, Math.round((cur / goal.target_value) * 100)) };
  }
  return { ...exec, measured };
}

/** Goals whose period overlaps the given period. */
export function goalsInPeriod(goals: Goal[], start: string, end: string, timeframe?: Goal["timeframe"]): Goal[] {
  return goals.filter((g) => isActive(g) && (!timeframe || g.timeframe === timeframe) && g.period_start <= end && g.period_end >= start);
}
