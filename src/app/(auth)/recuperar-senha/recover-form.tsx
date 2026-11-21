"use client";

import type { JSX } from "react";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import type { RecoverFormState } from "@/app/(auth)/recuperar-senha/actions";

import { requestPasswordResetAction } from "@/app/(auth)/recuperar-senha/actions";

const initialState: RecoverFormState = {
  status: "idle",
  message: null,
};

function SubmitButton(): JSX.Element {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary btn-lg btn-block"
    >
      {pending ? "Enviando..." : "Enviar instruções"}
    </button>
  );
}

export function RecoverForm(): JSX.Element {
  const [state, formAction] = useActionState(requestPasswordResetAction, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="email" className="block text-sm font-medium text-foreground">
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="input"
          placeholder="seu@email.com"
        />
      </div>

      {state.message ? (
        <p
          className={`rounded-xl border px-3 py-2 text-sm text-foreground ${
            state.status === "success"
              ? "border-accent/30 bg-accent-soft"
              : "border-danger/30 bg-danger/10"
          }`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      ) : null}

      <SubmitButton />
    </form>
  );
}
