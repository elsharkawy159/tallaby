import {
  siCursor,
  siGoogleanalytics,
  siGooglesheets,
  siMeta,
  siSnapchat,
  siTiktok,
  siWhatsapp,
} from "simple-icons";

/**
 * The home page's "works with" strip (owner, 2026-12-24): the services a Tallaby store connects to.
 * Live App Center apps and the AI assistants only (`@workspace/apps`, status "live"); a coming-soon
 * app joins the day it goes live. Never Shopify (tallaby.com names it only on the comparison page).
 * Ordered to mix payments, shipping, AI and marketing, so no two neighbours are alike.
 */
export type PartnerMark =
  /** A square brand logo under public/ (the App Center's own files). */
  | { kind: "image"; src: string }
  /** A Simple Icons path. `fill: "currentColor"` follows the text colour (black marks, dark mode). */
  | { kind: "path"; path: string; fill: string; chip?: string }
  /** One of the AI marks in ai-brand-marks.tsx. */
  | { kind: "claude" }
  | { kind: "chatgpt" };

export type Partner = { id: string; name: { ar: string; en: string }; mark: PartnerMark };

const path = (icon: { path: string; hex: string }, options: { currentColor?: boolean; chip?: string } = {}): PartnerMark => ({
  kind: "path",
  path: icon.path,
  // On a brand-coloured chip the mark is black (Snapchat); otherwise the brand's own colour.
  fill: options.chip ? "#000000" : options.currentColor ? "currentColor" : `#${icon.hex}`,
  chip: options.chip,
});

const same = (name: string) => ({ ar: name, en: name });

export const HOME_PARTNERS: readonly Partner[] = [
  { id: "paymob", name: same("Paymob"), mark: { kind: "image", src: "/app-logos/paymob.png" } },
  { id: "claude", name: same("Claude"), mark: { kind: "claude" } },
  { id: "bosta", name: same("Bosta"), mark: { kind: "image", src: "/app-logos/bosta.png" } },
  { id: "meta", name: same("Meta"), mark: path(siMeta) },
  { id: "kashier", name: same("Kashier"), mark: { kind: "image", src: "/app-logos/kashier.png" } },
  { id: "chatgpt", name: same("ChatGPT"), mark: { kind: "chatgpt" } },
  { id: "google-analytics", name: same("Google Analytics"), mark: path(siGoogleanalytics) },
  { id: "egypt-post", name: { ar: "البريد المصري", en: "Egypt Post" }, mark: { kind: "image", src: "/app-logos/egypt-post.png" } },
  { id: "tiktok", name: same("TikTok"), mark: path(siTiktok, { currentColor: true }) },
  { id: "easykash", name: same("EasyKash"), mark: { kind: "image", src: "/app-logos/easykash.png" } },
  { id: "cursor", name: same("Cursor"), mark: path(siCursor, { currentColor: true }) },
  { id: "whatsapp", name: same("WhatsApp"), mark: path(siWhatsapp) },
  { id: "google-sheets", name: same("Google Sheets"), mark: path(siGooglesheets) },
  // Snapchat's yellow ghost disappears on white: black on its own yellow, as the brand shows it.
  { id: "snapchat", name: same("Snapchat"), mark: path(siSnapchat, { chip: `#${siSnapchat.hex}` }) },
];
