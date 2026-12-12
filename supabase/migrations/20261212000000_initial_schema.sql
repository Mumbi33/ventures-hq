-- 2027 Ventures HQ — initial schema
-- Every user-owned table carries user_id and is protected by Row Level Security:
-- a signed-in user can only read and change their own rows.
-- This migration only CREATES objects; it never drops or rewrites existing data.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Helper: keep updated_at current
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- Ventures
-- ---------------------------------------------------------------------------
create table if not exists public.ventures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  slug text not null,
  name text not null,
  description text,
  color text not null default 'sage',
  icon text not null default 'briefcase',
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, slug)
);

-- ---------------------------------------------------------------------------
-- Growth pillars (editable, reorderable, archivable — never hard-deleted by the app)
-- ---------------------------------------------------------------------------
create table if not exists public.pillars (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  name text not null,
  description text,
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists pillars_venture_idx on public.pillars (venture_id);

-- ---------------------------------------------------------------------------
-- Projects
-- Progress is calculated from milestones and tasks. A manual override is only
-- allowed together with a written reason (enforced by the check constraint).
-- ---------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  pillar_id uuid references public.pillars (id) on delete set null,
  name text not null,
  description text,
  status text not null default 'active'
    check (status in ('planned', 'active', 'on_hold', 'completed')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  start_date date,
  target_date date,
  completed_at timestamptz,
  notes text,
  progress_override int check (progress_override between 0 and 100),
  progress_override_reason text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint override_needs_reason check (
    progress_override is null or length(trim(coalesce(progress_override_reason, ''))) > 0
  )
);
create index if not exists projects_venture_idx on public.projects (venture_id);

create table if not exists public.milestones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  title text not null,
  due_date date,
  completed_at timestamptz,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists milestones_project_idx on public.milestones (project_id);

-- ---------------------------------------------------------------------------
-- Goals (weekly / monthly / quarterly objectives, linkable across levels)
-- ---------------------------------------------------------------------------
create table if not exists public.goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid references public.ventures (id) on delete cascade,
  pillar_id uuid references public.pillars (id) on delete set null,
  parent_goal_id uuid references public.goals (id) on delete set null,
  title text not null,
  description text,
  timeframe text not null check (timeframe in ('weekly', 'monthly', 'quarterly')),
  period_start date not null,
  period_end date not null,
  target_value numeric,
  target_unit text,
  status text not null default 'active' check (status in ('active', 'achieved', 'missed', 'dropped')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists goals_period_idx on public.goals (user_id, period_start);

-- ---------------------------------------------------------------------------
-- Tasks
-- Recurring tasks: when one is completed, the app creates the next occurrence
-- (recurrence_root_id links them; the unique index stops duplicates).
-- ---------------------------------------------------------------------------
create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  pillar_id uuid references public.pillars (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  goal_id uuid references public.goals (id) on delete set null,
  title text not null,
  description text,
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  status text not null default 'todo'
    check (status in ('todo', 'in_progress', 'done')),
  due_date date,
  timeframe text not null default 'daily'
    check (timeframe in ('daily', 'weekly', 'monthly', 'quarterly')),
  is_recurring boolean not null default false,
  recurrence text check (recurrence in ('daily', 'weekly', 'monthly', 'quarterly')),
  recurrence_root_id uuid references public.tasks (id) on delete set null,
  carried_over_count int not null default 0,
  completed_at timestamptz,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint recurring_needs_rule check (not is_recurring or recurrence is not null)
);
create index if not exists tasks_user_due_idx on public.tasks (user_id, due_date);
create index if not exists tasks_venture_idx on public.tasks (venture_id);
create unique index if not exists tasks_recurrence_unique
  on public.tasks (recurrence_root_id, due_date) where recurrence_root_id is not null;

-- ---------------------------------------------------------------------------
-- Ideas (quick capture)
-- ---------------------------------------------------------------------------
create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid references public.ventures (id) on delete cascade,
  title text not null,
  notes text,
  status text not null default 'new' check (status in ('new', 'exploring', 'adopted', 'parked')),
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Business metrics: definitions per venture + dated historical entries
-- kind separates activity metrics (effort) from outcome metrics (traction).
-- ---------------------------------------------------------------------------
create table if not exists public.metrics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  name text not null,
  unit text,
  kind text not null default 'outcome' check (kind in ('activity', 'outcome')),
  category text not null default 'other'
    check (category in ('revenue', 'expense', 'leads', 'customers', 'audience', 'engagement',
                        'partnerships', 'projects', 'time', 'other')),
  target_value numeric,
  target_period text check (target_period in ('weekly', 'monthly', 'quarterly')),
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.metric_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  metric_id uuid not null references public.metrics (id) on delete cascade,
  value numeric not null,
  entry_date date not null default current_date,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists metric_entries_metric_idx on public.metric_entries (metric_id, entry_date);

-- ---------------------------------------------------------------------------
-- Wins & milestones
-- suggestion_key is set when a win was accepted from an automatic suggestion;
-- the unique index guarantees the same suggestion can never create two wins.
-- ---------------------------------------------------------------------------
create table if not exists public.wins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid references public.ventures (id) on delete set null,
  project_id uuid references public.projects (id) on delete set null,
  title text not null,
  category text not null default 'milestone',
  achieved_on date not null default current_date,
  description text,
  financial_value numeric,
  attachment_path text,
  suggestion_key text,
  created_at timestamptz not null default now()
);
create unique index if not exists wins_suggestion_unique
  on public.wins (user_id, suggestion_key) where suggestion_key is not null;

create table if not exists public.dismissed_suggestions (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  suggestion_key text not null,
  dismissed_at timestamptz not null default now(),
  primary key (user_id, suggestion_key)
);

-- ---------------------------------------------------------------------------
-- Reviews
-- ---------------------------------------------------------------------------
create table if not exists public.weekly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  week_start date not null,
  priorities text,
  highlights text,
  challenges text,
  next_week text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, week_start)
);

