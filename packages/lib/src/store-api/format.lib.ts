/** How rows become API values, and what hides a customer (ROADMAP.md F-17b). Pure. */

/** A number or numeric column as "149.50"; computed in hundredths. */
export function money(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return (Number.isFinite(n) ? Math.round(n * 100) / 100 : 0).toFixed(2);
}

export const moneyOrNull = (value: string | number | null | undefined) => (value == null ? null : money(value));

/** Postgres's "2026-12-03 09:30:00.123456+00" (or a Date) as ISO 8601 UTC. */
export function isoDateTime(value: string | Date): string {
  return new Date(value).toISOString();
}

export function isoOrNull(value: string | Date | null | undefined): string | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

const MASK = "***";

/** "Mona Ali" → "M***". The same for every name length, so it never helps to guess. */
export function maskName(name: string | null): string | null {
  const first = [...(name?.trim() ?? "")][0];
  return first ? `${first}${MASK}` : null;
}

/** "01012345678" → "***78". */
export function maskPhone(phone: string | null): string | null {
  const digits = phone?.replace(/\D/g, "") ?? "";
  return digits.length >= 6 ? `${MASK}${digits.slice(-2)}` : digits ? MASK : null;
}

/** "mona@example.com" → "m***". The domain can be the person's own. */
export function maskEmail(email: string | null): string | null {
  return maskName(email);
}
