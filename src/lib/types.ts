// Row shapes mirroring supabase/migrations/*.sql. Dates are ISO strings:
// `date` columns are "YYYY-MM-DD", `timestamptz` columns are full ISO timestamps.

export type Priority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "todo" | "in_progress" | "done";
export type Timeframe = "daily" | "weekly" | "monthly" | "quarterly";
export type ProjectStatus = "planned" | "active" | "on_hold" | "completed";
export type VentureColor = "sage" | "blush" | "lavender" | "honey" | "sky" | "clay";
export const VENTURE_COLORS: { id: VentureColor; label: string }[] = [
  { id: "sage", label: "Sage" }, { id: "blush", label: "Blush" }, { id: "lavender", label: "Lavender" },
  { id: "honey", label: "Honey" }, { id: "sky", label: "Sky" }, { id: "clay", label: "Clay" },
];

export interface Venture {
  id: string;
  user_id?: string;
  slug: string;
  name: string;
  description: string | null;
  color: VentureColor;
  icon: string;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
}

export interface Pillar {
  id: string;
  user_id?: string;
  venture_id: string;
  name: string;
  description: string | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  user_id?: string;
  venture_id: string;
  pillar_id: string | null;
  project_id: string | null;
  goal_id: string | null;
  title: string;
  description: string | null;
  priority: Priority;
  status: TaskStatus;
  due_date: string | null;
  timeframe: Timeframe;
  is_recurring: boolean;
  recurrence: Timeframe | null;
  recurrence_root_id: string | null;
  carried_over_count: number;
  completed_at: string | null;
  archived_at: string | null;
  created_at: string;
}

export interface Project {
  id: string;
  user_id?: string;
  venture_id: string;
  pillar_id: string | null;
  name: string;
  description: string | null;
  status: ProjectStatus;
  priority: Priority;
  start_date: string | null;
  target_date: string | null;
  completed_at: string | null;
  notes: string | null;
  progress_override: number | null;
  progress_override_reason: string | null;
  archived_at: string | null;
  created_at: string;
}

export interface Milestone {
  id: string;
  user_id?: string;
  project_id: string;
  title: string;
  due_date: string | null;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
}

export type MetricKind = "activity" | "outcome";
export type MetricCategory = "revenue" | "expense" | "leads" | "customers" | "audience" | "engagement" | "partnerships" | "projects" | "time" | "other";
export type MetricAggregation = "sum" | "latest";

export interface Metric {
  id: string;
  user_id?: string;
  venture_id: string;
  name: string;
  unit: string | null;
  kind: MetricKind;
  category: MetricCategory;
  aggregation: MetricAggregation;
  target_value: number | null;
  target_period: GoalTimeframe | null;
  sort_order: number;
  archived_at: string | null;
  created_at: string;
}

export interface MetricEntry {
  id: string;
  user_id?: string;
  metric_id: string;
  value: number;
  entry_date: string;
  note: string | null;
  created_at: string;
}

export type Decision = "continue" | "adjust" | "pause" | "stop";

export interface QuarterlyReview {
  id: string;
  user_id?: string;
  venture_id: string;
  year: number;
  quarter: number;
  objectives_achieved: string | null;
  evidence_of_demand: string | null;
  experiments: string | null;
  what_worked: string | null;
  what_failed: string | null;
  lessons: string | null;
  next_priorities: string | null;
  decision: Decision | null;
  decision_reason: string | null;
  created_at: string;
}

export interface UserSettings {
  currency: string;
}

export const METRIC_CATEGORIES: { id: MetricCategory; label: string; kind: MetricKind; aggregation: MetricAggregation }[] = [
  { id: "revenue", label: "Revenue", kind: "outcome", aggregation: "sum" },
  { id: "expense", label: "Expenses", kind: "outcome", aggregation: "sum" },
  { id: "customers", label: "Customers / clients", kind: "outcome", aggregation: "latest" },
  { id: "leads", label: "Leads", kind: "outcome", aggregation: "sum" },
  { id: "audience", label: "Audience / subscribers", kind: "outcome", aggregation: "latest" },
  { id: "engagement", label: "Engagement", kind: "outcome", aggregation: "sum" },
  { id: "partnerships", label: "Partnerships", kind: "outcome", aggregation: "latest" },
  { id: "projects", label: "Projects completed", kind: "activity", aggregation: "sum" },
  { id: "time", label: "Time invested", kind: "activity", aggregation: "sum" },
  { id: "other", label: "Other", kind: "activity", aggregation: "sum" },
];

export const DECISIONS: { id: Decision; label: string; hint: string }[] = [
  { id: "continue", label: "Continue", hint: "Keep going as planned" },
  { id: "adjust", label: "Adjust", hint: "Keep going, change the approach" },
  { id: "pause", label: "Pause", hint: "Stop investing time for now" },
  { id: "stop", label: "Stop", hint: "Close this venture down" },
];

export type GoalTimeframe ="weekly" | "monthly" | "quarterly";
export type GoalStatus = "active" | "achieved" | "missed" | "dropped";

export interface Goal {
  id: string;
  user_id?: string;
  venture_id: string | null;
  pillar_id: string | null;
  parent_goal_id: string | null;
  title: string;
  description: string | null;
  timeframe: GoalTimeframe;
  period_start: string;
  period_end: string;
  target_value: number | null;
  target_unit: string | null;
  current_value: number | null;
  status: GoalStatus;
  archived_at: string | null;
  created_at: string;
}

export interface WeeklyReview {
  id: string;
  user_id?: string;
  week_start: string;
  priorities: string | null;
  highlights: string | null;
  challenges: string | null;
  next_week: string | null;
  created_at: string;
}

export const GOAL_TIMEFRAMES: GoalTimeframe[] = ["weekly", "monthly", "quarterly"];

export interface Idea {
  id: string;
  user_id?: string;
  venture_id: string | null;
  title: string;
  notes: string | null;
  status: "new" | "exploring" | "adopted" | "parked";
  archived_at: string | null;
  created_at: string;
}

export interface Win {
  id: string;
  user_id?: string;
  venture_id: string | null;
  project_id: string | null;
  title: string;
  category: string;
  achieved_on: string;
  description: string | null;
  financial_value: number | null;
  attachment_path: string | null;
  suggestion_key: string | null;
  created_at: string;
}

export interface LinkItem {
  id: string;
  user_id?: string;
  venture_id: string | null;
  label: string;
  url: string;
  sort_order: number;
  created_at: string;
}

export interface Quote {
  id: string;
  user_id?: string | null;
  text: string;
  author: string | null;
}

export interface DismissedSuggestion {
  user_id?: string;
  suggestion_key: string;
  dismissed_at: string;
}

export const PRIORITIES: Priority[] = ["urgent", "high", "medium", "low"];
export const TIMEFRAMES: Timeframe[] = ["daily", "weekly", "monthly", "quarterly"];
export const PROJECT_STATUSES: ProjectStatus[] = ["planned", "active", "on_hold", "completed"];

export const WIN_CATEGORIES = [
  "Client & revenue",
  "Launch",
  "Partnership",
  "Audience & community",
  "Consistency",
  "Skill & learning",
  "Project delivered",
  "Career",
  "Breakthrough",
  "Milestone",
] as const;
