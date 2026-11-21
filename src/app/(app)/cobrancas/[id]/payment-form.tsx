"use client";

import type { JSX } from "react";

import { useActionState, useEffect, useRef } from "react";
import { useFormStatus } from "react-dom";

import {
  registerPaymentAction,
  type RegisterPaymentState,
} from "@/app/(app)/cobrancas/actions";

type PaymentFormProps = {
  chargeId: string;
};

const initialState: RegisterPaymentState = { error: null, success: null };

function SubmitButton(): JSX.Element {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary btn-lg btn-block"
    >
      {pending ? "Registrando..." : "Registrar pagamento"}
    </button>
  );
}

export function PaymentForm({ chargeId }: PaymentFormProps): JSX.Element {
  const action = registerPaymentAction.bind(null, chargeId);
  const [state, formAction] = useActionState(action, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="space-y-3">
      <div className="space-y-1.5">
        <label htmlFor="amount" className="block text-sm font-medium text-foreground">
          Valor
        </label>
        <input
          id="amount"
          name="amount"
          type="text"
          inputMode="decimal"
          required
          placeholder="0,00"
          className="input"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="paid_at" className="block text-sm font-medium text-foreground">
          Data do pagamento
        </label>
        <input
          id="paid_at"
          name="paid_at"
          type="date"
          required
          className="input"
        />
      </div>

      <div className="space-y-1.5">
        <label htmlFor="method" className="block text-sm font-medium text-foreground">
          Método
        </label>
        <select
          id="method"
          name="method"
          required
          defaultValue=""
          className="input"
        >
          <option value="" disabled>
            Selecione
          </option>
          <option value="pix">PIX</option>
          <option value="dinheiro">Dinheiro</option>
          <option value="transferencia">Transferência</option>
          <option value="outras">Outras</option>
        </select>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="notes" className="block text-sm font-medium text-foreground">
          Observações (opcional)
        </label>
        <textarea
          id="notes"
          name="notes"
          rows={3}
          maxLength={1000}
          placeholder="Ex.: comprovante enviado por WhatsApp"
          className="input"
        />
      </div>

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

      <SubmitButton />
    </form>
  );
}
