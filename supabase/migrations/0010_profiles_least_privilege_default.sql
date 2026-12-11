-- 0010_profiles_least_privilege_default.sql
-- Ensure any newly created profile starts with the least-privileged application role.
-- Safe to apply more than once; does not modify existing users or their roles.
begin;

alter table public.profiles
  alter column role set default 'manager';

comment on column public.profiles.role is
  'Application role. New profiles receive manager by default; administrator elevation is a controlled administrative operation.';

commit;
