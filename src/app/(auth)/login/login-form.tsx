"use client";

import type { JSX } from "react";

import Link from "next/link";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";

import type { LoginFormState } from "@/app/(auth)/login/actions";

import { loginAction } from "@/app/(auth)/login/actions";

const initialState: LoginFormState = {
  error: null,
};

function SubmitButton(): JSX.Element {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      className="btn btn-primary btn-lg btn-block"
    >
      {pending ? "Entrando..." : "Entrar"}
    </button>
  );
}

type LoginFormProps = {
  redirectTo: string;
  allowSignup?: boolean;
};

export function LoginForm({ redirectTo, allowSignup = false }: LoginFormProps): JSX.Element {
  const [state, formAction] = useActionState(loginAction, initialState);
  const recoverHref =
    redirectTo && redirectTo !== "/dashboard"
      ? `/recuperar-senha?redirectTo=${encodeURIComponent(redirectTo)}`
      : "/recuperar-senha";

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="redirectTo" value={redirectTo} />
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
      <div className="space-y-1.5">
        <label htmlFor="password" className="block text-sm font-medium text-foreground">
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="input"
          placeholder="••••••••"
        />
      </div>

      {state.error ? (
        <p className="alert alert-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <SubmitButton />

      <div className="pt-1 text-center">
        <Link href={recoverHref} className="text-sm font-medium text-accent hover:underline">
          Esqueci minha senha
        </Link>
      </div>

      {allowSignup ? (
        <p className="text-center text-sm text-muted">
          Ainda não tem conta?{" "}
          <Link href="/cadastro" className="font-medium text-accent hover:underline">Cadastre-se</Link>
        </p>
      ) : null}
    </form>
  );
}
