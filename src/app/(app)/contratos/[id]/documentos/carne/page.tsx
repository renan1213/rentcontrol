import type { JSX } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getContract } from "@/app/(app)/contratos/actions";
import { createClient } from "@/lib/supabase/server";
import { formatDateBR } from "@/lib/format/date";
import { formatAddress, titleCase } from "@/lib/format/document-text";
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
          <p className="text-sm font-semibold text-slate-900">Capa do carnê</p>
          <p className="mt-0.5 text-xs text-slate-500">Uma folha com os dados principais da locação.</p>
        </div>
        <PrintButton />
      </div>

      <article className="document-page rent-book-cover" aria-label="Capa do carnê de aluguel">
        <div className="rent-book-cover__topline">
          <span className="rent-book-cover__brand-mark" aria-hidden="true">RC</span>
          <span className="rent-book-cover__brand">RENTCONTROL</span>
          <span className="rent-book-cover__tag">LOCAÇÃO</span>
        </div>

        <div className="rent-book-cover__content">
          <p className="rent-book-cover__eyebrow">DOCUMENTO DO LOCATÁRIO</p>
          <h1>CARNÊ DE<br />ALUGUEL</h1>
          <p className="rent-book-cover__intro">Identificação da locação</p>

          <div className="rent-book-cover__details">
            <div className="rent-book-cover__field rent-book-cover__field--tenant">
              <span>INQUILINO(A)</span>
              <strong>{tenant.full_name}</strong>
            </div>
            <div className="rent-book-cover__field">
              <span>ENDEREÇO DO IMÓVEL</span>
              <strong>{address}</strong>
            </div>
            <div className="rent-book-cover__field rent-book-cover__field--date">
              <span>DATA DE ENTRADA</span>
              <strong>{formatDateBR(contract.start_date)}</strong>
            </div>
          </div>
        </div>

        <footer className="rent-book-cover__footer">
          <span>CONTROLE DE LOCAÇÃO</span>
          <span>GUARDE ESTE CARNÊ</span>
        </footer>
      </article>
    </main>
  );
}
