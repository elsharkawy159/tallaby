/**
 * Orders a card may show ("+N طلب هذا الشهر", design proposal §6; owner O4,
 * 2026-12-02): nothing under 10, else N rounded down to a "nice" floor on the
 * 1-2-5 scale (10, 20, 50, 100, 200, 500, 1000 …), so a card never tells a
 * seller's exact volume.
 */
export const SOUQ_ORDER_COUNT_MIN = 10;

export function souqOrderCountFloor(count: number): number | null {
  if (!Number.isFinite(count) || count < SOUQ_ORDER_COUNT_MIN) return null;
  const n = Math.floor(count);
  let decade = 1;
  while (decade * 10 <= n) decade *= 10;
  for (const step of [5, 2, 1]) {
    if (decade * step <= n) return decade * step;
  }
  return decade;
}
