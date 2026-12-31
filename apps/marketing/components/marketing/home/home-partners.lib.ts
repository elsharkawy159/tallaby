import type { AppId } from "@workspace/apps";
import {
  siCursor,
  siGoogleanalytics,
  siGooglesheets,
  siGoogletagmanager,
  siMeta,
  siSnapchat,
  siTiktok,
  siWhatsapp,
} from "simple-icons";

/**
 * The home page's integrations orbit (owner, 2026-12-27; the "works with" grid of 2026-12-24 before):
 * the services a Tallaby store connects to, by kind. Live ones only: home-partners.lib.test.ts checks
 * the lists against the App Center (`@workspace/apps`) and the store payment methods, so the counts
 * shown are always real. Never Shopify (tallaby.com names it only on the comparison page).
 */
export type PartnerMark =
  /** A square brand logo that fills its tile (the App Center's own files). */
  | { kind: "logo"; src: string }
  /** A brand mark without its own background, drawn inside a white tile. */
  | { kind: "mark"; src: string }
  /** A Simple Icons path. `fill: "currentColor"` follows the text colour (black marks). */
  | { kind: "path"; path: string; fill: string; chip?: string }
  /** Not a brand: cash on delivery and the seller's own riders. */
  | { kind: "cash" }
  | { kind: "riders" }
  /** One of the AI marks in ai-brand-marks.tsx. */
  | { kind: "claude" }
  | { kind: "chatgpt" };

type Name = { ar: string; en: string };
export type Partner = {
  id: string;
  name: Name;
  /** The App Center app behind it. */
  app?: AppId;
  /** The key in STORE_PAYMENT_METHODS (packages/lib/src/payments/store-methods.ts), for a checkout method. */
  method?: string;
  /** Null: no brand file yet, so it is counted and named but not drawn. */
  mark: PartnerMark | null;
};
export type DrawnPartner = Partner & { mark: PartnerMark };

const path = (icon: { path: string; hex: string }, options: { currentColor?: boolean; chip?: string } = {}): PartnerMark => ({
  kind: "path",
  path: icon.path,
  // On a brand-coloured chip the mark is black (Snapchat); otherwise the brand's own colour.
  fill: options.chip ? "#000000" : options.currentColor ? "currentColor" : `#${icon.hex}`,
  chip: options.chip,
});

const same = (name: string): Name => ({ ar: name, en: name });

const PAYMENTS: readonly Partner[] = [
  { id: "paymob", name: same("Paymob"), app: "paymob", mark: { kind: "logo", src: "/app-logos/paymob.png" } },
  { id: "kashier", name: same("Kashier"), app: "kashier", mark: { kind: "logo", src: "/app-logos/kashier.png" } },
  { id: "instapay", name: same("InstaPay"), method: "instapay", mark: { kind: "mark", src: "/icons/payments/instapay.png" } },
  { id: "vodafone-cash", name: same("Vodafone Cash"), method: "vodafone_cash", mark: { kind: "mark", src: "/icons/payments/vodafone-cash.png" } },
  { id: "easykash", name: same("EasyKash"), app: "easykash", mark: { kind: "logo", src: "/app-logos/easykash.png" } },
  { id: "cod", name: { ar: "الدفع عند الاستلام", en: "Cash on delivery" }, method: "cod", mark: { kind: "cash" } },
  { id: "e-cash", name: same("e& Cash"), method: "e_cash", mark: { kind: "mark", src: "/icons/payments/e-cash.png" } },
  { id: "we-pay", name: same("WE Pay"), method: "we_pay", mark: null },
  { id: "orange-cash", name: same("Orange Cash"), method: "orange_cash", mark: null },
  { id: "xpay", name: same("XPay"), app: "xpay", mark: null },
  { id: "paytabs", name: same("PayTabs"), app: "paytabs", mark: null },
  { id: "fawaterak", name: same("Fawaterak"), app: "fawaterak", mark: null },
  { id: "myfatoorah", name: same("MyFatoorah"), app: "myfatoorah", mark: null },
  { id: "opay", name: same("OPay"), app: "opay", mark: null },
];

