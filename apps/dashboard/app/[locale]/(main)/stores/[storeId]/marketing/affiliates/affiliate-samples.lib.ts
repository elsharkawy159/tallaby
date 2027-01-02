import type { AffiliateView } from "./affiliates.dto";

/** Example affiliates for the page behind the plan pop-up (ROADMAP.md F-204). Money is piastres. */
export function sampleAffiliates(name: (n: number) => string, currency: string): Omit<AffiliateView, "link">[] {
  return [
    { clicks: 420, orders: 31, commissionValue: 10, earned: 310_000, paid: 200_000 },
    { clicks: 265, orders: 18, commissionValue: 10, earned: 180_000, paid: 120_000 },
    { clicks: 90, orders: 6, commissionValue: 15, earned: 90_000, paid: 90_000 },
  ].map(({ earned, paid, ...row }, i) => ({
    ...row,
    id: `example-${i + 1}`,
    name: name(i + 1),
    email: `affiliate${i + 1}@example.com`,
    phone: null,
    code: `example${i + 1}`,
    commissionType: "percent",
    currency,
    cookieDays: 30,
    active: true,
    money: [{ currency, pending: 0, earned, paid, owed: earned - paid }],
  }));
}
