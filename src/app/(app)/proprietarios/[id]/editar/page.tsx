import type { Metadata } from "next";
import type { JSX } from "react";

import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";

import { getOwner, updateOwnerAction } from "@/app/(app)/proprietarios/actions";
import { OwnerForm } from "@/app/(app)/proprietarios/owner-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Editar proprietário" };
export const instant = false;

type PageProps = { params: Promise<{ id: string }> };

export default async function EditarProprietarioPage({ params }: PageProps): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const { data, error } = await getOwner(id);
  if (error) return <p className="alert alert-error" role="alert">{error}</p>;
  if (!data) notFound();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Proprietários"
        title="Editar proprietário"
        actions={<Link href={`/proprietarios/${data.id}`} className="btn btn-secondary">Voltar</Link>}
      />
      <OwnerForm action={updateOwnerAction.bind(null, data.id)} initialData={data} submitLabel="Salvar alterações" />
    </div>
  );
}
