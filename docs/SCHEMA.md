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
| `milestones` | Measurable checkpoints in a project | Counted in project progress. *(UI in Phase 2)* |
| `goals` | Weekly/monthly/quarterly objectives | `period_start`/`period_end`, optional numeric target, `parent_goal_id` for linking levels. *(UI in Phase 2)* |
| `ideas` | Quick-captured ideas | Status new/exploring/adopted/parked. |
| `metrics` | Metric definitions per venture | `kind` separates **activity** (effort) from **outcome** (traction). *(UI in Phase 3)* |
| `metric_entries` | Dated values for a metric | Full history preserved for month/quarter comparisons. *(UI in Phase 3)* |
| `wins` | Achievements | `suggestion_key` (unique per user) is set when a win came from an automatic suggestion, so the same milestone can never create two wins. |
| `dismissed_suggestions` | Suggestions you said no to | Stops them reappearing. |
| `weekly_reviews` | Weekly reflection | One per week. *(UI in Phase 2)* |
| `quarterly_reviews` | Viability review per venture | `decision` continue/adjust/pause/stop is entered by you, never automatically. *(UI in Phase 3)* |
| `links` | Quick links per venture | e.g. LinkedIn. |
| `quotes` | Daily quotes | Built-in + your own. |

## How progress is calculated

All execution progress = **completed items ÷ total items** (archived items excluded):

- **Pillar:** tasks in that pillar.
- **Venture:** all tasks in that venture.
- **Project:** its tasks + its milestones.
- **Today / week / month / quarter:** tasks with that timeframe whose due date falls in the current period.

When nothing exists yet, the app shows "No tasks yet" rather than a misleading 0%.
Business traction (revenue, customers, audience) is tracked separately in metrics.
