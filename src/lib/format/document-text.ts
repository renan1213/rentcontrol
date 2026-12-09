/** Helpers de texto usados na geração de contrato e carnê. */

const SMALL_WORDS = new Set(["de", "da", "do", "das", "dos", "e", "a", "o"]);

export function clean(value: string | null | undefined): string {
  return (value ?? "").trim();
}

/** "rua noeme amaral" -> "Rua Noeme Amaral" (preposições ficam minúsculas). */
export function titleCase(value: string | null | undefined): string {
  return clean(value)
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((word, index) => (index > 0 && SMALL_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

/** Só digitos -> 000.000.000-00 ou 00.000.000/0000-00. Outros formatos ficam como digitados. */
export function formatCpfCnpj(value: string | null | undefined): string {
  const raw = clean(value);
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 11) return digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  if (digits.length === 14) return digits.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  return raw;
}

/** 62370000 -> 62.370-000 */
export function formatCep(value: string | null | undefined): string {
  const raw = clean(value);
  const digits = raw.replace(/\D/g, "");
  return digits.length === 8 ? digits.replace(/(\d{2})(\d{3})(\d{3})/, "$1.$2-$3") : raw;
}

const MONTHS_PT = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

/** "2026-12-09" -> "9 de dezembro de 2026" */
export function longDateBR(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return `${day} de ${MONTHS_PT[month - 1]} de ${year}`;
}

/** Endereço do imóvel: "Rua X, Bairro, Cidade-UF, CEP: 00.000-000". */
export function formatAddress(parts: {
  address_line?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
  postal_code?: string | null;
}): string {
  const city = titleCase(parts.city);
  const state = clean(parts.state).toUpperCase();
  const cityState = [city, state].filter(Boolean).join("-");
  const cep = formatCep(parts.postal_code);
  return [titleCase(parts.address_line), titleCase(parts.neighborhood), cityState, cep ? `CEP: ${cep}` : ""]
    .filter(Boolean)
    .join(", ");
}
