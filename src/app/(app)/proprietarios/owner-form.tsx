"use client";

import type { JSX } from "react";

import { useActionState } from "react";

import type { OwnerFormState } from "@/app/(app)/proprietarios/actions";
import type { PropertyOwnerRow } from "@/lib/domain/types";

import { AddressWithCep } from "@/components/ui/address-with-cep";
import { MaskedInput } from "@/components/ui/masked-input";
import { SubmitButton } from "@/components/ui/submit-button";

type OwnerFormProps = {
  action: (state: OwnerFormState, formData: FormData) => Promise<OwnerFormState>;
  initialData?: PropertyOwnerRow | null;
  submitLabel: string;
};

const initialState: OwnerFormState = { error: null };

export function OwnerForm({ action, initialData, submitLabel }: OwnerFormProps): JSX.Element {
  const [state, formAction] = useActionState(action, initialState);
  return (
    <form action={formAction} className="card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="full_name" className="label">Nome completo *</label>
          <input id="full_name" name="full_name" required maxLength={200} defaultValue={initialData?.full_name ?? ""} className="input" placeholder="Nome do proprietário" />
        </div>
        <div>
          <label htmlFor="document" className="label">Documento (CPF/CNPJ)</label>
          <MaskedInput mask="cpfcnpj" id="document" name="document" defaultValue={initialData?.document} className="input" placeholder="000.000.000-00" />
        </div>
        <div>
          <label htmlFor="is_active" className="label">Situação</label>
          <select id="is_active" name="is_active" defaultValue={initialData && !initialData.is_active ? "inactive" : "active"} className="input">
            <option value="active">Ativo</option>
            <option value="inactive">Inativo</option>
          </select>
        </div>
        <div>
          <label htmlFor="email" className="label">E-mail</label>
          <input id="email" name="email" type="email" defaultValue={initialData?.email ?? ""} className="input" placeholder="proprietario@email.com" />
        </div>
        <div>
          <label htmlFor="phone" className="label">Telefone / WhatsApp</label>
          <MaskedInput mask="phone" id="phone" name="phone" defaultValue={initialData?.phone} className="input" placeholder="(11) 99999-9999" />
        </div>
        <div className="sm:col-span-2 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Dados para o contrato de locação</h3>
          <p className="mt-1 text-xs text-muted">Informações complementares do locador usadas no documento automático.</p>
        </div>
        {([['rg','RG'],['nationality','Nacionalidade'],['marital_status','Estado civil'],['profession','Profissão']] as const).map(([key,label]) => (
          <div key={key}>
            <label htmlFor={`owner_${key}`} className="label">{label}</label>
            <input id={`owner_${key}`} name={`document_${key}`} defaultValue={initialData?.document_data?.[key] ?? ''} className="input" />
          </div>
        ))}
        <AddressWithCep idPrefix="owner" name="document_address" label="Endereço residencial" defaultValue={initialData?.document_data?.address} />
        <div className="sm:col-span-2">
          <label htmlFor="notes" className="label">Observações</label>
          <textarea id="notes" name="notes" rows={4} maxLength={2000} defaultValue={initialData?.notes ?? ""} className="input" placeholder="Informações adicionais" />
        </div>
      </div>
      {state.error ? <p className="alert alert-error" role="alert">{state.error}</p> : null}
      <SubmitButton pendingLabel="Salvando..." className="btn btn-primary btn-lg">{submitLabel}</SubmitButton>
    </form>
  );
}
