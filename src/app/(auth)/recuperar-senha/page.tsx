import type { JSX } from "react";
import type { Metadata } from "next";

import { connection } from "next/server";
import Link from "next/link";

import { sanitizeRedirectPath } from "@/lib/auth/redirect";

import { RecoverForm } from "./recover-form";



export const metadata: Metadata = {
  title: "Recuperar senha",
};

export const instant = false;


type RecoverPageProps = {
  searchParams: Promise<{
    redirectTo?: string;
  }>;
};

export default async function RecoverPasswordPage({
  searchParams,
}: RecoverPageProps): Promise<JSX.Element> {
  await connection();
  const params = await searchParams;

  const redirectTo = sanitizeRedirectPath(params.redirectTo, "/dashboard");
  const loginHref =
    redirectTo && redirectTo !== "/dashboard"
      ? `/login?redirectTo=${encodeURIComponent(redirectTo)}`
      : "/login";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Recuperar senha</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Informe seu e-mail para receber um link seguro de redefinição de senha.
        </p>
      </div>

      <RecoverForm />

      <div className="text-center">
        <Link href={loginHref} className="text-sm font-medium text-accent hover:underline">
          Voltar para o login
        </Link>
      </div>
    </div>
  );
}
