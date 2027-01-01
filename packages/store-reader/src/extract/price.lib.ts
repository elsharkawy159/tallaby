/** Prices as shops write them. When a text can mean two prices, the answer is null: no price beats a wrong one. */

const LATIN = (text: string) => text.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0)).replace(/٫/g, ".").replace(/٬/g, ",");

/** Currencies with three decimals, where "1.250" is one and a quarter. */
const THREE_DECIMALS = new Set(["KWD", "BHD", "OMR", "JOD", "TND", "LYD", "IQD"]);

export function parsePrice(value: unknown, currency: string | null = null): number | null {
  if (typeof value === "number") return Number.isFinite(value) && value > 0 ? round(value) : null;
  if (typeof value !== "string") return null;
  const numbers = LATIN(value).match(/\d(?:[\d.,]|[ \u00a0](?=\d{3}(?!\d)))*/g);
  // "300 - 450" is two prices.
  if (!numbers || numbers.length !== 1) return null;
  const text = numbers[0].replace(/[ \u00a0]/g, "").replace(/[.,]+$/, "");
  const dots = text.split(".").length - 1;
  const commas = text.split(",").length - 1;
  let plain: string;
  if (dots && commas) {
    const decimal = text.lastIndexOf(".") > text.lastIndexOf(",") ? "." : ",";
    plain = text.replaceAll(decimal === "." ? "," : ".", "").replace(decimal, ".");
  } else if (commas) {
    if (/^\d{1,3}(,\d{3})+$/.test(text)) plain = text.replaceAll(",", "");
    else if (/^\d+,\d{1,2}$/.test(text)) plain = text.replace(",", ".");
    else return null;
  } else if (dots > 1) {
    if (!/^\d{1,3}(\.\d{3})+$/.test(text)) return null;
    plain = text.replaceAll(".", "");
  } else if (/^[1-9]\d{0,2}\.\d{3}$/.test(text) && !(currency && THREE_DECIMALS.has(currency))) return null;
  else plain = text;
  const amount = Number(plain);
  return Number.isFinite(amount) && amount > 0 ? round(amount) : null;
}

const round = (amount: number) => Math.round(amount * 1000) / 1000;

const SIGNS: [RegExp, string][] = [
  [/ج\s*\.?\s*م|جنيه|\bL\.?E\b|E£/i, "EGP"],
  [/ر\s*\.?\s*س|ريال سعودي|﷼|\bSR\b/i, "SAR"],
  [/د\s*\.?\s*إ|درهم إماراتي|\bDhs?\b/i, "AED"],
  [/د\s*\.?\s*ك/, "KWD"],
];

/** "EGP" from a code or a sign, or null. */
export function parseCurrency(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (/^[a-z]{3}$/i.test(text)) return text.toUpperCase();
  return SIGNS.find(([sign]) => sign.test(text))?.[1] ?? null;
}
