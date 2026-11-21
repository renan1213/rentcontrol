import type { JSX } from "react";
import type { Metadata } from "next";

import { connection } from "next/server";
import { redirect } from "next/navigation";

import { getServerUser } from "@/lib/supabase/session";

import { ResetPasswordForm } from "./reset-form";



export const metadata: Metadata = {
  title: "Redefinir senha",
};

export const instant = false;


export default async function ResetPasswordPage(): Promise<JSX.Element> {
  await connection();
  const user = await getServerUser();


  if (!user) {
    redirect("/login?mensagem=sessao-invalida");
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Redefinir senha</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Defina uma nova senha para sua conta. Após salvar, você precisará entrar novamente.
        </p>
      </div>

      <ResetPasswordForm />
    </div>
  );
}
