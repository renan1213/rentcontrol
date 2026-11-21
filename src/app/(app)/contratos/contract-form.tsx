"use client";

import type { JSX } from "react";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import type { ContractFormState } from "@/app/(app)/contratos/actions";
import type { ContractRow, PropertyRow, TenantRow } from "@/lib/domain/types";

import { CONTRACT_STATUS_OPTIONS } from "@/lib/domain/labels";
import { toDateInputValue } from "@/lib/format/date";

type ContractFormProps = {
  action: (state: ContractFormState, formData: FormData) => Promise<ContractFormState>;
  properties: Array<Pick<PropertyRow, "id" | "title" | "status">>;
  tenants: Array<Pick<TenantRow, "id" | "full_name" | "status">>;
  initialData?:
    | (ContractRow & {
        property?: { id: string; title: string; city: string | null; state: string | null } | null;
        tenant?: { id: string; full_name: string } | null;
      })
    | null;
  submitLabel: string;
};

const initialState: ContractFormState = { error: null };

function SubmitButton({ label }: { label: string }): JSX.Element {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary btn-lg"
    >
      {pending ? "Salvando..." : label}
    </button>
  );
}

export function ContractForm({ action, properties, tenants, initialData, submitLabel }: ContractFormProps): JSX.Element {
  const [state, formAction] = useActionState(action, initialState);
  const rentAmountValue = initialData
    ? String(initialData.rent_amount).replace(".", ",")
    : "";

  return (
    <form action={formAction} className="card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="property_id" className="block text-sm font-medium text-foreground">Imóvel *</label>
          <select id="property_id" name="property_id" required defaultValue={initialData?.property_id ?? ""}
            className="input">
            <option value="">Selecione um imóvel</option>
            {properties.map((property) => (
              <option key={property.id} value={property.id}>{property.title}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="tenant_id" className="block text-sm font-medium text-foreground">Inquilino *</label>
          <select id="tenant_id" name="tenant_id" required defaultValue={initialData?.tenant_id ?? ""}
            className="input">
            <option value="">Selecione um inquilino</option>
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>{tenant.full_name}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="rent_amount" className="block text-sm font-medium text-foreground">Valor do aluguel (R$) *</label>
          <input id="rent_amount" name="rent_amount" required defaultValue={rentAmountValue}
            className="input"
            placeholder="1.500,00" inputMode="decimal" />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="due_day" className="block text-sm font-medium text-foreground">Dia de vencimento *</label>
          <input id="due_day" name="due_day" type="number" min={1} max={31} required defaultValue={initialData?.due_day ?? 5}
            className="input" />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="start_date" className="block text-sm font-medium text-foreground">Data de início *</label>
          <input id="start_date" name="start_date" type="date" required defaultValue={toDateInputValue(initialData?.start_date)}
            className="input" />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="end_date" className="block text-sm font-medium text-foreground">Data de término</label>
          <input id="end_date" name="end_date" type="date" defaultValue={toDateInputValue(initialData?.end_date ?? undefined)}
            className="input" />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="status" className="block text-sm font-medium text-foreground">Status</label>
          <select id="status" name="status" defaultValue={initialData?.status ?? "draft"}
            className="input">
            {CONTRACT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="payment_method_notes" className="block text-sm font-medium text-foreground">Observações de pagamento</label>
          <textarea id="payment_method_notes" name="payment_method_notes" rows={3} defaultValue={initialData?.payment_method_notes ?? ""}
            className="input"
            placeholder="Ex.: boleto, transferência, combinado específico" />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="notes" className="block text-sm font-medium text-foreground">Observações do contrato</label>
          <textarea id="notes" name="notes" rows={4} defaultValue={initialData?.notes ?? ""}
            className="input"
            placeholder="Informações adicionais sobre o contrato" />
        </div>
      </div>

      {properties.length === 0 || tenants.length === 0 ? (
        <p className="alert alert-warning">
          Para criar um contrato, é necessário ter ao menos um imóvel e um inquilino cadastrados.
        </p>
      ) : null}

      {state.error ? (
        <p className="alert alert-error" role="alert">{state.error}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3"><SubmitButton label={submitLabel} /></div>
    </form>
  );
}
