import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Política de privacidade",
};

export const instant = false;

export default async function PrivacidadePage(): Promise<JSX.Element> {
  await connection();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Política de privacidade</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Como o RentControl trata os dados da sua conta.</p>
      </div>

      <p className="alert alert-warning">
        Texto de exemplo, provisório. Substitua pelo texto jurídico oficial antes de publicar.
        Este conteúdo não é aconselhamento jurídico.
      </p>

      <div className="space-y-4 text-sm leading-6 text-muted">
        <section>
          <h2 className="font-semibold text-foreground">Dados coletados</h2>
          <p className="mt-1">
            No cadastro, coletamos nome, e-mail e, se informado, telefone. A senha é armazenada pelo serviço de
            autenticação.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Uso dos dados</h2>
          <p className="mt-1">
            Os dados servem para criar e manter sua conta, enviar a confirmação de cadastro e permitir o uso do painel.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Isolamento e compartilhamento</h2>
          <p className="mt-1">
            As informações de cada conta ficam isoladas das demais e não são usadas para outros fins.
          </p>
        </section>
      </div>

      <div className="text-center">
        <Link href="/cadastro" className="text-sm font-medium text-accent hover:underline">
          Voltar para o cadastro
        </Link>
      </div>
    </div>
  );
}
