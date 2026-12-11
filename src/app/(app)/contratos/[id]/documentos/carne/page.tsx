import type { JSX } from "react";
import Image from "next/image";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getContract } from "@/app/(app)/contratos/actions";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { currencyToWords } from "@/lib/format/currency-words";
import { formatAddress, titleCase } from "@/lib/format/document-text";
import { PrintButton } from "@/components/documents/print-button";
import "@/components/documents/document-print.css";

type Props = { params: Promise<{ id: string }> };

const months = [
  "JANEIRO", "FEVEREIRO", "MARÇO", "ABRIL", "MAIO", "JUNHO",
  "JULHO", "AGOSTO", "SETEMBRO", "OUTUBRO", "NOVEMBRO", "DEZEMBRO",
];

function dueDate(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate()));
}

function dateISO(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

type Period = { month: string; due: string; year: string };

type ReceiptProps = {
  name: string;
  address: string;
  amount: string;
  amountWords: string;
  month: string;
  due: string;
  city: string;
  year: string;
};

function Receipt({ name, address, amount, amountWords, month, due, city, year }: ReceiptProps): JSX.Element {
  return (
    <article className="receipt" aria-label={`Recibo de aluguel: ${month}`}>
      <section className="stub">
        <p className="receipt-stub-line">RECEBI DE: {name}</p>
        <p className="receipt-stub-line receipt-stub-value">VALOR: {amountWords} <small>({amount})</small></p>
        <p className="receipt-stub-line">END: {address}</p>
        <p className="receipt-stub-line">NO MÊS DE: {month.split(" / ")[0]}</p>
        <p className="receipt-stub-line">VENCIDO EM: {due}</p>
        <p className="receipt-stub-line receipt-signature">ASS: __________________________</p>
      </section>

      <section className="main">
        <h2>RECIBO DE ALUGUEL</h2>
        <div className="receipt-main-name-row">
          <p>{name}</p>
          <strong>VALOR R$: {amount.replace(/^R\$\s*/, "")}</strong>
        </div>
        <p className="receipt-main-address">{address}</p>
        <p>MÊS: {month.split(" / ")[0]}</p>
        <p>VENCIMENTO: {due}</p>
        <p className="receipt-main-date">{city.toUpperCase()} ____ de __________________ de {year}</p>
        <p className="receipt-main-signature">ASS: __________________________________________</p>
        <Image
          src="/images/rent-house.gif"
          alt=""
          width={220}
          height={220}
          unoptimized
          className="receipt-house"
        />
      </section>
    </article>
  );
}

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
  const city = titleCase(property.city) || "São Benedito";
  const start = new Date(`${contract.start_date}T12:00:00`);
  const periods: Period[] = [];

  // O carnê tem exatamente 12 competências, começando no mês de entrada.
  for (let index = 0; index < 12; index += 1) {
    const monthDate = new Date(start.getFullYear(), start.getMonth() + index, 1);
    const due = dueDate(monthDate.getFullYear(), monthDate.getMonth(), contract.due_day);
    periods.push({
      month: `${months[monthDate.getMonth()]} / ${monthDate.getFullYear()}`,
      due: formatDateBR(dateISO(due)),
      year: String(due.getFullYear()),
    });
  }

  // Dois recibos por folha: 12 meses resultam em 6 folhas de recibos.
  const sheets: Period[][] = [];
  for (let index = 0; index < periods.length; index += 2) {
    sheets.push(periods.slice(index, index + 2));
  }

  const amount = formatBRL(contract.rent_amount);
  const amountWords = currencyToWords(contract.rent_amount);

  return (
    <main className="rent-book-screen min-h-screen bg-slate-100 p-4 sm:p-8">
      <div className="document-toolbar mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Carnê de aluguel</p>
          <p className="mt-0.5 text-xs text-slate-500">1 capa + 12 recibos anuais, com 2 recibos por folha. A impressão não registra pagamentos.</p>
        </div>
        <PrintButton />
      </div>

      <section className="document-page rent-book-front-cover" aria-label="Capa do carnê">
        <div className="rent-cover-identity">
          <p className="rent-cover-label">CARNÊ DE ALUGUEL</p>
          <h2>{tenant.full_name}</h2>
          <div className="rent-cover-details">
            <div>
              <span>ENDEREÇO</span>
              <strong>{address}</strong>
            </div>
          </div>
        </div>
      </section>

      {sheets.map((sheet, index) => (
        <section className="document-page receipt-sheet" key={index} aria-label={`Folha de recibos ${index + 1}`}>
          {sheet.map((period) => (
            <Receipt
              key={period.month}
              name={tenant.full_name.toUpperCase()}
              address={address.toUpperCase()}
              amount={amount}
              amountWords={amountWords.toUpperCase()}
              month={period.month}
              due={period.due}
              year={period.year}
              city={city}
            />
          ))}
        </section>
      ))}
    </main>
  );
}
