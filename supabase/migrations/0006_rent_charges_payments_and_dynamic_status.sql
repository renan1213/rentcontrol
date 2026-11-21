-- 0006_rent_charges_payments_and_dynamic_status.sql
-- Purpose: monthly rent charges (parcelas/cobranças) and payments, with dynamic charge status.
-- Domain rules (approved):
-- - One charge per contract + competence (YYYY-MM), DB-enforced uniqueness (duplicate protection).
-- - Status is dynamic (not stored): overdue if due and balance > 0; partial if partially paid;
--   if overdue, UI should indicate overdue visually even when partial.
-- - Payments support partial and multiple entries per charge; paid_at is the registered/payment date.
-- - Dashboard semantics: Previsto by due_date; Recebido by registered payment date (payments.paid_at);
--   Atrasado = due charges with pending balance.

begin;

-- ---------------------------------------------------------------------------
-- Rent charges (cobranças/parcelas mensais)
-- ---------------------------------------------------------------------------
create table if not exists public.rent_charges (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  contract_id uuid not null references public.contracts(id) on delete cascade,
  competence text not null,
  due_date date not null,
  amount numeric(12,2) not null check (amount >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint rent_charges_competence_format check (competence ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  constraint rent_charges_contract_competence_unique unique (contract_id, competence)
);

comment on table public.rent_charges is
  'Monthly rent charges per contract and competence (YYYY-MM). Status is dynamic and derived from due_date, amount and payments.';
comment on column public.rent_charges.competence is
  'Competence month in YYYY-MM format. Unique per contract to prevent duplicate charge generation.';
comment on column public.rent_charges.amount is
  'Charge amount in BRL, stored as NUMERIC(12,2), based on contract values at generation time.';

create index if not exists rent_charges_user_id_idx on public.rent_charges(user_id);
create index if not exists rent_charges_contract_id_idx on public.rent_charges(contract_id);
create index if not exists rent_charges_user_id_due_date_idx on public.rent_charges(user_id, due_date);
create index if not exists rent_charges_user_id_competence_idx on public.rent_charges(user_id, competence);

drop trigger if exists trg_rent_charges_set_updated_at on public.rent_charges;
create trigger trg_rent_charges_set_updated_at
before update on public.rent_charges
for each row
execute function public.set_updated_at();

alter table public.rent_charges enable row level security;

drop policy if exists rent_charges_select_own on public.rent_charges;
create policy rent_charges_select_own
on public.rent_charges
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists rent_charges_insert_own on public.rent_charges;
create policy rent_charges_insert_own
on public.rent_charges
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.contracts c
    where c.id = contract_id and c.user_id = (select auth.uid())
  )
);

drop policy if exists rent_charges_update_own on public.rent_charges;
create policy rent_charges_update_own
on public.rent_charges
for update
to authenticated
using (user_id = auth.uid())
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.contracts c
    where c.id = contract_id and c.user_id = (select auth.uid())
  )
);

drop policy if exists rent_charges_delete_own on public.rent_charges;
create policy rent_charges_delete_own
on public.rent_charges
for delete
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Payments (pagamentos; partial and multiple allowed per charge)
-- ---------------------------------------------------------------------------
create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  rent_charge_id uuid not null references public.rent_charges(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  paid_at timestamptz not null,
  method text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.payments is
  'Payments registered against rent charges. Supports partial and multiple payments per charge.';
comment on column public.payments.amount is
  'Payment amount in BRL, stored as NUMERIC(12,2), must be > 0.';
comment on column public.payments.paid_at is
  'Registered/payment timestamp used for "Recebido por data do pagamento registrado" in dashboard calculations.';

create index if not exists payments_user_id_idx on public.payments(user_id);
create index if not exists payments_rent_charge_id_idx on public.payments(rent_charge_id);
create index if not exists payments_user_id_paid_at_idx on public.payments(user_id, paid_at desc);
create index if not exists payments_rent_charge_id_paid_at_idx on public.payments(rent_charge_id, paid_at desc);

drop trigger if exists trg_payments_set_updated_at on public.payments;
create trigger trg_payments_set_updated_at
before update on public.payments
for each row
execute function public.set_updated_at();

alter table public.payments enable row level security;

drop policy if exists payments_select_own on public.payments;
create policy payments_select_own
on public.payments
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists payments_insert_own on public.payments;
create policy payments_insert_own
on public.payments
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.rent_charges rc
    where rc.id = rent_charge_id and rc.user_id = (select auth.uid())
  )
);

drop policy if exists payments_update_own on public.payments;
create policy payments_update_own
on public.payments
for update
to authenticated
using (user_id = auth.uid())
with check (
  user_id = (select auth.uid())
  and exists (
    select 1 from public.rent_charges rc
    where rc.id = rent_charge_id and rc.user_id = (select auth.uid())
  )
);

drop policy if exists payments_delete_own on public.payments;
create policy payments_delete_own
on public.payments
for delete
to authenticated
using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- Dynamic status view (not a source of truth; derived at query time)
-- ---------------------------------------------------------------------------
create or replace view public.rent_charges_with_status
with (security_invoker = true) as
select
  rc.id,
  rc.user_id,
  rc.contract_id,
  rc.competence,
  rc.due_date,
  rc.amount,
  rc.notes,
  rc.created_at,
  rc.updated_at,
  coalesce(sum(p.amount), 0)::numeric(12,2) as total_paid,
  greatest(rc.amount - coalesce(sum(p.amount), 0), 0)::numeric(12,2) as balance,
  (rc.amount - coalesce(sum(p.amount), 0) <= 0) as is_paid,
  (coalesce(sum(p.amount), 0) > 0 and rc.amount - coalesce(sum(p.amount), 0) > 0) as is_partial,
  (rc.due_date < current_date and rc.amount - coalesce(sum(p.amount), 0) > 0) as is_overdue,
  case
    when rc.amount - coalesce(sum(p.amount), 0) <= 0 then 'paid'
    when rc.due_date < current_date and coalesce(sum(p.amount), 0) > 0 and rc.amount - coalesce(sum(p.amount), 0) > 0 then 'partial_overdue'
    when rc.due_date < current_date and coalesce(sum(p.amount), 0) = 0 then 'overdue'
    when coalesce(sum(p.amount), 0) > 0 and rc.amount - coalesce(sum(p.amount), 0) > 0 then 'partial'
    else 'open'
  end as computed_status
from public.rent_charges rc
left join public.payments p on p.rent_charge_id = rc.id
group by rc.id;

comment on view public.rent_charges_with_status is
  'Dynamic rent charge status view (security invoker). Status is derived from due_date, amount and payments; no status is stored as source of truth. If overdue, UI should still indicate overdue visually even when partial.';

commit;
