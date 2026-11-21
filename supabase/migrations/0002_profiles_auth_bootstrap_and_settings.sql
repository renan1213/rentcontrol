-- 0002_profiles_auth_bootstrap_and_settings.sql
-- Purpose: administrative profiles linked to auth.users, secure bootstrap support (no public signup flow),
-- and per-user settings (PIX / WhatsApp message base for future billing flows).
-- Notes:
-- - 1st administrative user: create the user via a secure administrative procedure in Supabase Auth,
--   then promote the corresponding profile to role 'admin' in SQL Editor if needed.
-- - Profile row creation is automated on auth.users insert via a SECURITY DEFINER trigger.
-- - RLS restricts access to the authenticated owner (auth.uid()).

begin;

-- ---------------------------------------------------------------------------
-- Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  role text not null default 'admin' check (role in ('admin', 'manager')),
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Administrative user profiles (1:1 with auth.users). Access is restricted to the owning user via RLS.';
comment on column public.profiles.role is
  'Administrative role. Bootstrap defaults to admin; adjust via secure administrative SQL as needed.';

drop trigger if exists trg_profiles_set_updated_at on public.profiles;
create trigger trg_profiles_set_updated_at
before update on public.profiles
for each row
execute function public.set_updated_at();

-- Prevent authenticated users from self-escalating privileges or toggling activation.
-- Administrative changes (SQL Editor/service context where auth.uid() is null) remain allowed.
create or replace function public.prevent_profile_privilege_changes()
returns trigger
language plpgsql
as $$
begin
  if (select auth.uid()) is not null then
    if new.role is distinct from old.role then
      raise exception 'profile role changes are not allowed for authenticated users';
    end if;
    if new.is_active is distinct from old.is_active then
      raise exception 'profile activation changes are not allowed for authenticated users';
    end if;
  end if;
  return new;
end;
$$;

comment on function public.prevent_profile_privilege_changes() is
  'Blocks authenticated users from changing their own role/is_active; administrative contexts may still manage profiles.';

drop trigger if exists prevent_profile_privilege_changes on public.profiles;
create trigger prevent_profile_privilege_changes
before update on public.profiles
for each row
execute function public.prevent_profile_privilege_changes();

alter table public.profiles enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own
on public.profiles
for select
to authenticated
using (id = (select auth.uid()));

-- Profile rows are created by the SECURITY DEFINER trigger on auth.users (or via secure admin procedure).
-- Direct authenticated inserts are intentionally not allowed.

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own
on public.profiles
for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

drop policy if exists profiles_delete_own on public.profiles;
create policy profiles_delete_own
on public.profiles
for delete
to authenticated
using (id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Secure profile bootstrap on auth.users creation (no public app signup flow)
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
begin
  insert into public.profiles (id, email, created_at, updated_at)
  values (new.id, new.email, now(), now())
  on conflict (id) do update
    set email = excluded.email,
        updated_at = now();
  return new;
end;
$$;

comment on function public.handle_new_user() is
  'SECURITY DEFINER: creates/updates the owning profile row when an auth.users row is inserted. Used for secure administrative bootstrap; app must not expose public signup.';

revoke all on function public.handle_new_user() from public;
revoke all on function public.handle_new_user() from anon;
revoke all on function public.handle_new_user() from authenticated;

-- Trigger on auth.users (runs in auth context on user creation).
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Settings (per user)
-- ---------------------------------------------------------------------------
create table if not exists public.settings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  pix_key text,
  pix_receiver_name text,
  whatsapp_message_template text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint settings_user_id_not_null check (user_id is not null)
);

comment on table public.settings is
  'Per-user application settings (e.g. PIX key/receiver name and WhatsApp billing message base).';

create index if not exists settings_user_id_idx on public.settings(user_id);

drop trigger if exists trg_settings_set_updated_at on public.settings;
create trigger trg_settings_set_updated_at
before update on public.settings
for each row
execute function public.set_updated_at();

alter table public.settings enable row level security;

drop policy if exists settings_select_own on public.settings;
create policy settings_select_own
on public.settings
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists settings_insert_own on public.settings;
create policy settings_insert_own
on public.settings
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists settings_update_own on public.settings;
create policy settings_update_own
on public.settings
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists settings_delete_own on public.settings;
create policy settings_delete_own
on public.settings
for delete
to authenticated
using (user_id = (select auth.uid()));

commit;
