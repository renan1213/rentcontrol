import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Termos de uso",
};

export const instant = false;

export default async function TermosPage(): Promise<JSX.Element> {
  await connection();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">Termos de uso</h1>
        <p className="mt-2 text-sm leading-6 text-muted">Regras gerais de uso do RentControl.</p>
      </div>

      <p className="alert alert-warning">
        Texto de exemplo, provisório. Substitua pelo texto jurídico oficial antes de publicar.
        Este conteúdo não é aconselhamento jurídico.
      </p>

      <div className="space-y-4 text-sm leading-6 text-muted">
        <section>
          <h2 className="font-semibold text-foreground">Uso da conta</h2>
          <p className="mt-1">
            Cada pessoa utiliza o serviço com sua própria conta e é responsável pelas informações que cadastra.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Dados e acesso</h2>
          <p className="mt-1">
            As informações de cada conta ficam separadas das demais. Consulte a política de privacidade para saber
            quais dados são coletados.
          </p>
        </section>
        <section>
          <h2 className="font-semibold text-foreground">Alterações</h2>
          <p className="mt-1">
            Estas regras podem ser atualizadas para acompanhar mudanças no serviço.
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
