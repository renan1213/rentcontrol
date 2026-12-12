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
  parcel: string;
};

function Receipt({ name, address, amount, amountWords, month, due, city, year, parcel }: ReceiptProps): JSX.Element {
  const monthName = month.split(" / ")[0];
  return (
    <article className="receipt" aria-label={`Recibo de aluguel: ${month}`}>
      <section className="stub">
        <div className="field">
          <span className="label">Recebi de</span>
          <p className="name">{name}</p>
        </div>
        <div className="field">
          <span className="label">Valor</span>
          <p>{amount} <small>({amountWords})</small></p>
        </div>
        <div className="field">
          <span className="label">Endereço</span>
          <p>{address}</p>
        </div>
        <div className="field">
          <span className="label">Mês / Vencimento</span>
          <p>{monthName} / {year} · {due}</p>
        </div>
        <div className="stub-sign">Ass: <i /></div>
      </section>

      <section className="main">
        <div className="receipt-head">
          <h2>RECIBO DE ALUGUEL</h2>
          <span className="parcela">Parcela {parcel}</span>
        </div>
        <div className="main-body">
          <div className="main-left">
            <div className="amount-box">
              <span>VALOR</span>
              <strong>{amount}</strong>
            </div>
            <p className="text">
              Recebi de <b>{name}</b> a quantia de <b>{amountWords}</b>, referente ao aluguel do imóvel situado na {address}.
            </p>
            <div className="meta">
              <div>
                <span className="label">Mês de referência</span>
                <p>{monthName} / {year}</p>
              </div>
              <div>
                <span className="label">Vencimento</span>
                <p>{due}</p>
              </div>
            </div>
            <p className="city-date">{city}, ____ de ____________________ de {year}.</p>
            <div className="sign">
              <p>Assinatura:</p>
              <i />
            </div>
          </div>
          <div className="house-frame">
            <Image src="/images/rent-house.gif" alt="" width={220} height={220} unoptimized className="receipt-house" />
          </div>
        </div>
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
  const bookletYear = new Date().getFullYear();
  const periods: Period[] = [];

  // O carnê anual segue sempre o ano-calendário: janeiro a dezembro.
  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    const due = dueDate(bookletYear, monthIndex, contract.due_day);
    periods.push({
      month: `${months[monthIndex]} / ${bookletYear}`,
      due: formatDateBR(dateISO(due)),
      year: String(bookletYear),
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
          <p className="mt-0.5 text-xs text-slate-500">12 recibos anuais, com 2 recibos por folha. A impressão não registra pagamentos.</p>
        </div>
        <PrintButton />
      </div>


      <section className="document-page rent-book-front-cover" aria-label="Capa do carnê">
        <div className="cover-frame">
          <div className="cover-inner">
            <div className="cover-band">
              <svg className="cover-wave" viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
                <defs>
                  <pattern id="cover-guilloche" width="40" height="20" patternUnits="userSpaceOnUse">
                    <path d="M0 10 Q10 0 20 10 T40 10" fill="none" stroke="#ffffff" strokeOpacity=".16" strokeWidth=".8" />
                    <path d="M0 10 Q10 20 20 10 T40 10" fill="none" stroke="#ffffff" strokeOpacity=".16" strokeWidth=".8" />
                  </pattern>
                </defs>
                <rect width="400" height="100" fill="url(#cover-guilloche)" />
              </svg>
              <div className="cover-band-text">
                <span className="cover-kicker">CARNÊ DE</span>
                <span className="cover-title">ALUGUEL</span>
                <span className="cover-sub">Controle de pagamentos · {bookletYear}</span>
              </div>
            </div>

            <div className="cover-art" aria-hidden="true">
              <span className="cover-rule" />
              <div className="cover-house-circle">
                <Image src="/images/rent-cover-house.gif" alt="" width={220} height={290} unoptimized className="cover-house" />
              </div>
              <span className="cover-rule" />
            </div>

            <div className="cover-card">
              <div className="cover-row">
                <span className="cl">Locatário</span>
                <span className="cv cv-name">{tenant.full_name}</span>
              </div>
              <div className="cover-row">
                <span className="cl">Imóvel</span>
                <span className="cv cv-addr">{address}</span>
              </div>
              <div className="cover-row cover-split">
                <div>
                  <span className="cl">Valor mensal</span>
                  <span className="cv">{amount}</span>
                </div>
                <div>
                  <span className="cl">Vencimento</span>
                  <span className="cv">Todo dia {String(contract.due_day).padStart(2, "0")}</span>
                </div>
              </div>
            </div>

            <p className="cover-months-title">Parcelas · Janeiro a Dezembro de {bookletYear}</p>
            <div className="cover-months">
              {periods.map((period, index) => (
                <div className="cm" key={period.month}>
                  <b>{String(index + 1).padStart(2, "0")} · {period.month.split(" / ")[0].slice(0, 3)}</b>
                  <span>{period.due}</span>
                </div>
              ))}
            </div>

            <p className="cover-note">Guarde este carnê. Cada recibo só tem validade com a assinatura de quem recebeu o aluguel.</p>
          </div>
        </div>
      </section>

      {sheets.map((sheet, index) => (
        <section className="document-page receipt-sheet" key={index} aria-label={`Folha de recibos ${index + 1}`}>
          {sheet.map((period) => (
            <Receipt
              key={period.month}
              parcel={`${String(periods.indexOf(period) + 1).padStart(2, "0")}/${periods.length}`}
              name={tenant.full_name.toUpperCase()}
              address={address}
              amount={amount}
              amountWords={amountWords}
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
