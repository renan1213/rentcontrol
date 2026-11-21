import type { Metadata } from "next";
import type { JSX } from "react";

import Link from "next/link";
import { connection } from "next/server";

import { createOwnerAction } from "@/app/(app)/proprietarios/actions";
import { OwnerForm } from "@/app/(app)/proprietarios/owner-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Novo proprietário" };
export const instant = false;

export default async function NovoProprietarioPage(): Promise<JSX.Element> {
  await connection();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Proprietários"
        title="Novo proprietário"
        description="Cadastre os dados do proprietário para vincular aos imóveis."
        actions={<Link href="/proprietarios" className="btn btn-secondary">Voltar</Link>}
      />
      <OwnerForm action={createOwnerAction} submitLabel="Salvar proprietário" />
    </div>
  );
}
