import type { JSX } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { getContract } from "@/app/(app)/contratos/actions";
import { createClient } from "@/lib/supabase/server";
import { formatBRL } from "@/lib/format/currency";
import { formatDateBR } from "@/lib/format/date";
import { currencyToWords } from "@/lib/format/currency-words";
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
function Receipt({ name, address, amount, amountWords, month, due, city }: {name:string;address:string;amount:string;amountWords:string;month:string;due:string;city:string}): JSX.Element {
  return <div className="receipt"><section className="stub"><p><strong>RECEBI DE: {name}</strong></p><p>VALOR: {amountWords.toUpperCase()} (R$: {amount.replace("R$", "").trim()})</p><p>END: {address}</p><p>MÊS: {month}</p><p>VENCIDO EM: {due}</p><p className="signature">ASS: __________________________</p></section><section className="main"><h2>RECIBO DE ALUGUEL</h2><p>{name} <strong style={{float:"right"}}>VALOR R$: {amount.replace("R$", "").trim()}</strong></p><p>{address}</p><p>MÊS: {month}</p><p>VENCIMENTO: {due}</p><p>{city} ___ de __________________ de {due.slice(-4)}</p><p className="signature">ASS: __________________________________________</p><img src="/images/rent-house.gif" alt="Ilustração de uma casa" className="receipt-house" /></section></div>;
}
export default async function RentBookPage({ params }: Props): Promise<JSX.Element> {
  await connection();
  const { id } = await params;
  const { data: contract } = await getContract(id);
  if (!contract) notFound();
  const supabase = await createClient();
  const [{ data: property }, { data: tenant }] = await Promise.all([
    supabase.from("properties").select("title,address_line,neighborhood,city,state").eq("id", contract.property_id).single(),
    supabase.from("tenants").select("full_name").eq("id", contract.tenant_id).single(),
  ]);
  if (!property || !tenant) notFound();
  const address = [property.address_line, property.neighborhood, property.city, property.state].filter(Boolean).join(" - ") || property.title;
  const city = [property.city || "São Benedito", property.state || "CE"].join("-");
  const start = new Date(`${contract.start_date}T12:00:00`);
  const end = contract.end_date ? new Date(`${contract.end_date}T12:00:00`) : addMonths(start, 11);
  const periods: Array<{month:string;due:string}> = [];
  let cursor = new Date(start.getFullYear(), start.getMonth(), 1);
  const last = new Date(end.getFullYear(), end.getMonth(), 1);
  while (cursor <= last && periods.length < 120) {
    const due = dueDate(cursor.getFullYear(), cursor.getMonth(), contract.due_day);
    periods.push({ month: `${months[cursor.getMonth()]} / ${cursor.getFullYear()}`, due: formatDateBR(dateISO(due)) });
    cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1);
  }
  const sheets: Array<typeof periods> = [];
  for (let i=0;i<periods.length;i+=2) sheets.push(periods.slice(i,i+2));
  return <main className="min-h-screen bg-slate-100 p-4 sm:p-8">
    <div className="document-toolbar mx-auto mb-4 flex max-w-[210mm] items-center justify-between gap-3"><p className="text-sm text-slate-700">Carnê de {periods.length} competências. A geração não registra pagamento.</p><PrintButton /></div>
    {sheets.map((sheet, index) => <section className="document-page receipt-sheet" key={index}>{sheet.map((period) => <Receipt key={period.month} name={tenant.full_name} address={address} amount={formatBRL(contract.rent_amount)} amountWords={currencyToWords(contract.rent_amount)} month={period.month} due={period.due} city={city} />)}</section>)}
  </main>;
}
