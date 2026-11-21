import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";
import { notFound } from "next/navigation";

import { getTenant, updateTenantAction } from "@/app/(app)/inquilinos/actions";
import { TenantForm } from "@/app/(app)/inquilinos/tenant-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Editar inquilino" };
export const instant = false;

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarInquilinoPage({ params }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const { data, error } = await getTenant(id);

  if (error) {
    return <p className="alert alert-error" role="alert">{error}</p>;
  }
  if (!data) {
    notFound();
  }

  const action = updateTenantAction.bind(null, data.id);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inquilinos"
        title="Editar inquilino"
        description="Atualize os dados cadastrais do inquilino."
        actions={<Link href={`/inquilinos/${data.id}`} className="btn btn-secondary">Voltar</Link>}
      />
      <TenantForm action={action} initialData={data} submitLabel="Salvar alterações" />
    </div>
  );
}
