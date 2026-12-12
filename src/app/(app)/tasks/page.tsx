"use client";

import { Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowRightCircle, Plus, RotateCcw } from "lucide-react";
import { useStore } from "@/lib/store";
import { useForms } from "@/components/forms";
import { TaskItem } from "@/components/TaskItem";
import { PlanningTabs } from "@/components/PlanningTabs";
import { Button, Card, EmptyState, PageHeader, ProgressBar, Select, cn } from "@/components/ui";
import { addDays, formatShort, periodFor, today } from "@/lib/dates";
import { isActive, isOverdue, taskProgress } from "@/lib/progress";
import { TIMEFRAMES, type Task, type Timeframe } from "@/lib/types";

const LEVEL_LABEL: Record<Timeframe, string> = { daily: "Today", weekly: "This week", monthly: "This month", quarterly: "This quarter" };

type View ="open" | "overdue" | "done" | "archived";
const VIEWS: { id: View; label: string }[] = [
  { id: "open", label: "Open" },
  { id: "overdue", label: "Overdue" },
  { id: "done", label: "Completed" },
  { id: "archived", label: "Archived" },
];

function TasksInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { data, update, carryOver, notify } = useStore();
  const { openTask } = useForms();
  const view = (params.get("view") as View) || "open";
  const [venture, setVenture] = useState("");
  const [timeframe, setTimeframe] = useState<"" | Timeframe>("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const t0 = today();
  const ventures = data.ventures.filter(isActive).sort((a, b) => a.sort_order - b.sort_order);

  const setView = (v: View) => {
    setSelected(new Set());
    router.replace(v === "open" ? "/tasks" : `/tasks?view=${v}`);
  };

  const filtered = useMemo(() => {
    const base = data.tasks.filter((t) => (!venture || t.venture_id === venture) && (!timeframe || t.timeframe === timeframe));
    switch (view) {
      case "open": return base.filter((t) => isActive(t) && t.status !== "done");
      case "overdue": return base.filter((t) => isOverdue(t, t0));
      case "done": return base.filter((t) => isActive(t) && t.status === "done");
      case "archived": return base.filter((t) => !isActive(t));
    }
  }, [data.tasks, venture, timeframe, view, t0]);

  const sorted = [...filtered].sort((a, b) =>
    view === "done" ? (b.completed_at ?? "").localeCompare(a.completed_at ?? "") : (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));

  // Group open tasks by due bucket for easier planning.
  const groups: { label: string; tasks: Task[] }[] = useMemo(() => {
    if (view !== "open") return [{ label: "", tasks: sorted }];
    const week = periodFor("weekly", t0);
    const buckets: Record<string, Task[]> = { Overdue: [], Today: [], "This week": [], Later: [], "No date": [] };
    for (const t of sorted) {
      if (!t.due_date) buckets["No date"].push(t);
      else if (t.due_date < t0) buckets.Overdue.push(t);
      else if (t.due_date === t0) buckets.Today.push(t);
      else if (t.due_date <= week.end) buckets["This week"].push(t);
      else buckets.Later.push(t);
    }
    return Object.entries(buckets).filter(([, v]) => v.length).map(([label, tasks]) => ({ label, tasks }));
  }, [sorted, view, t0]);

  const overdueCount = data.tasks.filter((t) => isOverdue(t, t0)).length;
  const scopeProgress = taskProgress(data.tasks.filter((t) => (!venture || t.venture_id === venture) && (!timeframe || t.timeframe === timeframe)));

  // Period progress per planning level (current day / week / month / quarter).
  const levels = TIMEFRAMES.map((tf) => {
    const p = periodFor(tf, t0);
    const inLevel = data.tasks.filter((t) => isActive(t) && t.timeframe === tf && t.due_date && t.due_date >= p.start && t.due_date <= p.end && (!venture || t.venture_id === venture));
    return { tf, p, progress: taskProgress(inLevel) };
  });

  const toggleSel = (id: string) => setSelected((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <div className="grid gap-6">
      <PageHeader title="Tasks & Planning" subtitle="Everything across your ventures, in one place."
        actions={<Button onClick={() => openTask({ defaults: { venture_id: venture || undefined, timeframe: timeframe || undefined } })}><Plus size={16} /> New task</Button>} />
      <PlanningTabs />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {levels.map(({ tf, p, progress }) => (
          <Card key={tf} className="p-4">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-sm font-semibold">{LEVEL_LABEL[tf]}</span>
              <span className="text-[11px] text-muted">{tf === "daily" ? formatShort(p.start) : `${formatShort(p.start)}–${formatShort(p.end)}`}</span>
            </div>
            <ProgressBar progress={progress} color="sage" size="sm" label={`${tf} tasks`} />
          </Card>
        ))}
      </div>

      <Card className="grid gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap gap-1 rounded-full bg-cream p-1">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" onClick={() => setView(v.id)}
                className={cn("rounded-full px-3.5 py-1.5 text-sm transition-colors", view === v.id ? "bg-ivory font-medium shadow-[var(--shadow-soft)]" : "text-muted hover:text-charcoal")}>
                {v.label}{v.id === "overdue" && overdueCount > 0 && <span className="ml-1.5 rounded-full bg-blush-200 px-1.5 text-xs text-blush-700">{overdueCount}</span>}
              </button>
            ))}
          </div>
          <div className="ml-auto flex flex-wrap gap-2">
            <Select aria-label="Filter by venture" className="w-auto!" value={venture} onChange={(e) => setVenture(e.target.value)}>
              <option value="">All ventures</option>
              {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </Select>
            <Select aria-label="Filter by timeframe" className="w-auto!" value={timeframe} onChange={(e) => setTimeframe(e.target.value as Timeframe | "")}>
              <option value="">All timeframes</option>
              {TIMEFRAMES.map((t) => <option key={t} value={t}>{t[0].toUpperCase() + t.slice(1)}</option>)}
            </Select>
          </div>
        </div>
        <ProgressBar progress={scopeProgress} color="lavender" size="sm" label="Overall completion for this filter" />

        {view === "overdue" && filtered.length > 0 && (
          <div className="flex flex-col gap-3 rounded-2xl bg-blush-50 p-3 sm:flex-row sm:items-center">
            <div className="flex flex-1 items-center gap-2 text-sm text-blush-700">
              <AlertTriangle size={16} />
              {selected.size ? `${selected.size} selected` : "Select tasks to carry into a new planning period, or carry them all."}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => setSelected(selected.size === filtered.length ? new Set() : new Set(filtered.map((t) => t.id)))}>
                {selected.size === filtered.length ? "Clear" : "Select all"}
              </Button>
              <Button size="sm" disabled={!selected.size} onClick={() => { void carryOver([...selected], t0); setSelected(new Set()); }}>
                <ArrowRightCircle size={15} /> To today
              </Button>
              <Button size="sm" variant="secondary" disabled={!selected.size} onClick={() => { void carryOver([...selected], periodFor("weekly", addDays(t0, 7)).start); setSelected(new Set()); }}>
                To next week
              </Button>
            </div>
          </div>
        )}

        {sorted.length === 0 ? (
          <EmptyState title={view === "overdue" ? "Nothing overdue — beautifully on track" : view === "archived" ? "No archived tasks" : view === "done" ? "No completed tasks yet" : "No open tasks"} />
        ) : (
          groups.map((g) => (
            <div key={g.label || "all"}>
              {g.label && <h3 className={cn("mb-1 px-2 font-sans text-xs font-semibold uppercase tracking-[0.14em]", g.label === "Overdue" ? "text-blush-700" : "text-muted")}>{g.label}</h3>}
              <ul className="-mx-2">
                {g.tasks.map((t) => (
                  <TaskItem key={t.id} task={t}
                    leading={view === "overdue" && (
                      <input type="checkbox" aria-label={`Select ${t.title}`} className="h-4 w-4 accent-blush-600" checked={selected.has(t.id)} onChange={() => toggleSel(t.id)} />
                    )}
                    trailing={view === "archived" && (
                      <Button size="sm" variant="ghost" onClick={async () => { if (await update("tasks", t.id, { archived_at: null })) notify("success", "Task restored"); }}>
                        <RotateCcw size={14} /> Restore
                      </Button>
                    )}
                  />
                ))}
              </ul>
            </div>
          ))
        )}
      </Card>
    </div>
  );
}

export default function TasksPage() {
  return <Suspense><TasksInner /></Suspense>;
}
