# Database schema

Source of truth: `supabase/migrations/*.sql`. All tables live in the `public` schema.

## Security model

- Every user-owned table has a `user_id` column that defaults to the signed-in user (`auth.uid()`).
- Row Level Security is **on** for every table, with one policy: *a signed-in user can read and
  write only rows where `user_id` is their own id*.
- `quotes` rows with `user_id = null` are built-in quotes: readable by any signed-in user, editable by no one.
- Win attachments are stored in the private `win-attachments` storage bucket under `<user_id>/…`,
  and are only reachable by that user through short-lived signed links.

## Tables and relationships

```
ventures ─┬─< pillars
          ├─< projects ─┬─< milestones
          │             └─< tasks (project_id, optional)
          ├─< tasks ──── pillar_id, project_id, goal_id (all optional)
          ├─< goals ──── parent_goal_id (links weekly → monthly → quarterly)
          ├─< metrics ─< metric_entries
          ├─< wins ───── project_id (optional)
          ├─< ideas
          ├─< links
          └─< quarterly_reviews (one per venture per quarter)
weekly_reviews (one per week)      quotes      dismissed_suggestions
```

| Table | Purpose | Notes |
|---|---|---|
| `ventures` | Your ventures | `slug` unique per user (used in URLs). Archivable. |
| `pillars` | Growth pillars per venture | `sort_order` for reordering, `archived_at` for archiving. Never hard-deleted by the app. |
| `tasks` | Every task | `timeframe` = planning level (daily/weekly/monthly/quarterly). `status` todo/in_progress/done. Recurring tasks link to the first occurrence via `recurrence_root_id`; a unique index on (`recurrence_root_id`, `due_date`) prevents duplicate occurrences. `carried_over_count` records how often a task was carried forward. |
| `projects` | Projects | Progress is calculated from tasks + milestones. `progress_override` is only accepted with a `progress_override_reason` (database check constraint). |
| `milestones` | Measurable checkpoints in a project | Counted in project progress; reorderable. |
| `goals` | Weekly/monthly/quarterly objectives | `period_start`/`period_end`, `parent_goal_id` rolls a goal up into a bigger one. Optional `target_value` + `target_unit` + `current_value` record a measurable result, shown separately from task progress. |
| `ideas` | Quick-captured ideas | Status new/exploring/adopted/parked. |
| `metrics` | Metric definitions per venture | `kind` separates **activity** (effort) from **outcome** (traction). `category` (revenue, expense, customers, audience…) drives finance totals and growth charts. `aggregation`: `sum` adds entries within a period (revenue, hours); `latest` uses the most recent value (subscribers, total clients). Archiving keeps history. |
| `metric_entries` | Dated values for a metric | Full history preserved for month/quarter comparisons. Nothing is ever overwritten; each recording is a new row. |
| `wins` | Achievements | `suggestion_key` (unique per user) is set when a win came from an automatic suggestion, so the same milestone can never create two wins. |
| `dismissed_suggestions` | Suggestions you said no to | Stops them reappearing. |
| `weekly_reviews` | Weekly reflection | One per week (priorities, highlights, challenges, next week). |
| `quarterly_reviews` | Viability review per venture | `decision` continue/adjust/pause/stop is entered by you, never automatically. The evidence shown beside it (execution, revenue, profit, growth, wins) is calculated live, not stored. |
| `links` | Quick links per venture | e.g. LinkedIn. |
| `user_settings` | Your preferences (Phase 3) | One row: `currency` used to display money. Changing it does not convert values. |
| `quotes` | Daily quotes | Built-in + your own. |

## How progress is calculated

All execution progress = **completed items ÷ total items** (archived items excluded):

- **Pillar:** tasks in that pillar.
- **Venture:** all tasks in that venture.
- **Project:** its tasks + its milestones.
- **Today / week / month / quarter:** tasks with that timeframe whose due date falls in the current period.
- **Goal:** tasks linked to it + sub-goals that roll up into it (a sub-goal counts once achieved; dropped ones are excluded). A numeric target is shown as a separate "Result" bar.

When nothing exists yet, the app shows "No tasks yet" rather than a misleading 0%.
Business traction (revenue, customers, audience) is tracked separately in metrics.

**Finances:** for any period, revenue = sum of all revenue-category metrics, expenses = sum of expense-category metrics, profit = revenue − expenses. Shown per venture and across all ventures on Analytics.
