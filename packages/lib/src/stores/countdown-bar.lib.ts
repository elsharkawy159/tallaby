/**
 * Countdown bar app (F-124k, 2026-12-26): one line above the store's header
 * with a message and the time left until a real date ("Sale ends in …"). It
 * goes away by itself when the date passes and never starts again. Pure, safe
 * on the client.
 *
 * Not installed by default. Settings live in `stores.settings.countdownBar`
 * (other keys kept); no migration. Every field is re-validated on read and save.
 */

export const COUNTDOWN_BAR_APP = "countdown_bar";

export const COUNTDOWN_BAR_TEXT_MAX = 80;
export const COUNTDOWN_BAR_LINK_MAX = 200;

export type StoreCountdownBar = {
  /** Either language may be empty: the other one is shown instead. */
  ar: string;
  en: string;
  /** When the offer ends (ISO, UTC); null until the seller sets it. */
  endsAt: string | null;
  /** A page of the store the bar opens, such as "/products"; "" for none. */
  link: string;
  /** Null: the store's brand colour. Otherwise a lowercase `#rrggbb`. */
  color: string | null;
};

export const COUNTDOWN_BAR_DEFAULTS: Readonly<StoreCountdownBar> = { ar: "", en: "", endsAt: null, link: "", color: null };

const CONTROL_RE = /[\u0000-\u001F\u007F]+/g;
const COLOR_RE = /^#[0-9a-f]{6}$/;
// A path inside the store only: "//host" and "/\host" would leave it.
const LINK_RE = /^\/(?![/\\])[^\s\\<>"'`]*$/;

function cleanText(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_RE, " ").replace(/\s+/g, " ").trim().slice(0, COUNTDOWN_BAR_TEXT_MAX).trim();
}

/** A store path, or null when it isn't one. "" is no link. */
export function cleanCountdownLink(value: unknown): string | null {
  if (typeof value !== "string") return "";
  const link = value.trim();
  if (!link) return "";
  return link.length <= COUNTDOWN_BAR_LINK_MAX && LINK_RE.test(link) ? link : null;
}

function cleanDate(value: unknown): string | null {
  if (typeof value !== "string" || !value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

export function parseStoreCountdownBar(settings: unknown): StoreCountdownBar {
  const raw = (settings as { countdownBar?: unknown } | null | undefined)?.countdownBar;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ...COUNTDOWN_BAR_DEFAULTS };
  const v = raw as Record<string, unknown>;
  const color = typeof v.color === "string" ? v.color.trim().toLowerCase() : "";
  return {
    ar: cleanText(v.ar),
    en: cleanText(v.en),
    endsAt: cleanDate(v.endsAt),
    link: cleanCountdownLink(v.link) ?? "",
    color: COLOR_RE.test(color) ? color : null,
  };
}

export type CountdownBarInputResult =
  | { success: true; settings: StoreCountdownBar }
  | { success: false; error: "invalidLink" | "needsText" | "needsDate" };

/** A save from the dashboard, cleaned the same way. A bar with no message, no date or a link outside the store is refused, not silently emptied. */
export function normalizeCountdownBarInput(input: unknown): CountdownBarInputResult {
  if (cleanCountdownLink((input as { link?: unknown } | null | undefined)?.link) === null) return { success: false, error: "invalidLink" };
  const settings = parseStoreCountdownBar({ countdownBar: input });
  if (!settings.ar && !settings.en) return { success: false, error: "needsText" };
  if (!settings.endsAt) return { success: false, error: "needsDate" };
  return { success: true, settings };
}

/** Whether the bar has everything it needs and its date is still ahead. */
export function countdownBarRuns(bar: Pick<StoreCountdownBar, "ar" | "en" | "endsAt">, now: number): boolean {
  return Boolean(bar.ar || bar.en) && bar.endsAt !== null && Date.parse(bar.endsAt) > now;
}

export function countdownBarText(bar: Pick<StoreCountdownBar, "ar" | "en">, locale: string): string {
  return locale === "ar" ? bar.ar || bar.en : bar.en || bar.ar;
}

/** Black or white text, whichever reads better on the colour (WCAG relative luminance). */
export function countdownBarInk(color: string): "#000000" | "#ffffff" {
  const channel = (at: number) => {
    const value = parseInt(color.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  const luminance = 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
  return (luminance + 0.05) / 0.05 > 1.05 / (luminance + 0.05) ? "#000000" : "#ffffff";
}
