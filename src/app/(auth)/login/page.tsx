import type { JSX } from "react";
import type { Metadata } from "next";

import { connection } from "next/server";

import { sanitizeRedirectPath } from "@/lib/auth/redirect";

import { LoginForm } from "./login-form";



export const metadata: Metadata = {
  title: "Entrar",
};

export const instant = false;


type LoginPageProps = {
  searchParams: Promise<{
    redirectTo?: string;
    mensagem?: string;
  }>;
};

function getFeedbackMessage(code?: string): string | null {
  if (code === "senha-atualizada") {
    return "Senha atualizada com sucesso. Faça login com sua nova senha.";
  }
  if (code === "link-invalido") {
    return "O link de recuperação é inválido ou expirou. Solicite um novo acesso.";
  }
  if (code === "sessao-invalida") {
    return "Sua sessão de redefinição não é válida. Solicite um novo link de recuperação.";
  }
  if (code === "conta-desativada") {
    return "Esta conta está desativada. Entre em contato com o administrador.";
  }
  if (code === "perfil-indisponivel") {
    return "Não foi possível validar seu perfil de acesso. Tente novamente ou contate o administrador.";
  }
  return null;
}

export default async function LoginPage({ searchParams }: LoginPageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;

  const redirectTo = sanitizeRedirectPath(params.redirectTo, "/dashboard");
  const feedback = getFeedbackMessage(params.mensagem);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Acessar sua conta</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Entre com seu e-mail e senha para acessar o painel interno.
        </p>
      </div>

      {feedback ? (
        <p className="alert alert-success">
          {feedback}
        </p>
      ) : null}

      <LoginForm redirectTo={redirectTo} allowSignup={process.env.ALLOW_PUBLIC_SIGNUP === "true"} />
    </div>
  );
}
