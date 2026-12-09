"use client";

import type { JSX } from "react";

import { useState } from "react";

import { MaskedInput } from "@/components/ui/masked-input";
import { formatAddress } from "@/lib/format/document-text";

type AddressWithCepProps = {
  /** Prefixo dos ids (ex.: "owner" -> owner_address, owner_cep). */
  idPrefix: string;
  /** Nome do campo enviado ao servidor (ex.: "document_address"). */
  name: string;
  label: string;
  defaultValue?: string | null;
};

type ViaCep = { erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string };

/**
 * Endereço residencial em campo único (é assim que o contrato usa), com busca pelo CEP.
 * O CEP digitado não é salvo à parte: entra no texto do endereço ("..., CEP: 00.000-000").
 */
export function AddressWithCep({ idPrefix, name, label, defaultValue }: AddressWithCepProps): JSX.Element {
  const [address, setAddress] = useState(defaultValue ?? "");
  const [status, setStatus] = useState("");

  async function lookup(masked: string): Promise<void> {
    const digits = masked.replace(/\D/g, "");
    if (digits.length !== 8) {
      setStatus("");
      return;
    }
    setStatus("Buscando endereço...");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      const data = (await response.json()) as ViaCep;
      if (!response.ok || data.erro) {
        setStatus("CEP não encontrado. Digite o endereço manualmente.");
        return;
      }
      const street = formatAddress({ address_line: data.logradouro, neighborhood: data.bairro, city: data.localidade, state: data.uf, postal_code: digits });
      // Deixa o texto pronto para o usuário acrescentar o número logo após a rua.
      setAddress(street);
      setStatus("Endereço preenchido. Acrescente o número (e complemento) depois do nome da rua.");
    } catch {
      setStatus("Não foi possível buscar o CEP agora. Digite o endereço manualmente.");
    }
  }

  return (
    <div className="grid gap-4 sm:col-span-2 sm:grid-cols-[180px_1fr]">
      <div>
        <label htmlFor={`${idPrefix}_cep`} className="label">CEP (para buscar o endereço)</label>
        <MaskedInput mask="cep" id={`${idPrefix}_cep`} className="input" placeholder="00000-000" onValueChange={(masked) => void lookup(masked)} />
      </div>
      <div>
        <label htmlFor={`${idPrefix}_address`} className="label">{label}</label>
        <input id={`${idPrefix}_address`} name={name} value={address} onChange={(e) => setAddress(e.target.value)} className="input" placeholder="Rua, número, bairro, cidade-UF" />
      </div>
      {status ? <p className="hint sm:col-span-2" role="status">{status}</p> : null}
    </div>
  );
}
