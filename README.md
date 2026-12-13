# 2027 Ventures HQ

A personal business operating system for executing, tracking and celebrating progress across
RevOps & AI Automation, TGS, Remote Hunt and an Electrical Engineering career.

- **Setup (your steps):** [docs/SETUP.md](docs/SETUP.md)
- **Plan & phases:** [docs/IMPLEMENTATION_PLAN.md](docs/IMPLEMENTATION_PLAN.md)
- **Database schema:** [docs/SCHEMA.md](docs/SCHEMA.md)
- **Put it online (GitHub + Netlify):** [docs/DEPLOY.md](docs/DEPLOY.md)

## Commands

```powershell
npm install        # first time only
npm run dev        # http://localhost:3000
npm run typecheck  # TypeScript check
npm run build      # production build
```

## Code map

| Path | What it is |
|---|---|
| `src/app/(app)/` | Signed-in pages: dashboard, ventures/[slug], tasks, wins, settings |
| `src/app/login/` | Sign-in page (+ Preview mode entry) |
| `src/components/ui.tsx` | Design system primitives (buttons, cards, fields, progress bars, modal) |
| `src/components/forms.tsx` | Task / win / project / idea forms, opened anywhere via `useForms()` |
| `src/lib/store.tsx` | Data loading, optimistic saves, recurring tasks, carry-forward, win suggestions |
| `src/lib/progress.ts` | All progress calculations (completed ÷ total) |
| `src/lib/defaults.ts` | Starting ventures & pillars, created once on first sign-in |
| `src/app/globals.css` | Colour, type and shadow tokens |
| `supabase/migrations/` | Database schema, security policies and built-in quotes |
