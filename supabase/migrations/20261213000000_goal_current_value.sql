-- Phase 2: measurable goals.
-- A goal can have a numeric target (e.g. 10 discovery calls) and the value reached so far.
-- Additive only: adds a column, changes no existing data.
alter table public.goals add column if not exists current_value numeric;
