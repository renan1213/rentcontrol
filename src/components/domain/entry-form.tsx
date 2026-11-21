"use client";

import type { JSX } from "react";

import { useActionState } from "react";

import type { CategoryOption, EntryFormState, EntryKind, EntryRow, PropertyOption } from "@/app/(app)/lancamentos/config";

import { ENTRY_CONFIG } from "@/app/(app)/lancamentos/config";
import { SubmitButton } from "@/components/ui/submit-button";
import { centsToInputValue } from "@/lib/format/money";

type EntryFormProps = {
  kind: EntryKind;
  action: (state: EntryFormState, formData: FormData) => Promise<EntryFormState>;
  categories: CategoryOption[];
  properties: PropertyOption[];
  initialData?: EntryRow | null;
  defaultDate: string;
  submitLabel: string;
};

const initialState: EntryFormState = { error: null };

export function EntryForm({ kind, action, categories, properties, initialData, defaultDate, submitLabel }: EntryFormProps): JSX.Element {
  const config = ENTRY_CONFIG[kind];
  const [state, formAction] = useActionState(action, initialState);
  const amountDefault = initialData ? centsToInputValue(Math.round(Number(initialData.amount) * 100)) : "";

  return (
    <form action={formAction} className="card space-y-5 p-5 sm:p-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="description" className="label">Descrição *</label>
          <input id="description" name="description" required maxLength={200} defaultValue={initialData?.description ?? ""} className="input" placeholder={kind === "revenue" ? "Ex.: Taxa de administração" : "Ex.: Manutenção hidráulica"} />
        </div>
        <div>
          <label htmlFor="amount" className="label">Valor (R$) *</label>
          <input id="amount" name="amount" required inputMode="decimal" defaultValue={amountDefault} className="input" placeholder="0,00" />
        </div>
        <div>
          <label htmlFor="date" className="label">Data *</label>
          <input id="date" name="date" type="date" required defaultValue={initialData?.date ?? defaultDate} className="input" />
        </div>
        <div>
          <label htmlFor="status" className="label">Situação *</label>
          <select id="status" name="status" defaultValue={initialData?.status ?? config.doneStatus} className="input">
            {config.statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="property_id" className="label">Imóvel</label>
          <select id="property_id" name="property_id" defaultValue={initialData?.property_id ?? ""} className="input">
            <option value="">Sem imóvel vinculado</option>
            {properties.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="category_id" className="label">Categoria</label>
          <select id="category_id" name="category_id" defaultValue={initialData?.category_id ?? ""} className="input">
            <option value="">Sem categoria</option>
            {categories.map((cat) => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="new_category" className="label">Ou criar nova categoria</label>
          <input id="new_category" name="new_category" maxLength={80} className="input" placeholder="Nome da nova categoria" />
          <p className="hint">Se preenchido, substitui a categoria selecionada.</p>
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notes" className="label">Observações</label>
          <textarea id="notes" name="notes" rows={3} maxLength={2000} defaultValue={initialData?.notes ?? ""} className="input" />
        </div>
      </div>
      {state.error ? <p className="alert alert-error" role="alert">{state.error}</p> : null}
      <SubmitButton pendingLabel="Salvando..." className="btn btn-primary btn-lg">{submitLabel}</SubmitButton>
    </form>
  );
}
