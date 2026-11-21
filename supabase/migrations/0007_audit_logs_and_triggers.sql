-- 0007_audit_logs_and_triggers.sql
-- Purpose: change history (audit_logs) and auditing triggers for key tables.
-- Security model:
-- - audit_logs is owner-scoped and protected by RLS; authenticated users may SELECT only their own rows.
-- - Inserts into audit_logs are performed by a SECURITY DEFINER trigger function; direct writes are not granted.
-- - No permissive policies are created.

begin;

-- ---------------------------------------------------------------------------
-- Audit log table
-- ---------------------------------------------------------------------------
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  table_name text not null,
  record_id uuid not null,
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE')),
  old_data jsonb,
  new_data jsonb,
  changed_by uuid references auth.users(id) on delete set null,
  changed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint audit_logs_table_name_not_blank check (length(btrim(table_name)) > 0)
);

comment on table public.audit_logs is
  'Change history for key user-owned tables. Written by SECURITY DEFINER triggers; readable only by the owning user via RLS.';
comment on column public.audit_logs.user_id is
  'Owning tenant/user of the audited record, used for RLS isolation.';
comment on column public.audit_logs.record_id is
  'Primary key (uuid) of the audited record in table_name.';

create index if not exists audit_logs_user_id_idx on public.audit_logs(user_id);
create index if not exists audit_logs_user_id_changed_at_idx on public.audit_logs(user_id, changed_at desc);
create index if not exists audit_logs_table_record_idx on public.audit_logs(table_name, record_id);
create index if not exists audit_logs_user_table_changed_at_idx on public.audit_logs(user_id, table_name, changed_at desc);

drop trigger if exists trg_audit_logs_set_updated_at on public.audit_logs;
create trigger trg_audit_logs_set_updated_at
before update on public.audit_logs
for each row
execute function public.set_updated_at();

alter table public.audit_logs enable row level security;

drop policy if exists audit_logs_select_own on public.audit_logs;
create policy audit_logs_select_own
on public.audit_logs
for select
to authenticated
using (user_id = auth.uid());

-- No insert/update/delete policies for anon/authenticated roles.
-- Writes occur only through the SECURITY DEFINER audit trigger function.

-- ---------------------------------------------------------------------------
-- Generic audit trigger function
-- ---------------------------------------------------------------------------
create or replace function public.log_audit_event()
returns trigger
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user_id uuid;
  v_record_id uuid;
  v_old jsonb;
  v_new jsonb;
begin
  if tg_op = 'INSERT' then
    v_new := to_jsonb(new);
    v_old := null;
    v_record_id := new.id;
    if tg_table_name = 'profiles' then
      v_user_id := new.id;
    else
      v_user_id := new.user_id;
    end if;
  elsif tg_op = 'UPDATE' then
    v_old := to_jsonb(old);
    v_new := to_jsonb(new);
    v_record_id := new.id;
    if tg_table_name = 'profiles' then
      v_user_id := new.id;
    else
      v_user_id := new.user_id;
    end if;
  else -- DELETE
    v_old := to_jsonb(old);
    v_new := null;
    v_record_id := old.id;
    if tg_table_name = 'profiles' then
      v_user_id := old.id;
    else
      v_user_id := old.user_id;
    end if;
  end if;

  -- If ownership or record id cannot be determined, do not block the business operation.
  if v_user_id is null or v_record_id is null then
    if tg_op = 'DELETE' then
      return old;
    end if;
    return new;
  end if;

  begin
    insert into public.audit_logs (
      user_id,
      table_name,
      record_id,
      action,
      old_data,
      new_data,
      changed_by,
      changed_at
    ) values (
      v_user_id,
      tg_table_name,
      v_record_id,
      tg_op,
      v_old,
      v_new,
      auth.uid(),
      now()
    );
  exception
    when others then
      -- Never block the audited business operation if audit insertion fails
      -- (e.g. cascade/delete ordering edge cases). Audit durability is best-effort here.
      null;
  end;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

comment on function public.log_audit_event() is
  'SECURITY DEFINER trigger function that records INSERT/UPDATE/DELETE events into public.audit_logs with owner scoping.';

revoke all on function public.log_audit_event() from public;
revoke all on function public.log_audit_event() from anon;
revoke all on function public.log_audit_event() from authenticated;

-- ---------------------------------------------------------------------------
-- Attach audit triggers to key tables
-- ---------------------------------------------------------------------------
drop trigger if exists trg_audit_profiles on public.profiles;
create trigger trg_audit_profiles
after insert or update or delete on public.profiles
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_settings on public.settings;
create trigger trg_audit_settings
after insert or update or delete on public.settings
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_property_owners on public.property_owners;
create trigger trg_audit_property_owners
after insert or update or delete on public.property_owners
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_tenants on public.tenants;
create trigger trg_audit_tenants
after insert or update or delete on public.tenants
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_properties on public.properties;
create trigger trg_audit_properties
after insert or update or delete on public.properties
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_contracts on public.contracts;
create trigger trg_audit_contracts
after insert or update or delete on public.contracts
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_financial_categories on public.financial_categories;
create trigger trg_audit_financial_categories
after insert or update or delete on public.financial_categories
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_expenses on public.expenses;
create trigger trg_audit_expenses
after insert or update or delete on public.expenses
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_revenues on public.revenues;
create trigger trg_audit_revenues
after insert or update or delete on public.revenues
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_rent_charges on public.rent_charges;
create trigger trg_audit_rent_charges
after insert or update or delete on public.rent_charges
for each row execute function public.log_audit_event();

drop trigger if exists trg_audit_payments on public.payments;
create trigger trg_audit_payments
after insert or update or delete on public.payments
for each row execute function public.log_audit_event();

commit;
