-- 0008_document_generation_fields.sql
-- Dados complementares usados para preencher automaticamente contrato e carnê.
begin;

alter table public.property_owners
  add column if not exists document_data jsonb not null default '{}'::jsonb;

alter table public.tenants
  add column if not exists document_data jsonb not null default '{}'::jsonb;

alter table public.contracts
  add column if not exists document_data jsonb not null default '{}'::jsonb;

comment on column public.property_owners.document_data is
  'Dados complementares do locador para emissão de documentos (RG, estado civil, profissão, nacionalidade e endereço).';
comment on column public.tenants.document_data is
  'Dados complementares do locatário para emissão de documentos (RG, nascimento, naturalidade, estado civil, profissão e endereço).';
comment on column public.contracts.document_data is
  'Parâmetros documentais do contrato: finalidade, garantia, reajuste, encargos e local/data de assinatura.';

commit;
