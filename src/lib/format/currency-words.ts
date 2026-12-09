const units = ["zero","um","dois","três","quatro","cinco","seis","sete","oito","nove"];
const teens = ["dez","onze","doze","treze","quatorze","quinze","dezesseis","dezessete","dezoito","dezenove"];
const tens = ["","","vinte","trinta","quarenta","cinquenta","sessenta","setenta","oitenta","noventa"];
const hundreds = ["","cento","duzentos","trezentos","quatrocentos","quinhentos","seiscentos","setecentos","oitocentos","novecentos"];
function groupWords(n: number): string {
  if (n === 0) return "";
  if (n === 100) return "cem";
  const parts: string[] = [];
  const h = Math.floor(n / 100), rest = n % 100;
  if (h) parts.push(hundreds[h]);
  if (rest >= 10 && rest < 20) parts.push(teens[rest - 10]);
  else {
    const t = Math.floor(rest / 10), u = rest % 10;
    if (t) parts.push(tens[t]);
    if (u) parts.push(units[u]);
  }
  return parts.join(" e ");
}
function integerWords(n: number): string {
  if (n === 0) return "zero";
  if (n < 1000) return groupWords(n);
  if (n < 1_000_000) {
    const thousands = Math.floor(n / 1000), rest = n % 1000;
    const prefix = thousands === 1 ? "mil" : `${groupWords(thousands)} mil`;
    return rest ? `${prefix}${rest < 100 || rest % 100 === 0 ? " e " : " "}${groupWords(rest)}` : prefix;
  }
  const millions = Math.floor(n / 1_000_000), rest = n % 1_000_000;
  const prefix = millions === 1 ? "um milhão" : `${integerWords(millions)} milhões`;
  return rest ? `${prefix} ${integerWords(rest)}` : prefix;
}
export function currencyToWords(value: number | string): string {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount >= 1_000_000_000) return "valor não disponível por extenso";
  const cents = Math.round(amount * 100);
  const reais = Math.floor(cents / 100), centavos = cents % 100;
  const realText = reais === 1 ? "real" : "reais";
  const centText = centavos === 1 ? "centavo" : "centavos";
  if (!reais) return `${integerWords(centavos)} ${centText}`;
  if (!centavos) return `${integerWords(reais)} ${realText}`;
  return `${integerWords(reais)} ${realText} e ${integerWords(centavos)} ${centText}`;
}
