-- 0003_core_parties_and_properties.sql
-- Purpose: core entities for managed property owners, tenants and properties.
-- All tables are user-scoped (user_id -> profiles.id/auth.uid()) and protected by RLS.

begin;

-- ---------------------------------------------------------------------------
-- Property owners (proprietários dos imóveis gerenciados)
-- ---------------------------------------------------------------------------
create table if not exists public.property_owners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  document text,
  email text,
  phone text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint property_owners_full_name_not_blank check (length(btrim(full_name)) > 0)
);

comment on table public.property_owners is
  'Owners of properties managed by the administrative user. Included to support property ownership linkage when needed.';

create index if not exists property_owners_user_id_idx on public.property_owners(user_id);
create index if not exists property_owners_user_id_full_name_idx on public.property_owners(user_id, full_name);

drop trigger if exists trg_property_owners_set_updated_at on public.property_owners;
create trigger trg_property_owners_set_updated_at
before update on public.property_owners
for each row
execute function public.set_updated_at();

alter table public.property_owners enable row level security;

drop policy if exists property_owners_select_own on public.property_owners;
create policy property_owners_select_own
on public.property_owners
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists property_owners_insert_own on public.property_owners;
create policy property_owners_insert_own
on public.property_owners
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists property_owners_update_own on public.property_owners;
create policy property_owners_update_own
on public.property_owners
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists property_owners_delete_own on public.property_owners;
create policy property_owners_delete_own
on public.property_owners
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Tenants (inquilinos)
-- ---------------------------------------------------------------------------
create table if not exists public.tenants (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null,
  document text,
  email text,
  phone text,
  notes text,
  status text not null default 'active' check (status in ('active', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tenants_full_name_not_blank check (length(btrim(full_name)) > 0)
);

comment on table public.tenants is
  'Tenants managed by the user. Phone supports future WhatsApp billing flows.';
comment on column public.tenants.status is
  'Controlled tenant status: active or inactive.';

create index if not exists tenants_user_id_idx on public.tenants(user_id);
create index if not exists tenants_user_id_status_idx on public.tenants(user_id, status);
create index if not exists tenants_user_id_full_name_idx on public.tenants(user_id, full_name);

drop trigger if exists trg_tenants_set_updated_at on public.tenants;
create trigger trg_tenants_set_updated_at
before update on public.tenants
for each row
execute function public.set_updated_at();

alter table public.tenants enable row level security;

drop policy if exists tenants_select_own on public.tenants;
create policy tenants_select_own
on public.tenants
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists tenants_insert_own on public.tenants;
create policy tenants_insert_own
on public.tenants
for insert
to authenticated
with check (user_id = (select auth.uid()));

drop policy if exists tenants_update_own on public.tenants;
create policy tenants_update_own
on public.tenants
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

drop policy if exists tenants_delete_own on public.tenants;
create policy tenants_delete_own
on public.tenants
for delete
to authenticated
using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Properties (imóveis)
-- ---------------------------------------------------------------------------
create table if not exists public.properties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  property_owner_id uuid references public.property_owners(id) on delete set null,
  title text not null,
  description text,
  address_line text,
  neighborhood text,
  city text,
  state text,
  postal_code text,
  status text not null default 'vacant' check (status in ('vacant', 'occupied', 'inactive', 'maintenance')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint properties_title_not_blank check (length(btrim(title)) > 0)
);

comment on table public.properties is
  'Real estate properties managed by the user, optionally linked to a property owner.';
comment on column public.properties.status is
  'Controlled property status.';

create index if not exists properties_user_id_idx on public.properties(user_id);
create index if not exists properties_user_id_status_idx on public.properties(user_id, status);
create index if not exists properties_property_owner_id_idx on public.properties(property_owner_id);
create index if not exists properties_user_id_title_idx on public.properties(user_id, title);

drop trigger if exists trg_properties_set_updated_at on public.properties;
create trigger trg_properties_set_updated_at
before update on public.properties
for each row
execute function public.set_updated_at();

alter table public.properties enable row level security;

drop policy if exists properties_select_own on public.properties;
create policy properties_select_own
on public.properties
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists properties_insert_own on public.properties;
create policy properties_insert_own
on public.properties
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    property_owner_id is null
    or exists (
      select 1
      from public.property_owners po
      where po.id = property_owner_id
        and po.user_id = (select auth.uid())
    )
  )
);

drop policy if exists properties_update_own on public.properties;
create policy properties_update_own
on public.properties
for update
to authenticated
using (user_id = (select auth.uid()))
with check (
  user_id = (select auth.uid())
  and (
    property_owner_id is null
    or exists (
      select 1
      from public.property_owners po
      where po.id = property_owner_id
        and po.user_id = (select auth.uid())
    )
  )
);

drop policy if exists properties_delete_own on public.properties;
create policy properties_delete_own
on public.properties
for delete
to authenticated
using (user_id = (select auth.uid()));

commit;
