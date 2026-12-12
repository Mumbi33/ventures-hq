"use client";

import Link from "next/link";
import { useState } from "react";
import { Flag, FolderKanban, Plus } from "lucide-react";
import { useStore } from "@/lib/store";
import { useForms } from "@/components/forms";
import { PlanningTabs } from "@/components/PlanningTabs";
import { Badge, Button, Card, EmptyState, PageHeader, PRIORITY_TONE, ProgressBar, Select, cn, themeOf } from "@/components/ui";
import { formatShort, relativeDue, today } from "@/lib/dates";
import { isActive, projectProgress } from "@/lib/progress";
import { PROJECT_STATUSES, type ProjectStatus } from "@/lib/types";

const STATUS_LABEL: Record<ProjectStatus, string> = { planned: "Planned", active: "Active", on_hold: "On hold", completed: "Completed" };
const STATUS_TONE = { planned: "neutral", active: "lavender", on_hold: "honey", completed: "sage" } as const;

export default function ProjectsPage() {
  const { data } = useStore();
  const { openProject } = useForms();
  const [venture, setVenture] = useState("");
  const [showArchived, setShowArchived] = useState(false);
  const ventures = data.ventures.filter(isActive).sort((a, b) => a.sort_order - b.sort_order);
  const projects = data.projects.filter((p) => (showArchived ? !isActive(p) : isActive(p)) && (!venture || p.venture_id === venture));
  const t0 = today();

  return (
    <div className="grid gap-6">
      <PageHeader title="Tasks & Planning" subtitle="Projects across your ventures, with milestones and progress."
        actions={<Button onClick={() => openProject({ defaults: { venture_id: venture || undefined } })}><Plus size={16} /> New project</Button>} />
      <PlanningTabs />

      <div className="flex flex-wrap items-center gap-2">
        <Select aria-label="Filter by venture" className="w-auto!" value={venture} onChange={(e) => setVenture(e.target.value)}>
          <option value="">All ventures</option>
          {ventures.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </Select>
        <label className="ml-auto flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" className="h-4 w-4 accent-sage-600" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} /> Show archived
        </label>
      </div>

      {projects.length === 0 ? (
        <EmptyState icon={<FolderKanban size={30} />} title={showArchived ? "No archived projects" : "No projects yet"}
          action={!showArchived && <Button onClick={() => openProject({ defaults: { venture_id: venture || undefined } })}><Plus size={16} /> Create a project</Button>} />
      ) : (
        PROJECT_STATUSES.map((status) => {
          const group = projects.filter((p) => p.status === status).sort((a, b) => (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999"));
          if (!group.length) return null;
          return (
            <section key={status}>
              <h2 className="mb-3 text-xl font-semibold">{STATUS_LABEL[status]} <span className="text-base font-normal text-muted">({group.length})</span></h2>
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {group.map((p) => {
                  const v = data.ventures.find((x) => x.id === p.venture_id);
                  const prog = projectProgress(p, data.tasks, data.milestones);
                  const nextMs = data.milestones.filter((m) => m.project_id === p.id && !m.completed_at).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"))[0];
                  const late = p.status !== "completed" && p.target_date && p.target_date < t0;
                  return (
                    <Link key={p.id} href={`/projects/${p.id}`} className="group">
                      <Card className="h-full transition-shadow group-hover:shadow-[var(--shadow-lift)]">
                        <div className="mb-1 flex items-center gap-2 text-xs text-muted">
                          <span className={cn("h-2 w-2 rounded-full", themeOf(v?.color).dot)} />{v?.name}
                        </div>
                        <h3 className="text-lg font-semibold leading-tight">{p.name}</h3>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          <Badge tone={STATUS_TONE[p.status]}>{STATUS_LABEL[p.status]}</Badge>
                          {p.priority !== "medium" && <Badge tone={PRIORITY_TONE[p.priority]}>{p.priority}</Badge>}
                          {p.target_date && <Badge tone={late ? "blush" : "neutral"}>{late ? relativeDue(p.target_date).replace("days overdue", "days late") : `Due ${formatShort(p.target_date)}`}</Badge>}
                        </div>
                        <div className="mt-4"><ProgressBar progress={prog} color={v?.color} size="sm" label={prog.overridden ? "Manually adjusted" : "Tasks & milestones"} /></div>
                        {nextMs && <p className="mt-3 truncate text-xs text-muted"><Flag size={11} className="mr-1 inline" />Next: {nextMs.title}{nextMs.due_date && ` · ${formatShort(nextMs.due_date)}`}</p>}
                      </Card>
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
