"use client";

import type { JSX } from "react";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useMemo, useState } from "react";

type ChargeMessageProps = {
  template: string | null;
  pixKey: string | null;
  pixReceiver: string | null;
  tenantName: string;
  tenantPhone: string | null;
  propertyTitle: string;
  competence: string;
  dueDate: string;
  amount: string;
  balance: string;
};

const DEFAULT_TEMPLATE =
  "Olá {nome}, tudo bem?\nSegue a cobrança do aluguel de {imovel} ({competencia}): saldo de {saldo}, com vencimento em {vencimento}.\nPIX: {pix}";

function toWhatsappNumber(phone: string | null): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 10) return null;
  return digits.startsWith("55") ? digits : `55${digits}`;
}

export function ChargeMessage(props: ChargeMessageProps): JSX.Element {
  const [copied, setCopied] = useState(false);
  const message = useMemo(() => {
    const values: Record<string, string> = {
      nome: props.tenantName || "",
      imovel: props.propertyTitle || "",
      competencia: props.competence,
      valor: props.amount,
      vencimento: props.dueDate,
      saldo: props.balance,
      pix: props.pixKey ?? "(chave PIX não configurada)",
      recebedor: props.pixReceiver ?? "",
    };
    return (props.template?.trim() || DEFAULT_TEMPLATE).replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
  }, [props]);

  const wa = toWhatsappNumber(props.tenantPhone);

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="card card-pad">
      <h2 className="text-sm font-semibold text-foreground">Mensagem de cobrança</h2>
      <p className="mt-1 text-xs text-muted-foreground">Gerada a partir do modelo em Configurações. Nada é enviado automaticamente.</p>
      <pre className="mt-4 whitespace-pre-wrap rounded-xl border border-border-subtle bg-surface-elevated/50 p-4 font-sans text-sm leading-6 text-foreground">{message}</pre>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" onClick={copy} className="btn btn-secondary">
          {copied ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copied ? "Copiada" : "Copiar mensagem"}
        </button>
        {wa ? (
          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(message)}`} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            Abrir no WhatsApp
          </a>
        ) : (
          <span className="self-center text-xs text-muted-foreground">Cadastre o telefone do inquilino para abrir no WhatsApp.</span>
        )}
      </div>
    </section>
  );
}
