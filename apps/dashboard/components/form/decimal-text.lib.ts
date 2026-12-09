/**
 * A typed amount reduced to ASCII digits and one kind of point. Arabic-Indic and Persian
 * digits become ASCII, and the Arabic decimal separator (٫, the point on an Arabic phone
 * keypad) becomes ".", so 149٫50 isn't read as 14950. Commas are dropped, not read as a
 * point, since "1,500" means fifteen hundred.
 */
export function toDecimalText(raw: string): string {
  return raw
    .replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf))
    .replace(/٫/g, ".")
    .replace(/[^\d.]/g, "");
}
