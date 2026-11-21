import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { createPropertyAction, listPropertyOwners } from "@/app/(app)/imoveis/actions";
import { PropertyForm } from "@/app/(app)/imoveis/property-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Novo imóvel" };
export const instant = false;

export default async function NovoImovelPage(): Promise<JSX.Element> {
  await connection();
  const { data: owners } = await listPropertyOwners();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Imóveis"
        title="Novo imóvel"
        description="Cadastre o imóvel e, se necessário, vincule ou crie um proprietário para este cadastro."
        actions={<Link href="/imoveis" className="btn btn-secondary">Voltar</Link>}
      />
      <PropertyForm action={createPropertyAction} owners={owners} submitLabel="Salvar imóvel" />
    </div>
  );
}
