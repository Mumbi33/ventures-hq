-- Phase 3: business metrics and settings. Additive only; changes no existing data.

-- How a metric's entries combine within a period:
--   'sum'    = add them up (revenue, expenses, leads, hours invested…)
--   'latest' = the most recent value (subscribers, followers, total paying clients…)
alter table public.metrics
  add column if not exists aggregation text not null default 'sum'
  check (aggregation in ('sum', 'latest'));

-- Personal preferences (one row per user).
create table if not exists public.user_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  currency text not null default 'USD',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;
drop policy if exists "own rows" on public.user_settings;
create policy "own rows" on public.user_settings for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
