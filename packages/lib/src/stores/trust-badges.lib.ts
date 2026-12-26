/**
 * Trust badges app (F-124j, 2026-12-26): up to four short promises with an
 * icon under the buy buttons of every product page ("Pay on delivery",
 * "Exchange within 14 days"). Pure, safe on the client.
 *
 * Not installed by default, and installing adds no text: the seller picks or
 * writes every line, so nothing is promised on their behalf. Settings live in
 * `stores.settings.trustBadges` (other keys kept); no migration. Every field
 * is re-validated on read and on save.
 */

export const TRUST_BADGES_APP = "trust_badges";

export const TRUST_BADGE_ICONS = ["cash", "truck", "return", "shield", "lock", "support", "gift", "quality"] as const;
export type TrustBadgeIcon = (typeof TRUST_BADGE_ICONS)[number];

export const TRUST_BADGES_MAX = 4;
export const TRUST_BADGE_TEXT_MAX = 40;

export type TrustBadge = {
  icon: TrustBadgeIcon;
  /** Either language may be empty: the other one is shown instead. Never both. */
  ar: string;
  en: string;
};

export type StoreTrustBadges = { items: TrustBadge[] };

// Control characters, line breaks included: a badge is one line.
const CONTROL_RE = /[\u0000-\u001F\u007F]+/g;

function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_RE, " ").replace(/\s+/g, " ").trim().slice(0, TRUST_BADGE_TEXT_MAX).trim();
}

/** The badges from `stores.settings`: known icons, clean text, no empty line, at most four. */
export function parseStoreTrustBadges(settings: unknown): StoreTrustBadges {
  const raw = (settings as { trustBadges?: { items?: unknown } | null } | null | undefined)?.trustBadges?.items;
  if (!Array.isArray(raw)) return { items: [] };
  const items: TrustBadge[] = [];
  for (const entry of raw) {
    if (items.length === TRUST_BADGES_MAX) break;
    if (!entry || typeof entry !== "object") continue;
    const { icon, ar, en } = entry as Record<string, unknown>;
    if (!(TRUST_BADGE_ICONS as readonly unknown[]).includes(icon)) continue;
    const badge = { icon: icon as TrustBadgeIcon, ar: cleanText(ar), en: cleanText(en) };
    if (badge.ar || badge.en) items.push(badge);
  }
  return { items };
}

/** A save from the dashboard, cleaned the same way (never trusted as sent). */
export function normalizeTrustBadgesInput(input: unknown): StoreTrustBadges {
  return parseStoreTrustBadges({ trustBadges: input });
}

/** The badge's text in the page's language: Arabic pages read the Arabic one, every other language the English one, each falling back to the other. */
export function trustBadgeText(badge: Pick<TrustBadge, "ar" | "en">, locale: string): string {
  return locale === "ar" ? badge.ar || badge.en : badge.en || badge.ar;
}
