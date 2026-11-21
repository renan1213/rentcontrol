export function formatBRL(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === "") {
    return "R$ 0,00";
  }

  const numeric = typeof value === "number" ? value : Number(String(value).replace(",", "."));
  if (!Number.isFinite(numeric)) {
    return "R$ 0,00";
  }

  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(numeric);
}

export function parseBRLInput(value: string): number | null {
  const cleaned = value.replace(/\s/g, "").replace("R$", "").trim();
  if (!cleaned) {
    return null;
  }

  const normalized = cleaned.includes(",")
    ? cleaned.replace(/\./g, "").replace(",", ".")
    : cleaned;

  const numeric = Number(normalized);
  if (!Number.isFinite(numeric)) {
    return null;
  }

  return numeric;
}

export function formatBRLFromCents(cents: number): string {
  return formatBRL(cents / 100);
}

/** Compact currency for chart axes, e.g. "R$ 1,2 mil". */
export function formatCompactBRL(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `R$ ${(value / 1_000_000).toFixed(1).replace(".", ",")} mi`;
  if (abs >= 10_000) return `R$ ${Math.round(value / 1000)} mil`;
  if (abs >= 1_000) return `R$ ${(value / 1000).toFixed(1).replace(".", ",")} mil`;
  return `R$ ${Math.round(value)}`;
}
