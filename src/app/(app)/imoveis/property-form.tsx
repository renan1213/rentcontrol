"use client";

import type { JSX } from "react";
import type { PropertyFormState } from "@/app/(app)/imoveis/actions";
import type { PropertyOwnerRow, PropertyRow } from "@/lib/domain/types";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { PROPERTY_STATUS_OPTIONS } from "@/lib/domain/labels";

type PropertyFormProps = {
  action: (state: PropertyFormState, formData: FormData) => Promise<PropertyFormState>;
  owners: PropertyOwnerRow[];
  initialData?: (PropertyRow & { property_owner?: { id: string; full_name: string } | null }) | null;
  submitLabel: string;
};

const initialState: PropertyFormState = { error: null };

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

export function PropertyForm({ action, owners, initialData, submitLabel }: PropertyFormProps): JSX.Element {
  const [state, formAction] = useActionState(action, initialState);
  const [ownerMode, setOwnerMode] = useState<string>(initialData?.property_owner_id ?? "none");

  return (
    <form action={formAction} className="card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="title" className="block text-sm font-medium text-foreground">Título do imóvel *</label>
          <input id="title" name="title" required defaultValue={initialData?.title ?? ""}
            className="input"
            placeholder="Ex.: Apartamento 101 - Centro" />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="status" className="block text-sm font-medium text-foreground">Status</label>
          <select id="status" name="status" defaultValue={initialData?.status ?? "vacant"}
            className="input">
            {PROPERTY_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>{option.label}</option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="property_owner_id" className="block text-sm font-medium text-foreground">Proprietário</label>
          <select id="property_owner_id" name="property_owner_id" value={ownerMode} onChange={(e) => setOwnerMode(e.target.value)}
            className="input">
            <option value="none">Sem proprietário vinculado</option>
            {owners.map((owner) => (
              <option key={owner.id} value={owner.id}>{owner.full_name}</option>
            ))}
            <option value="__new__">Cadastrar novo proprietário...</option>
          </select>
        </div>

        {ownerMode === "__new__" ? (
          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="new_owner_name" className="block text-sm font-medium text-foreground">Nome do novo proprietário *</label>
            <input id="new_owner_name" name="new_owner_name" defaultValue=""
              className="input"
              placeholder="Nome completo do proprietário" />
            <p className="text-xs text-muted-foreground">Cadastro simples para viabilizar o vínculo do imóvel nesta etapa.</p>
          </div>
        ) : (
          <input type="hidden" name="new_owner_name" value="" />
        )}

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="address_line" className="block text-sm font-medium text-foreground">Endereço</label>
          <input id="address_line" name="address_line" defaultValue={initialData?.address_line ?? ""}
            className="input"
            placeholder="Rua, número, complemento" />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="neighborhood" className="block text-sm font-medium text-foreground">Bairro</label>
          <input id="neighborhood" name="neighborhood" defaultValue={initialData?.neighborhood ?? ""}
            className="input" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="city" className="block text-sm font-medium text-foreground">Cidade</label>
          <input id="city" name="city" defaultValue={initialData?.city ?? ""}
            className="input" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="state" className="block text-sm font-medium text-foreground">UF</label>
          <input id="state" name="state" maxLength={2} defaultValue={initialData?.state ?? ""}
            className="input uppercase"
            placeholder="SP" />
        </div>
        <div className="space-y-1.5">
          <label htmlFor="postal_code" className="block text-sm font-medium text-foreground">CEP</label>
          <input id="postal_code" name="postal_code" defaultValue={initialData?.postal_code ?? ""}
            className="input"
            placeholder="00000-000" />
        </div>

        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="description" className="block text-sm font-medium text-foreground">Descrição</label>
          <textarea id="description" name="description" rows={4} defaultValue={initialData?.description ?? ""}
            className="input"
            placeholder="Detalhes do imóvel, características e observações" />
        </div>
      </div>

      {state.error ? (
        <p className="alert alert-error" role="alert">{state.error}</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3"><SubmitButton label={submitLabel} /></div>
    </form>
  );
}
