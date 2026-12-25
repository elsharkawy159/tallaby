/** Postgres sends `count(*)` and `sum(numeric)` as strings; adding those joins text ("0" + "31" + "16"). */
export function toStatNumber(value: unknown): number {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}
