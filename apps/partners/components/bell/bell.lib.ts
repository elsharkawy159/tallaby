import type { PartnerBellRow } from "@workspace/lib/partners/server";
import { formatDate, formatEgp, formatRate } from "@/lib/i18n/format.lib";

/** Of the `bell` texts. */
type Translate = (key: string, values?: Record<string, string | number>) => string;

const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);

/** What one notification says, from its type and data. Missing data gets a sentence without it, never a gap. */
export function bellText({ type, data }: Pick<PartnerBellRow, "type" | "data">, t: Translate, locale: string): { title: string; reason: string | null } {
  const merchant = text(data.merchantName) ?? t("someMerchant");
  const pounds = text(data.amount) ? Number(data.amount) : NaN;
  const amount = Number.isFinite(pounds) ? formatEgp(Math.round(pounds * 100), locale) : null;
  const reason = text(data.reason);
  switch (type) {
    case "merchant_signed_up":
    case "first_payment":
      return { title: t(type, { merchant }), reason: null };
    case "trial_ending": {
      const ends = text(data.endsAt);
      return { title: ends && !Number.isNaN(Date.parse(ends)) ? t(type, { merchant, date: formatDate(ends, locale) }) : t("trial_ending_plain", { merchant }), reason: null };
    }
    case "commission_earned":
      return { title: amount && Number.isInteger(data.count) ? t(type, { count: Number(data.count), amount }) : t("commission_earned_plain"), reason: null };
    case "identity_verified":
      return { title: t(type), reason: null };
    case "identity_rejected":
      return { title: t(type), reason };
    case "payout_paid":
      return { title: amount ? t(type, { amount }) : t("payout_paid_plain"), reason: null };
    case "payout_rejected":
      return { title: amount ? t(type, { amount }) : t("payout_rejected_plain"), reason };
    case "terms_changed": {
      const { percent, months, appliesTo } = data;
      const known = Number.isInteger(percent) && Number.isInteger(months) && (appliesTo === "new" || appliesTo === "all");
      return { title: known ? t(`terms_changed_${appliesTo}`, { rate: formatRate(Number(percent)), months: Number(months) }) : t("terms_changed_plain"), reason: null };
    }
  }
}

/** The page each one opens, as in its email (apps/backend/src/lib/emails/partner-email.ts) where it has one. */
const PAGE: Record<PartnerBellRow["type"], string> = {
  merchant_signed_up: "/merchants",
  first_payment: "/commissions",
  trial_ending: "/merchants",
  commission_earned: "/commissions",
  identity_verified: "/payouts",
  identity_rejected: "/payouts",
  payout_paid: "/payouts",
  payout_rejected: "/payouts",
  terms_changed: "/overview",
};

/** One notification, ready to show. Written on the server, so nothing else in `data` reaches the browser. */
export type BellItem = { id: string; createdAt: string; read: boolean; title: string; reason: string | null; date: string; href: string };

export const bellItems = (rows: PartnerBellRow[], t: Translate, locale: string): BellItem[] =>
  rows.map((row) => ({ id: row.id, createdAt: row.createdAt, read: row.read, ...bellText(row, t, locale), date: formatDate(row.createdAt, locale), href: PAGE[row.type] }));

/** The unread ones this browser hasn't shown yet. A day's commissions ring again when one is added, so the time is part of the key. */
export const unreadKeys = (rows: Pick<BellItem, "id" | "createdAt" | "read">[], seen: ReadonlySet<string>): string[] =>
  rows.filter((row) => !row.read && !seen.has(bellKey(row))).map(bellKey);

export const bellKey = ({ id, createdAt }: Pick<BellItem, "id" | "createdAt">) => `${id}@${createdAt}`;
