import { SOCIAL_PLATFORMS } from "@workspace/store-sections/social";
import type { MediaBuyerChargeModel, MediaBuyerPlatform, MediaBuyerStatus } from "@workspace/lib/media-buyers";

export const TABS = ["pending", "approved", "paused", "rejected", "reports"] as const;
export type MediaBuyersTab = (typeof TABS)[number];

export const TAB_LABELS: Record<MediaBuyersTab, string> = {
  pending: "Pending",
  approved: "Approved",
  paused: "Paused",
  rejected: "Rejected",
  reports: "Reports",
};

export function parseTab(value: string | undefined): MediaBuyersTab {
  return (TABS as readonly string[]).includes(value ?? "") ? (value as MediaBuyersTab) : "pending";
}

export const STATUS_LABELS: Record<MediaBuyerStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  paused: "Paused",
};

export const CHARGE_LABELS: Record<MediaBuyerChargeModel, string> = {
  fixed: "Fixed fee",
  percent: "Percent of ad spend",
  both: "Fixed fee and percent",
};

export const PLATFORM_LABELS: Record<MediaBuyerPlatform, string> = {
  meta: "Meta",
  tiktok: "TikTok",
  google: "Google",
  snapchat: "Snapchat",
  other: "Other",
};

export const LINK_LABELS: Record<string, string> = {
  ...Object.fromEntries(SOCIAL_PLATFORMS.map((platform) => [platform.key, platform.label.en])),
  website: "Website",
  other: "Other",
};

export const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat("en-EG", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Cairo" }).format(new Date(iso));

/** A link is shown as a link only when it is plain https; anything else stays text. */
export const isHttpsLink = (value: string) => /^https:\/\//i.test(value);

/** Public URL of a buyer's photo (public `media-buyers` bucket). */
export function photoUrl(path: string | null): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!path || !base) return null;
  return `${base.replace(/\/+$/, "")}/storage/v1/object/public/media-buyers/${path.split("/").map(encodeURIComponent).join("/")}`;
}
