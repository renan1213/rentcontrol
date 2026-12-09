"use client";

import type { JSX } from "react";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import type { TenantFormState } from "@/app/(app)/inquilinos/actions";
import type { TenantRow } from "@/lib/domain/types";

import { AddressWithCep } from "@/components/ui/address-with-cep";
import { MaskedInput } from "@/components/ui/masked-input";
import { TENANT_STATUS_OPTIONS } from "@/lib/domain/labels";

type TenantFormProps = {
  action: (state: TenantFormState, formData: FormData) => Promise<TenantFormState>;
  initialData?: TenantRow | null;
  submitLabel: string;
};

const initialState: TenantFormState = { error: null };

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

export function TenantForm({ action, initialData, submitLabel }: TenantFormProps): JSX.Element {
  const [state, formAction] = useActionState(action, initialState);

  return (
    <form action={formAction} className="card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="full_name" className="block text-sm font-medium text-foreground">
            Nome completo *
          </label>
          <input
            id="full_name"
            name="full_name"
            required
            defaultValue={initialData?.full_name ?? ""}
            className="input"
            placeholder="Nome do inquilino"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="document" className="block text-sm font-medium text-foreground">
            Documento (CPF/CNPJ)
          </label>
          <MaskedInput
            mask="cpfcnpj"
            id="document"
            name="document"
            defaultValue={initialData?.document}
            className="input"
            placeholder="000.000.000-00"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="status" className="block text-sm font-medium text-foreground">
            Status
          </label>
          <select
            id="status"
            name="status"
            defaultValue={initialData?.status ?? "active"}
            className="input"
          >
            {TENANT_STATUS_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="email" className="block text-sm font-medium text-foreground">
            E-mail
          </label>
          <input
            id="email"
            name="email"
            type="email"
            defaultValue={initialData?.email ?? ""}
            className="input"
            placeholder="inquilino@email.com"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="phone" className="block text-sm font-medium text-foreground">
            Telefone / WhatsApp
          </label>
          <MaskedInput
            mask="phone"
            id="phone"
            name="phone"
            defaultValue={initialData?.phone}
            className="input"
            placeholder="(11) 99999-9999"
          />
        </div>

        <div className="sm:col-span-2 border-t border-border pt-4">
          <h3 className="text-sm font-semibold">Dados para o contrato de locação</h3>
          <p className="mt-1 text-xs text-muted">Informações complementares do locatário usadas no documento automático.</p>
        </div>
        {([['rg','RG'],['nationality','Nacionalidade'],['marital_status','Estado civil'],['profession','Profissão'],['birth_date','Data de nascimento'],['birthplace','Naturalidade']] as const).map(([key,label]) => (
          <div key={key}>
            <label htmlFor={`tenant_${key}`} className="label">{label}</label>
            <input id={`tenant_${key}`} name={`document_${key}`} type={key === 'birth_date' ? 'date' : 'text'} defaultValue={initialData?.document_data?.[key] ?? ''} className="input" />
          </div>
        ))}
        <AddressWithCep idPrefix="tenant" name="document_address" label="Endereço residencial" defaultValue={initialData?.document_data?.address} />
        <div className="space-y-1.5 sm:col-span-2">
          <label htmlFor="notes" className="block text-sm font-medium text-foreground">
            Observações
          </label>
          <textarea
            id="notes"
            name="notes"
            rows={4}
            defaultValue={initialData?.notes ?? ""}
            className="input"
            placeholder="Informações adicionais sobre o inquilino"
          />
        </div>
      </div>

      {state.error ? (
        <p className="alert alert-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <SubmitButton label={submitLabel} />
      </div>
    </form>
  );
}
