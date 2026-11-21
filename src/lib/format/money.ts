/** Parses a user-entered BRL string ("1.234,56" or "1234.56") into integer cents, or null if invalid. */
export function parseMoneyToCents(value: string): number | null {
  const cleaned = value.replace(/\s/g, "").replace("R$", "").trim();
  if (!cleaned) return null;
  let normalized = cleaned;
  if (cleaned.includes(",")) {
    normalized = cleaned.replace(/\./g, "").replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) return null;
  const [intPart, decPart = ""] = normalized.split(".");
  const cents = Number(intPart) * 100 + Number(decPart.padEnd(2, "0").slice(0, 2));
  return Number.isFinite(cents) ? cents : null;
}

export function centsToDecimalString(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

/** Formats cents for a form input, e.g. 123456 -> "1234,56". */
export function centsToInputValue(cents: number): string {
  return centsToDecimalString(cents).replace(".", ",");
}
