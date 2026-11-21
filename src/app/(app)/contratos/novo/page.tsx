import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { createContractAction, listContractOptions } from "@/app/(app)/contratos/actions";
import { ContractForm } from "@/app/(app)/contratos/contract-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Novo contrato" };
export const instant = false;

export default async function NovoContratoPage(): Promise<JSX.Element> {
  await connection();
  const { properties, tenants } = await listContractOptions();

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contratos"
        title="Novo contrato"
        description="Vincule um imóvel e um inquilino e defina valor, vencimento e vigência."
        actions={<Link href="/contratos" className="btn btn-secondary">Voltar</Link>}
      />
      <ContractForm action={createContractAction} properties={properties} tenants={tenants} submitLabel="Salvar contrato" />
    </div>
  );
}
