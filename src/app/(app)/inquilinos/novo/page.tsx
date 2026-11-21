import type { JSX } from "react";
import type { Metadata } from "next";

import Link from "next/link";
import { connection } from "next/server";

import { createTenantAction } from "@/app/(app)/inquilinos/actions";
import { TenantForm } from "@/app/(app)/inquilinos/tenant-form";
import { PageHeader } from "@/components/domain/page-header";

export const metadata: Metadata = { title: "Novo inquilino" };
export const instant = false;

export default async function NovoInquilinoPage(): Promise<JSX.Element> {
  await connection();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Inquilinos"
        title="Novo inquilino"
        description="Cadastre os dados do inquilino para usar nos contratos."
        actions={<Link href="/inquilinos" className="btn btn-secondary">Voltar</Link>}
      />
      <TenantForm action={createTenantAction} submitLabel="Salvar inquilino" />
    </div>
  );
}
