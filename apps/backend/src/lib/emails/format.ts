import {
  emailDateLocale,
  emailIntlLocale,
  type EmailLocale,
} from "@workspace/emails";

export const DEFAULT_CURRENCY = "EGP";

export const SITE_URL = (
  process.env.ECOMMERCE_URL ||
  process.env.NEXT_PUBLIC_SITE_URL ||
  "https://www.tallaby.com"
).replace(/\/+$/, "");

export const DASHBOARD_URL = (process.env.DASHBOARD_URL || "https://dashboard.tallaby.com").replace(/\/+$/, "");

export function formatMoney(
  value: string | number | null | undefined,
  locale: EmailLocale,
  currency: string = DEFAULT_CURRENCY,
): string {
  const amount = Number(value ?? 0);
  return new Intl.NumberFormat(emailIntlLocale(locale), {
    style: "currency",
    currency: currency || DEFAULT_CURRENCY,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function toDate(value: string | Date | null | undefined): Date {
  const date = value ? new Date(value) : new Date();
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function formatDate(value: string | Date | null | undefined, locale: EmailLocale): string {
  return toDate(value).toLocaleDateString(emailDateLocale(locale), {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Africa/Cairo",
  });
}

export function formatDateTime(value: string | Date | null | undefined, locale: EmailLocale): string {
  return toDate(value).toLocaleString(emailDateLocale(locale), {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Africa/Cairo",
  });
}

export function addDays(value: string | Date | null | undefined, days: number): Date {
  return new Date(toDate(value).getTime() + days * 24 * 60 * 60 * 1000);
}

/**
 * Resolves a product image to an absolute URL. Storage keys are expanded to
 * their Supabase public URL; anything we cannot resolve confidently is dropped
 * so the email never renders a broken image.
 */
export function resolveImageUrl(images: unknown): string | null {
  const first = Array.isArray(images) ? (images[0] as unknown) : images;
  const key =
    typeof first === "string"
      ? first
      : typeof (first as { url?: unknown } | null)?.url === "string"
        ? (first as { url: string }).url
        : null;

  if (!key?.trim()) return null;
  if (key.startsWith("http://") || key.startsWith("https://")) return key;

  return storagePublicUrl("products", key);
}

/** The public address of a file in our storage; null when neither of the two settings that name our project is set. */
export function storagePublicUrl(bucket: "products" | "store-media", key: string): string | null {
  const projectId = process.env.NEXT_PUBLIC_SUPABASE_PROJECT_ID?.trim();
  const origin = projectId ? `https://${projectId}.supabase.co` : process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, "");
  if (!origin?.startsWith("https://")) return null;
  const path = key.replace(/^\/+/, "").split("/").map(encodeURIComponent).join("/");
  return `${origin}/storage/v1/object/public/${bucket}/${path}`;
}

/**
 * An EGP amount from piastres for a seller email: "200 جنيه" in Arabic, "EGP 200" in English.
 * Whole pounds have no decimals; piastres show two ("EGP 0.50"). Prices come from the billing constants, never typed in copy.
 */
export function egpAmountText(piastres: number, locale: EmailLocale): string {
  const whole = piastres % 100 === 0;
  const number = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(piastres / 100);
  return locale === "ar" ? `${number} جنيه` : `EGP ${number}`;
}

export function joinUrl(base: string, path: string): string {
  return `${base.replace(/\/+$/, "")}${path.startsWith("/") ? path : `/${path}`}`;
}
