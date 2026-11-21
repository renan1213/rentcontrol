"use client";

import type { JSX } from "react";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import {
  generateRentChargesAction,
  type GenerateChargesState,
} from "@/app/(app)/cobrancas/actions";

type GenerateChargesFormProps = {
  defaultCompetence: string;
};

const initialState: GenerateChargesState = { error: null, success: null };

function SubmitButton(): JSX.Element {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary btn-lg"
    >
      {pending ? "Gerando..." : "Gerar cobranças"}
    </button>
  );
}

export function GenerateChargesForm({ defaultCompetence }: GenerateChargesFormProps): JSX.Element {
  const [state, formAction] = useActionState(generateRentChargesAction, initialState);

  return (
    <form action={formAction} className="card space-y-4 p-4 sm:p-5">
      <div className="grid gap-3 sm:grid-cols-[220px_auto] sm:items-end">
        <div className="space-y-1.5">
          <label htmlFor="competence" className="block text-sm font-medium text-foreground">
            Competência (AAAA-MM)
          </label>
          <input
            id="competence"
            name="competence"
            type="month"
            required
            defaultValue={defaultCompetence}
            className="input"
          />
        </div>
        <div className="flex items-end">
          <SubmitButton />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Gera cobranças faltantes para contratos ativos vigentes na competência selecionada, sem duplicar cobranças existentes.
      </p>

      {state.error ? (
        <p className="alert alert-error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state.success ? (
        <p className="alert alert-success" role="status">
          {state.success}
        </p>
      ) : null}
    </form>
  );
}
