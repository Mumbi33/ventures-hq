# 2027 Ventures HQ — Implementation plan

## Architecture in plain language

- **Next.js + TypeScript + Tailwind** for the app itself.
- **Supabase** stores your data and handles sign-in. Security is enforced *in the database*
  (Row Level Security), so even if someone found the app's address, they couldn't read your data.
- The app loads your whole workspace once after sign-in and keeps it in memory. Every change
  shows on screen instantly (progress bars move the moment you tick a task), then saves to
  Supabase in the background. If a save fails, the change is undone and you see an error.
- **Preview mode** (sample data, saves nothing) lets you explore the design before connecting Supabase.

## Phases

| Phase | Scope | Status |
|---|---|---|
| **1** | Foundation, design system, navigation, Supabase connection, sign-in, full database schema + security, dashboard, venture pages, editable pillars, tasks (create/edit/complete/archive/recurring/carry-forward/filters), automatic progress, Wins & Milestones (timeline, attachments, auto-suggestions), basic projects & ideas, JSON export | ✅ Built |
| **2** | Day/week/month/quarter planning views with period navigation, goals at every level (linked tasks, roll-up into bigger goals, measurable targets, carry-forward), quarterly objectives on venture pages, project pages with milestones and reasoned progress override, weekly snapshot & weekly review | ✅ Built |
| **3** | Business metrics (configurable per venture), revenue/expense tracking, analytics charts, quarterly viability reviews with Continue/Adjust/Pause/Stop decision (always chosen by you), Analytics page separating activity from outcomes, currency setting | ✅ Built |
| **4** | Installable PWA, mobile refinement, reminders/notifications, CSV export & backups, deployment to Netlify (with GitHub) | ✅ Built: installable app with offline page, daily reminders, CSV export, full backup and add-only restore, security headers. Going online: follow `docs/DEPLOY.md` |

## External accounts

| Account | Needed for | When |
|---|---|---|
| Supabase | Database + sign-in | Now (Phase 1) — see `docs/SETUP.md` |
| GitHub | Storing the code, required by Netlify | Phase 4 |
| Netlify | Hosting the live app (chosen over Vercel, which some internet providers cannot reach) | Phase 4 |

## After Phase 4

- **Managing ventures** (`/ventures`, or “Manage” beside Ventures in the menu): add ventures with a
  starting point (service business, product/shop, audience/community, career, learning, something
  else) that suggests pillars and metrics you can tick; rename, recolour (six colours, chart-safe),
  change icon, reorder, archive (pause: hidden from active screens, nothing deleted) and restore.
  Permanent delete is only offered for archived ventures, needs the name typed to confirm, and the
  last active venture can't be archived, so the workspace is never empty (which would re-create the
  original four on next sign-in).
