// SAMPLE DATA — used only in Preview mode (no Supabase, nothing saved).
// It is never written to your database.
import { DEFAULT_VENTURES } from "./defaults";
import { addDays, today } from "./dates";
import type { Data } from "./store";
import type { Task, Timeframe } from "./types";

export function buildSampleData(): Data {
  const now = new Date().toISOString();
  const t0 = today();
  const id = () => crypto.randomUUID();

  const ventures = DEFAULT_VENTURES.map((v, i) => ({
    id: id(),
    slug: v.slug,
    name: v.name,
    description: v.description,
    color: v.color,
    icon: v.icon,
    sort_order: i,
    archived_at: null,
    created_at: now,
  }));
  const pillars = DEFAULT_VENTURES.flatMap((v, vi) =>
    v.pillars.map((p, i) => ({
      id: id(),
      venture_id: ventures[vi].id,
      name: p.name,
      description: p.description ?? null,
      sort_order: i,
      archived_at: null,
      created_at: now,
    })),
  );
  const links = DEFAULT_VENTURES.flatMap((v, vi) =>
    (v.links ?? []).map((l, i) => ({
      id: id(),
      venture_id: ventures[vi].id,
      label: l.label,
      url: l.url,
      sort_order: i,
      created_at: now,
    })),
  );

  const pillarOf = (vi: number, pi: number) => pillars.filter((p) => p.venture_id === ventures[vi].id)[pi].id;

  const projects = [
    {
      id: id(), venture_id: ventures[0].id, pillar_id: pillarOf(0, 2), name: "Lead-routing automation demo",
      description: "A working demo for the portfolio.", status: "active" as const, priority: "high" as const,
      start_date: addDays(t0, -10), target_date: addDays(t0, 14), completed_at: null, notes: null,
      progress_override: null, progress_override_reason: null, archived_at: null, created_at: now,
    },
    {
      id: id(), venture_id: ventures[2].id, pillar_id: pillarOf(2, 1), name: "Community launch",
      description: null, status: "active" as const, priority: "medium" as const,
      start_date: addDays(t0, -20), target_date: addDays(t0, 30), completed_at: null, notes: null,
      progress_override: null, progress_override_reason: null, archived_at: null, created_at: now,
    },
  ];

  const mk = (vi: number, pi: number, title: string, due: number, done = false, timeframe: Timeframe = "daily", extra: Partial<Task> = {}): Task => ({
    id: id(), venture_id: ventures[vi].id, pillar_id: pillarOf(vi, pi), project_id: null, goal_id: null,
    title, description: null, priority: "medium", status: done ? "done" : "todo",
    due_date: addDays(t0, due), timeframe, is_recurring: false, recurrence: null, recurrence_root_id: null,
    carried_over_count: 0, completed_at: done ? new Date(Date.now() + due * 86_400_000).toISOString() : null,
    archived_at: null, created_at: now, ...extra,
  });

  const tasks: Task[] = [
    mk(0, 0, "Publish LinkedIn post on CRM hygiene", 0, false, "daily", { priority: "high", is_recurring: true, recurrence: "weekly" }),
    mk(0, 1, "Send 5 personalised outreach messages", 0),
    mk(0, 2, "Build Zapier lead-routing flow", 2, false, "weekly", { project_id: projects[0].id }),
    mk(0, 3, "Draft case study outline", -2, true, "weekly", { project_id: projects[0].id }),
    mk(0, 4, "Finish n8n advanced course module", -1, true),
    mk(1, 0, "Plan December content calendar", 0, true),
    mk(1, 3, "Finalise product packaging samples", 5, false, "monthly"),
    mk(1, 4, "Follow up with 3 retail leads", -3),
    mk(2, 1, "Host weekly community Q&A", 1, false, "weekly", { project_id: projects[1].id }),
    mk(2, 2, "Wireframe job board MVP", 9, false, "monthly", { project_id: projects[1].id }),
    mk(2, 0, "Write newsletter #12", -1, true),
    mk(3, 0, "Complete PLC programming lesson", 0),
    mk(3, 1, "Research load-shedding solar backup options", -4, true),
    mk(3, 3, "Apply to graduate engineer role", 3, false, "weekly"),
  ];

  const wins = [
    {
      id: id(), venture_id: ventures[0].id, project_id: null, title: "First discovery call booked",
      category: "Client & revenue", achieved_on: addDays(t0, -12), description: "A warm lead from LinkedIn booked a call.",
      financial_value: null, attachment_path: null, suggestion_key: null, created_at: now,
    },
    {
      id: id(), venture_id: ventures[2].id, project_id: null, title: "First 50 community members",
      category: "Audience & community", achieved_on: addDays(t0, -30), description: null,
      financial_value: null, attachment_path: null, suggestion_key: null, created_at: now,
    },
  ];

  return {
    ventures, pillars, tasks, projects, milestones: [], ideas: [], wins, links,
    quotes: [
      { id: id(), text: "Small deeds done are better than great deeds planned.", author: "Peter Marshall" },
      { id: id(), text: "Progress, not perfection.", author: "Unknown" },
      { id: id(), text: "Little by little, one travels far.", author: "J.R.R. Tolkien" },
    ],
    dismissed: [],
  };
}
