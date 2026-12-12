// SAMPLE DATA — used only in Preview mode (no Supabase, nothing saved).
// It is never written to your database.
import { DEFAULT_VENTURES } from "./defaults";
import { addDays, addMonths, periodFor, startOfMonth, today } from "./dates";
import { templatesFor } from "./metrics";
import type { Data } from "./store";
import type { Goal, Metric, MetricEntry, Milestone, QuarterlyReview, Task, Timeframe } from "./types";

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

  const q = periodFor("quarterly", t0);
  const m = periodFor("monthly", t0);
  const w = periodFor("weekly", t0);
  const goal = (g: Partial<Goal> & Pick<Goal, "title" | "timeframe">): Goal => {
    const p = g.timeframe === "quarterly" ? q : g.timeframe === "monthly" ? m : w;
    return {
      id: id(), venture_id: null, pillar_id: null, parent_goal_id: null, description: null,
      period_start: p.start, period_end: p.end, target_value: null, target_unit: null, current_value: null,
      status: "active", archived_at: null, created_at: now, ...g,
    };
  };
  const gQ = goal({ title: "Land first paying automation client", timeframe: "quarterly", venture_id: ventures[0].id, target_value: 1, target_unit: "client", current_value: 0 });
  const gM = goal({ title: "Book 4 discovery calls", timeframe: "monthly", venture_id: ventures[0].id, parent_goal_id: gQ.id, target_value: 4, target_unit: "calls", current_value: 1 });
  const gW = goal({ title: "Ship the lead-routing demo", timeframe: "weekly", venture_id: ventures[0].id, parent_goal_id: gM.id });
  const gQ2 = goal({ title: "Grow Remote Hunt community to 200 members", timeframe: "quarterly", venture_id: ventures[2].id, target_value: 200, target_unit: "members", current_value: 120 });
  const goals = [gQ, gM, gW, gQ2];

  const milestones: Milestone[] = [
    { id: id(), project_id: projects[0].id, title: "Flow mapped", due_date: addDays(t0, -5), completed_at: now, sort_order: 0, created_at: now },
    { id: id(), project_id: projects[0].id, title: "Demo recorded", due_date: addDays(t0, 6), completed_at: null, sort_order: 1, created_at: now },
    { id: id(), project_id: projects[1].id, title: "First 100 members", due_date: addDays(t0, 10), completed_at: null, sort_order: 0, created_at: now },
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
    mk(0, 2, "Build Zapier lead-routing flow", 2, false, "weekly", { project_id: projects[0].id, goal_id: gW.id }),
    mk(0, 3, "Draft case study outline", -2, true, "weekly", { project_id: projects[0].id, goal_id: gW.id }),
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

  // Metrics: the suggested set per venture, with six months of sample history.
  const metrics: Metric[] = ventures.flatMap((v) => templatesFor(v.slug).map((t, i) => ({
    id: id(), venture_id: v.id, name: t.name, unit: t.unit, kind: t.kind, category: t.category, aggregation: t.aggregation,
    target_value: t.category === "revenue" ? 1500 : null, target_period: t.category === "revenue" ? "monthly" as const : null,
    sort_order: i, archived_at: null, created_at: now,
  })));
  const growth: Record<string, number[]> = {
    Revenue: [0, 0, 250, 400, 900, 1200], Expenses: [60, 80, 120, 150, 140, 180], "Time invested": [30, 42, 38, 51, 47, 55],
    "Paying clients": [0, 0, 1, 1, 2, 3], "LinkedIn followers": [420, 510, 640, 790, 950, 1120], "Leads generated": [2, 4, 5, 9, 8, 12],
    "Discovery calls": [0, 1, 2, 3, 2, 4], Customers: [5, 9, 14, 18, 25, 31], "Social followers": [300, 380, 460, 600, 720, 850],
    Subscribers: [60, 85, 120, 160, 190, 240], "Community members": [40, 55, 70, 90, 105, 120], "Applications sent": [3, 5, 4, 6, 8, 5],
    Interviews: [0, 0, 1, 0, 1, 2], "Companies contacted": [4, 6, 8, 5, 9, 7],
  };
  const vScale: Record<string, number> = { revops: 1, tgs: 0.6, "remote-hunt": 0.35, "ee-career": 1 };
  const metric_entries: MetricEntry[] = metrics.flatMap((m) => {
    const series = growth[m.name];
    if (!series) return [];
    const slug = ventures.find((v) => v.id === m.venture_id)!.slug;
    const scale = m.category === "revenue" || m.category === "expense" ? vScale[slug] ?? 1 : 1;
    return series.map((val, i) => ({
      id: id(), metric_id: m.id, value: Math.round(val * scale), note: null, created_at: now,
      entry_date: addDays(startOfMonth(addMonths(t0, i - 5)), 4),
    })).filter((e) => e.entry_date <= t0);
  });
  const prevQ = periodFor("quarterly", addMonths(q.start, -1));
  const quarterly_reviews: QuarterlyReview[] = [{
    id: id(), venture_id: ventures[0].id, year: Number(prevQ.start.slice(0, 4)), quarter: Math.floor(Number(prevQ.start.slice(5, 7)) / 3) + 1,
    objectives_achieved: "Published consistently on LinkedIn; first automation demo built.", evidence_of_demand: "Two inbound enquiries after the CRM post.",
    experiments: "Weekly carousel posts; cold outreach to agencies.", what_worked: "Educational posts drove most profile views.",
    what_failed: "Cold outreach to agencies had no replies.", lessons: "Lead with case studies, not services.",
    next_priorities: "Land first paying client; publish one case study.", decision: "continue", decision_reason: "Clear early demand signals.", created_at: now,
  }];

  return {
    ventures, pillars, tasks, projects, milestones, goals, weekly_reviews: [], metrics, metric_entries, quarterly_reviews, settings: { currency: "USD" }, ideas: [], wins, links,
    quotes: [
      { id: id(), text: "Small deeds done are better than great deeds planned.", author: "Peter Marshall" },
      { id: id(), text: "Progress, not perfection.", author: "Unknown" },
      { id: id(), text: "Little by little, one travels far.", author: "J.R.R. Tolkien" },
    ],
    dismissed: [],
  };
}
