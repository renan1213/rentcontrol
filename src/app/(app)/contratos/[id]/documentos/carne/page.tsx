import type { JSX } from "react";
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
const months = ["JANEIRO","FEVEREIRO","MARÇO","ABRIL","MAIO","JUNHO","JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];
function addMonths(date: Date, count: number): Date {
  const target = new Date(date.getFullYear(), date.getMonth() + count, 1);
  const day = Math.min(date.getDate(), new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate());
  target.setDate(day);
  return target;
}
function dateISO(date: Date): string { return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`; }
function dueDate(year: number, month: number, day: number): Date { return new Date(year, month, Math.min(day, new Date(year, month + 1, 0).getDate())); }
type ReceiptProps = { name: string; address: string; amount: string; amountWords: string; month: string; due: string; city: string; year: string; number: number; total: number };
function Receipt({ name, address, amount, amountWords, month, due, city, year, number, total }: ReceiptProps): JSX.Element {
  const installment = `${String(number).padStart(2, "0")}/${String(total).padStart(2, "0")}`;
  return (
    <div className="receipt">
      <section className="stub">
        <p className="label">Recebi de</p>
        <p className="strong">{name}</p>
        <p className="label">Valor</p>
        <p>{amount} <small>({amountWords})</small></p>
        <p className="label">Endereço</p>
        <p>{address}</p>
        <p className="label">Mês / vencimento</p>
        <p>{month} &middot; {due}</p>
        <p className="signature">Ass: ______________________</p>
      </section>
      <section className="main">
        <header>
          <h2>RECIBO DE ALUGUEL</h2>
          <span className="parcela">Parcela {installment}</span>
        </header>
        <div className="amount-box"><span>VALOR</span><strong>{amount}</strong></div>
        <p>Recebi de <strong>{name}</strong> a quantia de <strong>{amountWords}</strong>, referente ao aluguel do imóvel situado na {address}.</p>
        <div className="meta">
          <p><span className="label">Mês de referência</span><br />{month}</p>
          <p><span className="label">Vencimento</span><br />{due}</p>
        </div>
        <p>{city}, ____ de ____________________ de {year}.</p>
        <p className="signature">Assinatura: ____________________________________________</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/rent-house.gif" alt="" className="receipt-house" />
      </section>
    </div>
  );
}
export default async function RentBookPage({ params }: Props): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const { data: contract } = await getContract(id);
  if (!contract) notFound();
  const supabase = await createClient();
  const [{ data: property }, { data: tenant }] = await Promise.all([
    supabase.from("properties").select("title,address_line,neighborhood,city,state,postal_code").eq("id", contract.property_id).single(),
    supabase.from("tenants").select("full_name").eq("id", contract.tenant_id).single(),
  ]);
  if (!property || !tenant) notFound();
  const address = formatAddress(property) || titleCase(property.title);
  const city = titleCase(property.city) || "São Benedito";
  const start = new Date(`${contract.start_date}T12:00:00`);
  const end = contract.end_date ? new Date(`${contract.end_date}T12:00:00`) : addMonths(start, 11);
  const periods: Array<{month:string;due:string;year:string}> = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor <= last && periods.length < 120) {
    const due = dueDate(cursor.getFullYear(), cursor.getMonth(), contract.due_day);
    periods.push({ month: `${months[cursor.getMonth()]} / ${cursor.getFullYear()}`, due: formatDateBR(dateISO(due)), year: String(due.getFullYear()) });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  const sheets: Array<typeof periods> = [];
  for (let i=0;i<periods.length;i+=2) sheets.push(periods.slice(i,i+2));
  return <main className="min-h-screen bg-slate-100 p-4 sm:p-8">
    <div className="document-toolbar mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3"><p className="text-sm text-slate-700">Carnê de {periods.length} competências. A geração não registra pagamento.</p><PrintButton /></div>
    {sheets.map((sheet, index) => <section className="document-page receipt-sheet" key={index}>{sheet.map((period, i) => <Receipt key={period.month} name={tenant.full_name.toUpperCase()} address={address} amount={formatBRL(contract.rent_amount)} amountWords={currencyToWords(contract.rent_amount)} month={period.month} due={period.due} year={period.year} city={city} number={index * 2 + i + 1} total={periods.length} />)}</section>)}
  </main>;
}
