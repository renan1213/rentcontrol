import type { JSX } from "react";
import type { Metadata } from "next";

import { connection } from "next/server";

import { CadastroForm } from "./cadastro-form";

export const metadata: Metadata = {
  title: "Criar conta",
};

export const instant = false;

export default async function CadastroPage(): Promise<JSX.Element> {
  await connection();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Criar sua conta</h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          Preencha seus dados para começar. A confirmação será enviada por e-mail.
        </p>
      </div>

      <CadastroForm />
    </div>
  );
}
