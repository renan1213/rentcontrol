import type { JSX } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getContract } from "@/app/(app)/contratos/actions";
import { createClient } from "@/lib/supabase/server";
import { formatDateBR } from "@/lib/format/date";
import { formatAddress, titleCase } from "@/lib/format/document-text";
import { formatBRL } from "@/lib/format/currency";
import { PrintButton } from "@/components/documents/print-button";
import "@/components/documents/document-print.css";

type Props = { params: Promise<{ id: string }> };

export default async function RentBookPage({ params }: Props): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const { data: contract } = await getContract(id);
  if (!contract) notFound();

  const supabase = await createClient();
  const [{ data: property }, { data: tenant }] = await Promise.all([
    supabase
      .from("properties")
      .select("title,address_line,neighborhood,city,state,postal_code")
      .eq("id", contract.property_id)
      .single(),
    supabase.from("tenants").select("full_name").eq("id", contract.tenant_id).single(),
  ]);

  if (!property || !tenant) notFound();

  const address = formatAddress(property) || titleCase(property.title);

  return (
    <main className="rent-book-screen min-h-screen bg-slate-100 p-4 sm:p-8">
      <div className="document-toolbar mx-auto mb-5 flex max-w-[210mm] items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Recibo de aluguel</p>
          <p className="mt-0.5 text-xs text-slate-500">Identificação da locação em uma única folha.</p>
        </div>
        <PrintButton />
      </div>

      <article className="document-page rent-book-cover" aria-label="Recibo de aluguel">
        <h1>RECIBO DE ALUGUEL</h1>

        <div className="rent-book-cover__body">
          <div className="rent-book-cover__fields">
            <div className="rent-book-cover__name-row">
              <p className="rent-book-cover__tenant">{tenant.full_name}</p>
              <p className="rent-book-cover__amount">VALOR R$: {formatBRL(contract.rent_amount)}</p>
            </div>
            <p className="rent-book-cover__address">{address}</p>
            <p className="rent-book-cover__date">DATA DE ENTRADA: {formatDateBR(contract.start_date)}</p>
          </div>

          <Image
            className="rent-book-cover__house"
            src="/images/rent-cover-house.gif"
            alt="Ilustração de uma casa"
            width={660}
            height={880}
            unoptimized
          />
        </div>
      </article>
    </main>
  );
}
