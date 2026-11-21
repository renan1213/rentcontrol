"use client";

import type { JSX } from "react";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import type { SignupFormState } from "@/app/(auth)/cadastro/actions";

import { signupAction } from "@/app/(auth)/cadastro/actions";

const initialState: SignupFormState = {
  status: "idle",
  message: null,
  fieldErrors: {},
};

function SubmitButton(): JSX.Element {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary btn-lg btn-block"
    >
      {pending ? "Criando conta..." : "Criar conta"}
    </button>
  );
}

export function CadastroForm(): JSX.Element {
  const [state, formAction] = useActionState(signupAction, initialState);
  const errors = state.fieldErrors;

  if (state.status === "success") {
    return (
      <div className="space-y-4">
        <p className="alert alert-success" role="status">
          {state.message}
        </p>
        <div className="text-center">
          <Link href="/login" className="text-sm font-medium text-accent hover:underline">
            Ir para o login
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <div className="space-y-1.5">
        <label htmlFor="fullName" className="block text-sm font-medium text-foreground">
          Nome completo
        </label>
        <input
          id="fullName"
          name="fullName"
          type="text"
          autoComplete="name"
          maxLength={200}
          required
          aria-invalid={errors.fullName ? true : undefined}
          aria-describedby={errors.fullName ? "cadastro-fullName-error" : undefined}
          className="input"
          placeholder="Seu nome completo"
        />
        {errors.fullName ? (
          <p id="cadastro-fullName-error" className="text-xs text-danger">
            {errors.fullName}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="phone" className="block text-sm font-medium text-foreground">
          Telefone <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <input
          id="phone"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={30}
          aria-invalid={errors.phone ? true : undefined}
          aria-describedby={errors.phone ? "cadastro-phone-error" : undefined}
          className="input"
          placeholder="(00) 00000-0000"
        />
        {errors.phone ? (
          <p id="cadastro-phone-error" className="text-xs text-danger">
            {errors.phone}
          </p>
        ) : null}
      </div>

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
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={errors.email ? "cadastro-email-error" : undefined}
          className="input"
          placeholder="seu@email.com"
        />
        {errors.email ? (
          <p id="cadastro-email-error" className="text-xs text-danger">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium text-foreground">
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={errors.password ? true : undefined}
          aria-describedby={errors.password ? "cadastro-password-error" : undefined}
          className="input"
          placeholder="••••••••"
        />
        {errors.password ? (
          <p id="cadastro-password-error" className="text-xs text-danger">
            {errors.password}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <label htmlFor="confirmPassword" className="block text-sm font-medium text-foreground">
          Confirmar senha
        </label>
        <input
          id="confirmPassword"
          name="confirmPassword"
          type="password"
          autoComplete="new-password"
          required
          aria-invalid={errors.confirmPassword ? true : undefined}
          aria-describedby={errors.confirmPassword ? "cadastro-confirmPassword-error" : undefined}
          className="input"
          placeholder="Repita a senha"
        />
        {errors.confirmPassword ? (
          <p id="cadastro-confirmPassword-error" className="text-xs text-danger">
            {errors.confirmPassword}
          </p>
        ) : null}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-start gap-2.5">
          <input
            id="terms"
            name="terms"
            type="checkbox"
            value="aceito"
            required
            aria-invalid={errors.terms ? true : undefined}
            aria-describedby={errors.terms ? "cadastro-terms-error" : undefined}
            className="mt-1 h-4 w-4"
          />
          <label htmlFor="terms" className="text-sm leading-6 text-muted">
            Li e aceito os termos de uso e a política de privacidade.
          </label>
        </div>
        {errors.terms ? (
          <p id="cadastro-terms-error" className="text-xs text-danger">
            {errors.terms}
          </p>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Consulte os{" "}
          <Link href="/termos" className="font-medium text-accent hover:underline">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/privacidade" className="font-medium text-accent hover:underline">
            política de privacidade
          </Link>
          .
        </p>
      </div>

      {state.message ? (
        <p
          className={`alert ${state.status === "error" ? "alert-error" : "alert-info"}`}
          role={state.status === "error" ? "alert" : "status"}
        >
          {state.message}
        </p>
      ) : null}

      <SubmitButton />

      <p className="text-center text-sm text-muted">
        Já tem uma conta?{" "}
        <Link href="/login" className="font-medium text-accent hover:underline">
          Entrar
        </Link>
      </p>
    </form>
  );
}
