import type { Metadata } from "next";
import type { JSX } from "react";

import { Info } from "lucide-react";
import { connection } from "next/server";

import { loadSettings } from "@/app/(app)/configuracoes/actions";
import {
  AccountInfo,
  InterfacePreferences,
  PixForm,
  ProfileForm,
  TemplateForm,
} from "@/app/(app)/configuracoes/settings-forms";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Configurações" };
export const instant = false;

export default async function ConfiguracoesPage(): Promise<JSX.Element> {
  await connection();
  const { data, error } = await loadSettings();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Sistema" title="Configurações" description="Gerencie seus dados, o recebimento via PIX e as preferências de navegação." />
      {error || !data ? (
        <p className="alert alert-error" role="alert">{error ?? "Não foi possível carregar as configurações."}</p>
      ) : (
        <>
          <AccountInfo data={data} />
          <ProfileForm data={data} />
          <PixForm data={data} />
          <TemplateForm data={data} />
          <InterfacePreferences />
          <section className="card flex gap-3 p-5 text-sm text-muted">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            <p>
              Preferências financeiras avançadas (como dia de vencimento padrão ou multa por atraso) exigiriam novas colunas na tabela de
              configurações. Elas não foram criadas para preservar o schema atual; a proposta está documentada nas pendências do projeto.
            </p>
          </section>
        </>
      )}
    </div>
  );
}
