"use client";

import type { ReactNode } from "react";
import { Check, Repeat, CornerDownRight } from "lucide-react";
import { useStore } from "@/lib/store";
import { relativeDue, today } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { useForms } from "./forms";
import { Badge, PRIORITY_TONE, cn, themeOf } from "./ui";

export function TaskCheckbox({ task }: { task: Task }) {
  const { toggleTask } = useStore();
  const done = task.status === "done";
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={done ? `Mark “${task.title}” as not done` : `Mark “${task.title}” as done`}
      onClick={() => void toggleTask(task)}
      className={cn(
        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
        done ? "border-sage-600 bg-sage-600 text-ivory" : "border-sand-dark bg-ivory hover:border-sage-500",
      )}
    >
      {done && <Check size={14} strokeWidth={3} className="animate-pop" />}
    </button>
  );
}

export function TaskItem({ task, showVenture = true, showPillar = true, leading, trailing }: { task: Task; showVenture?: boolean; showPillar?: boolean; leading?: ReactNode; trailing?: ReactNode }) {
  const { data } = useStore();
  const { openTask } = useForms();
  const venture = data.ventures.find((v) => v.id === task.venture_id);
  const pillar = data.pillars.find((p) => p.id === task.pillar_id);
  const project = data.projects.find((p) => p.id === task.project_id);
  const done = task.status === "done";
  const overdue = !done && task.due_date && task.due_date < today();

  return (
    <li className="group flex items-start gap-3 rounded-xl px-2 py-2.5 hover:bg-cream">
      {leading && <div className="flex items-center self-center">{leading}</div>}
      <div className="pt-0.5"><TaskCheckbox task={task} /></div>
      <button type="button" onClick={() => openTask({ existing: task })} className="min-w-0 flex-1 text-left">
        <div className={cn("text-sm font-medium", done ? "text-faint line-through" : "text-charcoal")}>{task.title}</div>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
          {showVenture && venture && (
            <span className="inline-flex items-center gap-1">
              <span className={cn("h-2 w-2 rounded-full", themeOf(venture.color).dot)} />
              {venture.name}
            </span>
          )}
          {showPillar && pillar && <span>· {pillar.name}</span>}
          {project && <span className="inline-flex items-center gap-0.5">· <CornerDownRight size={11} />{project.name}</span>}
          {task.due_date && (
            <span className={cn(overdue && "font-medium text-blush-700")}>· {relativeDue(task.due_date)}</span>
          )}
          {task.is_recurring && <span className="inline-flex items-center gap-0.5">· <Repeat size={11} /> {task.recurrence}</span>}
          {task.carried_over_count > 0 && <span>· carried ×{task.carried_over_count}</span>}
        </div>
      </button>
      {!done && task.priority !== "medium" && <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>}
      {task.status === "in_progress" && <Badge tone="lavender">in progress</Badge>}
      {trailing}
    </li>
  );
}
