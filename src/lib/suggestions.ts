// Automatic win suggestions. These are only *suggested*: nothing becomes a win until
// you accept it. Each suggestion has a stable key; a key that is already a win or was
// dismissed is never suggested again (and the database refuses duplicate keys).
import type { Goal, Milestone, Pillar, Project, Task, Venture, Win } from "./types";
import { addDays, dateOf, today } from "./dates";
import { isActive, isDone } from "./progress";

export interface WinSuggestion {
  key: string;
  title: string;
  description: string;
  category: string;
  venture_id: string | null;
  project_id: string | null;
}

const TASK_THRESHOLDS = [10, 25, 50, 100, 250, 500];
const STREAKS = [7, 30, 90];

export function computeSuggestions(input: {
  ventures: Venture[];
  pillars: Pillar[];
  tasks: Task[];
  projects: Project[];
  milestones: Milestone[];
  goals: Goal[];
  wins: Win[];
  dismissed: string[];
}): WinSuggestion[] {
  const { ventures, pillars, tasks, projects, milestones, goals, wins, dismissed } = input;
  const out: WinSuggestion[] = [];
  const done = tasks.filter((t) => isActive(t) && isDone(t));

  for (const v of ventures.filter(isActive)) {
    const count = done.filter((t) => t.venture_id === v.id).length;
    for (const n of TASK_THRESHOLDS) {
      if (count >= n) {
        out.push({
          key: `venture-tasks:${v.id}:${n}`,
          title: `${n} tasks completed for ${v.name}`,
          description: `You have completed ${n} tasks in ${v.name}. Consistent execution adds up.`,
          category: "Consistency",
          venture_id: v.id,
          project_id: null,
        });
      }
    }
  }

  for (const p of pillars.filter(isActive)) {
    const pt = tasks.filter((t) => isActive(t) && t.pillar_id === p.id);
    if (pt.length >= 3 && pt.every(isDone)) {
      out.push({
        key: `pillar-cleared:${p.id}`,
        title: `Every ${p.name} task completed`,
        description: `All ${pt.length} tasks in the ${p.name} pillar are done.`,
        category: "Milestone",
        venture_id: p.venture_id,
        project_id: null,
      });
    }
  }

  for (const p of projects.filter(isActive)) {
    if (p.status === "completed") {
      out.push({
        key: `project-complete:${p.id}`,
        title: `Project delivered: ${p.name}`,
        description: `You completed the project “${p.name}”.`,
        category: "Project delivered",
        venture_id: p.venture_id,
        project_id: p.id,
      });
    }
  }

  for (const p of projects.filter(isActive)) {
    const ms = milestones.filter((m) => m.project_id === p.id);
    if (p.status !== "completed" && ms.length >= 2 && ms.every((m) => m.completed_at)) {
      out.push({
        key: `project-milestones:${p.id}`,
        title: `All milestones reached: ${p.name}`,
        description: `Every one of the ${ms.length} milestones in “${p.name}” is done.`,
        category: "Milestone",
        venture_id: p.venture_id,
        project_id: p.id,
      });
    }
  }

  for (const g of goals.filter((x) => isActive(x) && x.status === "achieved" && x.timeframe !== "weekly")) {
    out.push({
      key: `goal-achieved:${g.id}`,
      title: `${g.timeframe === "quarterly" ? "Quarterly" : "Monthly"} goal achieved: ${g.title}`,
      description: g.target_value != null ? `Target reached: ${g.current_value ?? 0} / ${g.target_value} ${g.target_unit ?? ""}`.trim() : `You achieved your ${g.timeframe} goal.`,
      category: "Milestone",
      venture_id: g.venture_id,
      project_id: null,
    });
  }

  // Completion streak: consecutive days (ending today or yesterday) with ≥1 completed task.
  const days = new Set(done.map((t) => dateOf(t.completed_at)).filter(Boolean) as string[]);
  let cursor = days.has(today()) ? today() : addDays(today(), -1);
  let streak = 0;
  while (days.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  for (const n of STREAKS) {
    if (streak >= n) {
      out.push({
        key: `streak:${n}`,
        title: `${n}-day execution streak`,
        description: `You completed at least one task every day for ${n} days in a row.`,
        category: "Consistency",
        venture_id: null,
        project_id: null,
      });
    }
  }

  const taken = new Set([...wins.map((w) => w.suggestion_key).filter(Boolean), ...dismissed]);
  return out.filter((s) => !taken.has(s.key));
}
