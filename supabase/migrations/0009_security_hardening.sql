-- 0009_security_hardening.sql
-- Security baseline: least-privilege profile bootstrap and immutable, balance-safe payments.

begin;

-- Publicly created auth users must never become administrators by default.
alter table public.profiles alter column role set default 'manager';
comment on column public.profiles.role is
  'Application role. New profiles receive the least-privileged manager role; administrator elevation is a controlled operation.';

-- A user may update their own profile fields, but must not delete the profile row directly.
drop policy if exists profiles_delete_own on public.profiles;

-- Preserve the financial trail: a contract or charge that has payments cannot be removed
-- through cascading deletes. Deactivate/end the contract instead of deleting it.
alter table public.rent_charges
  drop constraint if exists rent_charges_contract_id_fkey;
alter table public.rent_charges
  add constraint rent_charges_contract_id_fkey
  foreign key (contract_id) references public.contracts(id) on delete restrict;

alter table public.payments
  drop constraint if exists payments_rent_charge_id_fkey;
alter table public.payments
  add constraint payments_rent_charge_id_fkey
  foreign key (rent_charge_id) references public.rent_charges(id) on delete restrict;

-- Financial entries are append-only. Corrections should be represented by explicit reversal
-- entries in a later finance workflow, not destructive edits/deletes.
drop policy if exists payments_update_own on public.payments;
drop policy if exists payments_delete_own on public.payments;

create or replace function public.enforce_payment_balance()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  charge_amount numeric(12,2);
  already_paid numeric(12,2);
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then
    raise exception 'A valid authenticated owner is required to register a payment.'
      using errcode = '42501';
  end if;

  -- Serialize payments for the same charge. Concurrent inserts wait for this row lock,
  -- then recalculate the balance before committing.
  select rc.amount
    into charge_amount
    from public.rent_charges rc
   where rc.id = new.rent_charge_id
     and rc.user_id = auth.uid()
   for update;

  if charge_amount is null then
    raise exception 'Charge not found or access denied.'
      using errcode = '42501';
  end if;

  select coalesce(sum(p.amount), 0)
    into already_paid
    from public.payments p
   where p.rent_charge_id = new.rent_charge_id
     and p.user_id = auth.uid();

  if already_paid + new.amount > charge_amount then
    raise exception 'Payment amount exceeds the remaining charge balance.'
      using errcode = '23514';
  end if;

  return new;
end;
$$;

revoke all on function public.enforce_payment_balance() from public;
revoke all on function public.enforce_payment_balance() from anon;
revoke all on function public.enforce_payment_balance() from authenticated;

drop trigger if exists trg_enforce_payment_balance on public.payments;
create trigger trg_enforce_payment_balance
before insert on public.payments
for each row execute function public.enforce_payment_balance();

commit;
