import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { getContract, listContractOptions, updateContractAction } from "@/app/(app)/contratos/actions";
import { ContractForm } from "@/app/(app)/contratos/contract-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Editar contrato" };
export const instant = false;

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarContratoPage({ params }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const [{ data, error }, options] = await Promise.all([getContract(id), listContractOptions()]);

  if (error) {
    return <p className="alert alert-error" role="alert">{error}</p>;
  }
  if (!data) {
    notFound();
  }

  const action = updateContractAction.bind(null, data.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contratos"
        title="Editar contrato"
        description="Atualize vínculos, valores, datas e status do contrato."
        actions={<Link href={`/contratos/${data.id}`} className="btn btn-secondary">Voltar</Link>}
      />
      <ContractForm action={action} properties={options.properties} tenants={options.tenants} initialData={data} submitLabel="Salvar alterações" />
    </div>
  );
}
