-- 0005_financial_categories_expenses_and_revenues.sql
-- Purpose: financial categories and user-scoped expense/revenue records.
-- Money values use NUMERIC(12,2). All tables protected by RLS (owner = auth.uid()).

begin;

-- ---------------------------------------------------------------------------
-- Financial categories
-- ---------------------------------------------------------------------------
create table if not exists public.financial_categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null,
  kind text not null check (kind in ('expense', 'revenue')),
  description text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint financial_categories_name_not_blank check (length(btrim(name)) > 0),
  constraint financial_categories_user_name_kind_unique unique (user_id, kind, name)
);

comment on table public.financial_categories is
  'User-defined financial categories for expenses and revenues.';
comment on column public.financial_categories.kind is
  'Controlled category kind: expense or revenue.';

create index if not exists financial_categories_user_id_idx on public.financial_categories(user_id);
create index if not exists financial_categories_user_id_kind_idx on public.financial_categories(user_id, kind);

drop trigger if exists trg_financial_categories_set_updated_at on public.financial_categories;
create trigger trg_financial_categories_set_updated_at
before update on public.financial_categories
for each row
execute function public.set_updated_at();

alter table public.financial_categories enable row level security;

drop policy if exists financial_categories_select_own on public.financial_categories;
create policy financial_categories_select_own
on public.financial_categories
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists financial_categories_insert_own on public.financial_categories;
create policy financial_categories_insert_own
on public.financial_categories
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists financial_categories_update_own on public.financial_categories;
create policy financial_categories_update_own
on public.financial_categories
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

drop policy if exists financial_categories_delete_own on public.financial_categories;
create policy financial_categories_delete_own
on public.financial_categories
for delete
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Expenses (despesas)
-- ---------------------------------------------------------------------------
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.financial_categories(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  expense_date date not null,
  status text not null default 'pending' check (status in ('pending', 'paid', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_description_not_blank check (length(btrim(description)) > 0)
);

comment on table public.expenses is
  'Expense records (despesas) scoped to the owning user.';
comment on column public.expenses.amount is
  'Expense amount in BRL, stored as NUMERIC(12,2).';
comment on column public.expenses.status is
  'Controlled expense status.';

create index if not exists expenses_user_id_idx on public.expenses(user_id);
create index if not exists expenses_user_id_expense_date_idx on public.expenses(user_id, expense_date desc);
create index if not exists expenses_user_id_status_idx on public.expenses(user_id, status);
create index if not exists expenses_category_id_idx on public.expenses(category_id);
create index if not exists expenses_property_id_idx on public.expenses(property_id);
create index if not exists expenses_contract_id_idx on public.expenses(contract_id);

drop trigger if exists trg_expenses_set_updated_at on public.expenses;
create trigger trg_expenses_set_updated_at
before update on public.expenses
for each row
execute function public.set_updated_at();

alter table public.expenses enable row level security;

drop policy if exists expenses_select_own on public.expenses;
create policy expenses_select_own
on public.expenses
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists expenses_insert_own on public.expenses;
create policy expenses_insert_own
on public.expenses
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.financial_categories c
      where c.id = category_id
        and c.user_id = (select auth.uid())
        and c.kind = 'expense'
    )
  )
  and (
    property_id is null
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.user_id = (select auth.uid())
    )
  )
  and (
    contract_id is null
    or exists (
      select 1 from public.contracts ct
      where ct.id = contract_id and ct.user_id = (select auth.uid())
    )
  )
);

drop policy if exists expenses_update_own on public.expenses;
create policy expenses_update_own
on public.expenses
for update
to authenticated
using (user_id = auth.uid())
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.financial_categories c
      where c.id = category_id
        and c.user_id = (select auth.uid())
        and c.kind = 'expense'
    )
  )
  and (
    property_id is null
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.user_id = (select auth.uid())
    )
  )
  and (
    contract_id is null
    or exists (
      select 1 from public.contracts ct
      where ct.id = contract_id and ct.user_id = (select auth.uid())
    )
  )
);

drop policy if exists expenses_delete_own on public.expenses;
create policy expenses_delete_own
on public.expenses
for delete
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Revenues (receitas)
-- ---------------------------------------------------------------------------
create table if not exists public.revenues (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  category_id uuid references public.financial_categories(id) on delete set null,
  property_id uuid references public.properties(id) on delete set null,
  contract_id uuid references public.contracts(id) on delete set null,
  description text not null,
  amount numeric(12,2) not null check (amount > 0),
  revenue_date date not null,
  status text not null default 'received' check (status in ('pending', 'received', 'cancelled')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint revenues_description_not_blank check (length(btrim(description)) > 0)
);

comment on table public.revenues is
  'Revenue records (receitas) scoped to the owning user, separate from rent charge payments.';
comment on column public.revenues.amount is
  'Revenue amount in BRL, stored as NUMERIC(12,2).';
comment on column public.revenues.status is
  'Controlled revenue status.';

create index if not exists revenues_user_id_idx on public.revenues(user_id);
create index if not exists revenues_user_id_revenue_date_idx on public.revenues(user_id, revenue_date desc);
create index if not exists revenues_user_id_status_idx on public.revenues(user_id, status);
create index if not exists revenues_category_id_idx on public.revenues(category_id);
create index if not exists revenues_property_id_idx on public.revenues(property_id);
create index if not exists revenues_contract_id_idx on public.revenues(contract_id);

drop trigger if exists trg_revenues_set_updated_at on public.revenues;
create trigger trg_revenues_set_updated_at
before update on public.revenues
for each row
execute function public.set_updated_at();

alter table public.revenues enable row level security;

drop policy if exists revenues_select_own on public.revenues;
create policy revenues_select_own
on public.revenues
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists revenues_insert_own on public.revenues;
create policy revenues_insert_own
on public.revenues
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.financial_categories c
      where c.id = category_id
        and c.user_id = (select auth.uid())
        and c.kind = 'revenue'
    )
  )
  and (
    property_id is null
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.user_id = (select auth.uid())
    )
  )
  and (
    contract_id is null
    or exists (
      select 1 from public.contracts ct
      where ct.id = contract_id and ct.user_id = (select auth.uid())
    )
  )
);

drop policy if exists revenues_update_own on public.revenues;
create policy revenues_update_own
on public.revenues
for update
to authenticated
using (user_id = auth.uid())
with check (
  user_id = (select auth.uid())
  and (
    category_id is null
    or exists (
      select 1 from public.financial_categories c
      where c.id = category_id
        and c.user_id = (select auth.uid())
        and c.kind = 'revenue'
    )
  )
  and (
    property_id is null
    or exists (
      select 1 from public.properties p
      where p.id = property_id and p.user_id = (select auth.uid())
    )
  )
  and (
    contract_id is null
    or exists (
      select 1 from public.contracts ct
      where ct.id = contract_id and ct.user_id = (select auth.uid())
    )
  )
);

drop policy if exists revenues_delete_own on public.revenues;
create policy revenues_delete_own
on public.revenues
for delete
to authenticated
using (user_id = auth.uid());

commit;
