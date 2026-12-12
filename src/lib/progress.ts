// Execution progress is always calculated from real completion data:
// progress = completed items / total items. Archived items are excluded.
// Business traction (revenue, customers…) is tracked separately in metrics.
import type { Milestone, Project, Task, Timeframe } from "./types";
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
