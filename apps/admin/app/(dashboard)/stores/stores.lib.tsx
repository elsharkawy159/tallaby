import type { IntegrationProvider } from "@workspace/lib/integrations";
import { dateTime } from "@/components/admin-ui/format";
import { StatusBadge } from "@/components/admin-ui/pill";

/** The kit's badge under this module's older names (store and integration pages). */
export function SiteStatusBadge({ status }: { status: string }) {
  return <StatusBadge kind="site" status={status} />;
}

/** Nothing for an active store: only the exception is worth a badge. */
export function StoreStatusBadge({ status }: { status: string }) {
  return status === "active" ? null : <StatusBadge kind="store" status={status} />;
}

export function IntegrationStatusBadge({ status }: { status: string }) {
  return <StatusBadge kind="integration" status={status} />;
}

export const formatAdminDate = dateTime;

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: "Cash on delivery",
  vodafone_cash: "Vodafone Cash",
  e_cash: "Etisalat Cash",
  we_pay: "WE Pay",
  orange_cash: "Orange Cash",
  instapay: "InstaPay",
};

/** Every store app provider's name (registry + DB CHECK); one list for the admin pages and the bell. */
export const PROVIDER_LABELS: Record<IntegrationProvider, string> & Record<string, string> = {
  meta_pixel: "Meta Pixel",
  google_analytics: "Google Analytics",
  google_tag_manager: "Google Tag Manager",
  meta_capi: "Meta Conversions API",
  tiktok_pixel: "TikTok Pixel",
  snapchat_pixel: "Snapchat Pixel",
  google_sheets: "Google Sheets",
  shopify_import: "Shopify import",
  bosta: "Bosta",
  paymob: "Paymob (seller gateway)",
  kashier: "Kashier (seller gateway)",
  easykash: "EasyKash (seller gateway)",
  tallaby_pay: "Tallaby Pay",
  wassalha: "Wassalha (Egypt Post)",
};

/** A localized jsonb value ({ en, ar }) or plain string → one display string. */
export function localizedText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    for (const key of ["en", "ar"]) if (typeof record[key] === "string" && record[key]) return record[key] as string;
  }
  return "—";
}