create table if not exists public.quarterly_reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid not null references public.ventures (id) on delete cascade,
  year int not null,
  quarter int not null check (quarter between 1 and 4),
  objectives_achieved text,
  evidence_of_demand text,
  experiments text,
  what_worked text,
  what_failed text,
  lessons text,
  next_priorities text,
  decision text check (decision in ('continue', 'adjust', 'pause', 'stop')),
  decision_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, venture_id, year, quarter)
);

-- ---------------------------------------------------------------------------
-- Quick links and quotes
-- ---------------------------------------------------------------------------
create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  venture_id uuid references public.ventures (id) on delete cascade,
  label text not null,
  url text not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

-- user_id null = built-in quote shared by everyone (read-only); otherwise a personal quote.
create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete cascade,
  text text not null,
  author text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['ventures','pillars','projects','goals','tasks','weekly_reviews','quarterly_reviews']
  loop
    execute format('drop trigger if exists %I_updated_at on public.%I', t, t);
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['ventures','pillars','projects','milestones','goals','tasks','ideas',
                           'metrics','metric_entries','wins','dismissed_suggestions',
                           'weekly_reviews','quarterly_reviews','links']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "own rows" on public.%I', t);
    execute format('create policy "own rows" on public.%I for all to authenticated
                    using (user_id = (select auth.uid()))
                    with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

alter table public.quotes enable row level security;
drop policy if exists "read built-in and own quotes" on public.quotes;
create policy "read built-in and own quotes" on public.quotes for select to authenticated
  using (user_id is null or user_id = (select auth.uid()));
drop policy if exists "manage own quotes" on public.quotes;
create policy "manage own quotes" on public.quotes for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Private storage bucket for win attachments. Files live under <user_id>/...
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('win-attachments', 'win-attachments', false)
on conflict (id) do nothing;

drop policy if exists "win attachments: own folder read" on storage.objects;
create policy "win attachments: own folder read" on storage.objects for select to authenticated
  using (bucket_id = 'win-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "win attachments: own folder write" on storage.objects;
create policy "win attachments: own folder write" on storage.objects for insert to authenticated
  with check (bucket_id = 'win-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "win attachments: own folder delete" on storage.objects;
create policy "win attachments: own folder delete" on storage.objects for delete to authenticated
  using (bucket_id = 'win-attachments' and (storage.foldername(name))[1] = (select auth.uid())::text);
