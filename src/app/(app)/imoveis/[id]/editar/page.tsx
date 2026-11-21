import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { getProperty, listPropertyOwners, updatePropertyAction } from "@/app/(app)/imoveis/actions";
import { PropertyForm } from "@/app/(app)/imoveis/property-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Editar imóvel" };
export const instant = false;

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarImovelPage({ params }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const [{ data, error }, ownersResult] = await Promise.all([getProperty(id), listPropertyOwners()]);

  if (error) {
    return <p className="alert alert-error" role="alert">{error}</p>;
  }
  if (!data) {
    notFound();
  }

  const action = updatePropertyAction.bind(null, data.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Imóveis"
        title="Editar imóvel"
        description="Atualize os dados do imóvel e o vínculo com proprietário, se necessário."
        actions={<Link href={`/imoveis/${data.id}`} className="btn btn-secondary">Voltar</Link>}
      />
      <PropertyForm action={action} owners={ownersResult.data} initialData={data} submitLabel="Salvar alterações" />
    </div>
  );
}
