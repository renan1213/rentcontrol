"use client";

import type { JSX } from "react";
import { useActionState, useState } from "react";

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

type CnpjResponse = {
  razao_social?: string;
  nome_fantasia?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  municipio?: string;
  uf?: string;
  cep?: string;
  email?: string;
  ddd_telefone_1?: string;
  ddd_telefone_2?: string;
};

const initialState: OwnerFormState = { error: null };

function cnpjCharacters(value: string): string {
  return value.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 14);
}

export function OwnerForm({ action, initialData, submitLabel }: OwnerFormProps): JSX.Element {
  const [state, formAction] = useActionState(action, initialState);
  const initialType = initialData?.document_data?.person_type === "company"
    || cnpjCharacters(initialData?.document ?? "").length === 14 ? "company" : "individual";
  const [personType, setPersonType] = useState<"individual" | "company">(initialType);
  const [companyName, setCompanyName] = useState(initialData?.full_name ?? "");
  const [companyAddress, setCompanyAddress] = useState(initialData?.document_data?.address ?? "");
  const [lookupStatus, setLookupStatus] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [companyEmail, setCompanyEmail] = useState(initialData?.email ?? "");
  const [companyPhone, setCompanyPhone] = useState(initialData?.phone ?? "");
  const [cnpjValue, setCnpjValue] = useState(initialType === "company" ? initialData?.document ?? "" : "");

  async function lookupCompany(maskedCnpj: string): Promise<void> {
    const cnpj = cnpjCharacters(maskedCnpj);
    if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj)) {
      setLookupStatus("Informe os 14 dígitos do CNPJ para consultar.");
      return;
    }
    setLookupBusy(true);
    setLookupStatus("Consultando dados empresariais...");
    try {
      const response = await fetch(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
        headers: { "Accept": "application/json" },
        cache: "no-store",
      });
      if (response.status === 404) {
        setLookupStatus("CNPJ não encontrado. Confira o número ou preencha os dados manualmente.");
        return;
      }
      if (response.status === 400) {
        setLookupStatus("CNPJ inválido. Confira os 14 dígitos.");
        return;
      }
      if (!response.ok) {
        setLookupStatus("Consulta temporariamente indisponível. Você pode preencher os dados manualmente.");
        return;
      }
      const data = (await response.json()) as CnpjResponse;
      const legalName = data.razao_social?.trim() || data.nome_fantasia?.trim();
      if (legalName) setCompanyName(legalName);
      const street = [data.logradouro, data.numero, data.complemento, data.bairro, [data.municipio, data.uf].filter(Boolean).join("-"), data.cep ? `CEP: ${data.cep.replace(/^(\d{5})(\d{3})$/, "$1-$2")}` : ""]
        .filter((part) => Boolean(part?.trim()))
        .join(", ");
      if (street) setCompanyAddress(street);
      if (data.email) setCompanyEmail(data.email);
      const phone = data.ddd_telefone_1 || data.ddd_telefone_2;
      if (phone) setCompanyPhone(phone.length >= 10 ? `(${phone.slice(0, 2)}) ${phone.slice(2)}` : phone);
      setLookupStatus("Dados encontrados. Confira e ajuste as informações antes de salvar.");
    } catch {
      setLookupStatus("Não foi possível consultar agora. Confira sua conexão ou preencha manualmente.");
    } finally {
      setLookupBusy(false);
    }
  }

  return (
    <form action={formAction} className="card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <span className="label">Tipo de proprietário *</span>
          <div className="flex flex-wrap gap-3" role="group" aria-label="Tipo de proprietário">
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm ${personType === "individual" ? "border-accent bg-accent-soft font-semibold" : "border-border bg-surface"}`}>
              <input type="radio" name="person_type_choice" value="individual" checked={personType === "individual"} onChange={() => setPersonType("individual")} />
              Pessoa física
            </label>
            <label className={`flex cursor-pointer items-center gap-2 rounded-lg border px-4 py-3 text-sm ${personType === "company" ? "border-accent bg-accent-soft font-semibold" : "border-border bg-surface"}`}>
              <input type="radio" name="person_type_choice" value="company" checked={personType === "company"} onChange={() => setPersonType("company")} />
              Pessoa jurídica (empresa)
            </label>
          </div>
          <input type="hidden" name="person_type" value={personType} />
        </div>

        {personType === "company" ? (
          <>
            <div className="sm:col-span-2">
              <label htmlFor="full_name" className="label">Razão social / nome da empresa *</label>
              <input id="full_name" name="full_name" required maxLength={200} value={companyName} onChange={(event) => setCompanyName(event.target.value)} className="input" placeholder="Nome empresarial" />
            </div>
            <div>
              <label htmlFor="document" className="label">CNPJ *</label>
              <input id="document" name="document" value={cnpjValue} onChange={(event) => setCnpjValue(cnpjCharacters(event.target.value))} className="input" placeholder="00.000.000/0000-00" autoComplete="off" />
            </div>
            <div className="flex items-end">
              <button type="button" className="btn btn-secondary w-full" disabled={lookupBusy} onClick={(event) => {
                const form = event.currentTarget.form;
                const input = form?.elements.namedItem("document");
                if (input instanceof HTMLInputElement) void lookupCompany(input.value);
              }}>
                {lookupBusy ? "Consultando..." : "Buscar dados pelo CNPJ"}
              </button>
            </div>
            {lookupStatus ? <p className="hint sm:col-span-2" role="status" aria-live="polite">{lookupStatus}</p> : null}
            <div className="sm:col-span-2">
              <label htmlFor="company_address" className="label">Endereço da empresa</label>
              <input id="company_address" name="document_address" value={companyAddress} onChange={(event) => setCompanyAddress(event.target.value)} className="input" placeholder="Rua, número, bairro, cidade-UF e CEP" />
            </div>
          </>
        ) : (
          <>
            <div className="sm:col-span-2">
              <label htmlFor="full_name" className="label">Nome completo *</label>
              <input id="full_name" name="full_name" required maxLength={200} defaultValue={initialData?.full_name ?? ""} className="input" placeholder="Nome do proprietário" />
            </div>
            <div>
              <label htmlFor="document" className="label">CPF</label>
              <MaskedInput mask="cpfcnpj" id="document" name="document" defaultValue={initialType === "individual" ? initialData?.document : ""} className="input" placeholder="000.000.000-00" />
            </div>
            <div>
              <label htmlFor="is_active" className="label">Situação</label>
              <select id="is_active" name="is_active" defaultValue={initialData && !initialData.is_active ? "inactive" : "active"} className="input">
                <option value="active">Ativo</option>
                <option value="inactive">Inativo</option>
              </select>
            </div>
            <div className="sm:col-span-2 border-t border-border pt-4">
              <h3 className="text-sm font-semibold">Dados para o contrato de locação</h3>
              <p className="mt-1 text-xs text-muted">Informações complementares do locador usadas no documento automático.</p>
            </div>
            {([["rg","RG"],["nationality","Nacionalidade"],["marital_status","Estado civil"],["profession","Profissão"]] as const).map(([key,label]) => (
              <div key={key}>
                <label htmlFor={`owner_${key}`} className="label">{label}</label>
                <input id={`owner_${key}`} name={`document_${key}`} defaultValue={initialData?.document_data?.[key] ?? ""} className="input" />
              </div>
            ))}
            <AddressWithCep idPrefix="owner" name="document_address" label="Endereço residencial" defaultValue={initialData?.document_data?.address} />
          </>
        )}

        {personType === "company" ? (
          <>
            <div>
              <label htmlFor="is_active_company" className="label">Situação</label>
              <select id="is_active_company" name="is_active" defaultValue={initialData && !initialData.is_active ? "inactive" : "active"} className="input">
                <option value="active">Ativo</option>
                <option value="inactive">Inativo</option>
              </select>
            </div>
            <div>
              <label htmlFor="email_company" className="label">E-mail empresarial</label>
              <input id="email_company" name="email" type="email" value={companyEmail} onChange={(event) => setCompanyEmail(event.target.value)} className="input" placeholder="contato@empresa.com.br" />
            </div>
            <div>
              <label htmlFor="phone_company" className="label">Telefone / WhatsApp</label>
              <input id="phone_company" name="phone" value={companyPhone} onChange={(event) => setCompanyPhone(event.target.value)} className="input" placeholder="(00) 00000-0000" />
            </div>
          </>
        ) : (
          <>
            <div>
              <label htmlFor="email" className="label">E-mail</label>
              <input id="email" name="email" type="email" defaultValue={initialData?.email ?? ""} className="input" placeholder="proprietario@email.com" />
            </div>
            <div>
              <label htmlFor="phone" className="label">Telefone / WhatsApp</label>
              <MaskedInput mask="phone" id="phone" name="phone" defaultValue={initialData?.phone} className="input" placeholder="(11) 99999-9999" />
            </div>
          </>
        )}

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
