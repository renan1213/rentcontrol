-- 0004_contracts.sql
-- Purpose: rental contracts linking properties and tenants (and optional owner context via property).
-- Contracts define rent amount and due condition used as the base for monthly charges.

begin;

create table if not exists public.contracts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  property_id uuid not null references public.properties(id) on delete restrict,
  tenant_id uuid not null references public.tenants(id) on delete restrict,
  rent_amount numeric(12,2) not null check (rent_amount >= 0),
  due_day smallint not null check (due_day between 1 and 31),
  start_date date not null,
  end_date date,
  status text not null default 'active' check (status in ('draft', 'active', 'ended', 'cancelled')),
  payment_method_notes text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contracts_end_date_after_start check (end_date is null or end_date >= start_date)
);

comment on table public.contracts is
  'Rental contracts. rent_amount and due_day provide the base values for monthly rent charges (competence-based).';
comment on column public.contracts.rent_amount is
  'Monthly rent amount in BRL, stored as NUMERIC(12,2).';
comment on column public.contracts.due_day is
  'Contractual monthly due day (1-31). Charge generation must handle months with fewer days explicitly in app logic.';
comment on column public.contracts.status is
  'Controlled contract status.';

create index if not exists contracts_user_id_idx on public.contracts(user_id);
create index if not exists contracts_user_id_status_idx on public.contracts(user_id, status);
create index if not exists contracts_property_id_idx on public.contracts(property_id);
create index if not exists contracts_tenant_id_idx on public.contracts(tenant_id);
create index if not exists contracts_user_id_start_date_idx on public.contracts(user_id, start_date desc);

drop trigger if exists trg_contracts_set_updated_at on public.contracts;
create trigger trg_contracts_set_updated_at
before update on public.contracts
for each row
execute function public.set_updated_at();

alter table public.contracts enable row level security;

drop policy if exists contracts_select_own on public.contracts;
create policy contracts_select_own
on public.contracts
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists contracts_insert_own on public.contracts;
create policy contracts_insert_own
on public.contracts
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.properties p
    where p.id = property_id and p.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.user_id = (select auth.uid())
  )
);

drop policy if exists contracts_update_own on public.contracts;
create policy contracts_update_own
on public.contracts
for update
to authenticated
using (user_id = auth.uid())
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.properties p
    where p.id = property_id and p.user_id = (select auth.uid())
  )
  and exists (
    select 1 from public.tenants t
    where t.id = tenant_id and t.user_id = (select auth.uid())
  )
);

drop policy if exists contracts_delete_own on public.contracts;
create policy contracts_delete_own
on public.contracts
for delete
to authenticated
using (user_id = auth.uid());

commit;
