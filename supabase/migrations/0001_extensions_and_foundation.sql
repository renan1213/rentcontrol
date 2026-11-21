-- 0001_extensions_and_foundation.sql
-- Purpose: enable required extensions and create shared foundation functions.
-- Apply manually in Supabase SQL Editor after review. No remote execution is performed by this task.

begin;

-- UUID generation for primary keys.
create extension if not exists pgcrypto;

-- Shared trigger function: keeps updated_at in sync on row updates.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

comment on function public.set_updated_at() is
  'Trigger function that sets NEW.updated_at to the current timestamp before updates.';

commit;