const SHIPPING: readonly Partner[] = [
  { id: "bosta", name: same("Bosta"), app: "bosta", mark: { kind: "logo", src: "/app-logos/bosta.png" } },
  { id: "shipblu", name: same("ShipBlu"), app: "shipblu", mark: null },
  { id: "egypt-post", name: { ar: "البريد المصري", en: "Egypt Post" }, app: "wassalha", mark: { kind: "logo", src: "/app-logos/egypt-post.png" } },
  { id: "riders", name: { ar: "مندوبوك", en: "Your own riders" }, app: "own_riders", mark: { kind: "riders" } },
];

const MARKETING: readonly Partner[] = [
  { id: "meta", name: same("Meta"), app: "meta_pixel", mark: path(siMeta) },
  { id: "tiktok", name: same("TikTok"), app: "tiktok_pixel", mark: path(siTiktok, { currentColor: true }) },
  // Snapchat's yellow ghost disappears on white: black on its own yellow, as the brand shows it.
  { id: "snapchat", name: same("Snapchat"), app: "snapchat_pixel", mark: path(siSnapchat, { chip: `#${siSnapchat.hex}` }) },
  { id: "whatsapp", name: same("WhatsApp"), app: "whatsapp", mark: path(siWhatsapp) },
  { id: "google-analytics", name: same("Google Analytics"), app: "google_analytics", mark: path(siGoogleanalytics) },
  { id: "google-sheets", name: same("Google Sheets"), app: "google_sheets", mark: path(siGooglesheets) },
  { id: "google-tag-manager", name: same("Google Tag Manager"), app: "google_tag_manager", mark: path(siGoogletagmanager) },
];

const AI: readonly Partner[] = [
  { id: "claude", name: same("Claude"), app: "ai_assistants", mark: { kind: "claude" } },
  { id: "chatgpt", name: same("ChatGPT"), app: "ai_assistants", mark: { kind: "chatgpt" } },
  { id: "cursor", name: same("Cursor"), app: "ai_assistants", mark: path(siCursor, { currentColor: true }) },
];

/** The four rows beside the orbit; each one's number is the length of its list. */
export const PARTNER_GROUPS = [
  { id: "payments", partners: PAYMENTS },
  { id: "shipping", partners: SHIPPING },
  { id: "marketing", partners: MARKETING },
  { id: "ai", partners: AI },
] as const;

export const drawn = (partners: readonly Partner[]): DrawnPartner[] => partners.filter((partner): partner is DrawnPartner => partner.mark !== null);

export type OrbitRing = {
  id: string;
  /** Distance from the centre, in % of the orbit's width. */
  radius: number;
  /** Seconds for one turn. */
  run: number;
  /** Turns counter-clockwise. */
  back?: boolean;
  /** Where the first logo rests, in degrees clockwise from the top. */
  start: number;
  partners: readonly DrawnPartner[];
};

/** Outside in: what every order needs, then marketing, then the AI assistants next to the store. */
export const ORBIT_RINGS: readonly OrbitRing[] = [
  { id: "orders", radius: 44, run: 90, start: 18, partners: drawn([...PAYMENTS, ...SHIPPING]) },
  { id: "marketing", radius: 31.2, run: 70, back: true, start: 0, partners: drawn(MARKETING) },
  { id: "ai", radius: 18.4, run: 50, start: 60, partners: drawn(AI) },
];

/** Where logo `index` of `count` sits on its ring's edge, in % of the ring's box. Rounded, so server and client print the same. */
export function orbitPosition(index: number, count: number, start: number): { left: string; top: string } {
  const angle = ((start + (360 / count) * index) * Math.PI) / 180;
  return { left: `${(50 + 50 * Math.sin(angle)).toFixed(3)}%`, top: `${(50 - 50 * Math.cos(angle)).toFixed(3)}%` };
}
