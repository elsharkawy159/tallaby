/**
 * Media Buyers directory (ROADMAP.md F-151, migration 0215). Pure: limits,
 * profile validation, phone and WhatsApp handling, the re-review rule and the
 * list filters. Server functions are in `./server`.
 *
 * A media buyer is a Supabase auth user with a `media_buyers` row. It is not a
 * seller: signing in creates no seller, store or wallet.
 */
import { z } from "zod";
import { SOCIAL_PLATFORM_KEYS, normalizeSocialLink } from "@workspace/store-sections/social";

export const MEDIA_BUYER_CHARGE_MODELS = ["fixed", "percent", "both"] as const;
export type MediaBuyerChargeModel = (typeof MEDIA_BUYER_CHARGE_MODELS)[number];

export const MEDIA_BUYER_STATUSES = ["pending", "approved", "rejected", "paused"] as const;
export type MediaBuyerStatus = (typeof MEDIA_BUYER_STATUSES)[number];

export const MEDIA_BUYER_PLATFORMS = ["meta", "tiktok", "google", "snapchat", "other"] as const;
export type MediaBuyerPlatform = (typeof MEDIA_BUYER_PLATFORMS)[number];

/**
 * Link keys a profile can hold: the shared social platform keys
 * (`@workspace/store-sections/social`, the same as a store's social links),
 * a portfolio `website`, and the older `other`. Profiles saved before the
 * shared list (whatsapp, facebook, instagram, tiktok, website, other) are all
 * still valid. `other` is no longer offered in the form but is kept when saved.
 */
export const MEDIA_BUYER_LINK_KEYS = [...SOCIAL_PLATFORM_KEYS, "website", "other"] as const;
export type MediaBuyerLinkKey = (typeof MEDIA_BUYER_LINK_KEYS)[number];
export type MediaBuyerLinks = Partial<Record<MediaBuyerLinkKey, string>>;

/** The links the form offers, in order: WhatsApp first, the portfolio website last. */
export const MEDIA_BUYER_FORM_LINK_KEYS = ["whatsapp", "facebook", "instagram", "tiktok", "youtube", "linkedin", "x", "snapchat", "telegram", "website"] as const satisfies readonly MediaBuyerLinkKey[];

export function isMediaBuyerLinkKey(key: string): key is MediaBuyerLinkKey {
  return (MEDIA_BUYER_LINK_KEYS as readonly string[]).includes(key);
}

export const MEDIA_BUYER_REPORT_STATUSES = ["open", "resolved"] as const;
export type MediaBuyerReportStatus = (typeof MEDIA_BUYER_REPORT_STATUSES)[number];

/** Same caps as the 0215 CHECK constraints. */
export const MEDIA_BUYER_NAME_MIN = 2;
export const MEDIA_BUYER_NAME_MAX = 80;
export const MEDIA_BUYER_ABOUT_MIN = 20;
export const MEDIA_BUYER_ABOUT_MAX = 1000;
export const MEDIA_BUYER_YEARS_MAX = 50;
export const MEDIA_BUYER_REASON_MAX = 500;
export const MEDIA_BUYER_LINK_MAX = 300;
export const MEDIA_BUYER_EMAIL_MAX = 254;
export const MEDIA_BUYER_MAX_PLATFORMS = 5;

export const MEDIA_BUYER_BUCKET = "media-buyers";
export const MEDIA_BUYER_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const MEDIA_BUYER_PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type MediaBuyerPhotoType = (typeof MEDIA_BUYER_PHOTO_TYPES)[number];

export const MEDIA_BUYERS_PAGE_SIZE = 24;
const MAX_PAGE = 1000;

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_RE = new RegExp(`^${UUID}$`, "i");

const PHOTO_EXT: Record<MediaBuyerPhotoType, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isMediaBuyerStatus(value: unknown): value is MediaBuyerStatus {
  return typeof value === "string" && (MEDIA_BUYER_STATUSES as readonly string[]).includes(value);
}

/** Why a photo can't be used, or null when it can. Checked in the browser and again when signing. */
export function mediaBuyerPhotoProblem(file: { type: string; size: number }): "type" | "size" | null {
  if (!(MEDIA_BUYER_PHOTO_TYPES as readonly string[]).includes(file.type)) return "type";
  if (!Number.isFinite(file.size) || file.size <= 0 || file.size > MEDIA_BUYER_PHOTO_MAX_BYTES) return "size";
  return null;
}

/** `<userId>/<fileId>.<ext>` for a new photo, or null for an unsupported type or bad ids. */
export function buildMediaBuyerPhotoPath(userId: string, fileId: string, mimeType: string): string | null {
  const ext = PHOTO_EXT[mimeType as MediaBuyerPhotoType];
  if (!ext || !UUID_RE.test(userId) || !UUID_RE.test(fileId)) return null;
  return `${userId.toLowerCase()}/${fileId.toLowerCase()}.${ext}`;
}

/** Only photos in the caller's own folder, in the shape buildMediaBuyerPhotoPath makes. */
export function isOwnMediaBuyerPhotoPath(userId: string, path: unknown): path is string {
  if (typeof path !== "string" || !UUID_RE.test(userId)) return false;
  return new RegExp(`^${userId.toLowerCase()}/${UUID}\\.(jpg|png|webp)$`).test(path);
}

/**
 * A contact phone as `+<country><number>`, or null. An Egyptian mobile
 * (`01[0125]xxxxxxxx`) becomes `+20…`; `+…` and `00…` need 8–15 digits.
 * Spaces, dashes, dots and brackets are ignored; any other character rejects.
 */
export function normalizeContactPhone(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const compact = raw.replace(/[\s\-.()]/g, "");
  if (!compact) return null;
  if (/^01[0125]\d{8}$/.test(compact)) return `+20${compact.slice(1)}`;
  const international = compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
  if (/^\+[1-9]\d{7,14}$/.test(international)) return international;
  return null;
}

/** A public https address: no user:password, a dotted host, no whitespace, within the cap. */
export function isMediaBuyerHttpsUrl(value: string): boolean {
  if (value.length > MEDIA_BUYER_LINK_MAX || /\s/.test(value)) return false;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password) return false;
  const host = url.hostname;
  return host.includes(".") && !host.startsWith(".") && !host.endsWith(".");
}

/**
 * A WhatsApp link from what the buyer typed: a phone number (Egyptian or
 * international) or an `https://wa.me/<number>` link. Returns the canonical
 * `https://wa.me/<digits>` (any `?text=` is dropped), or null for anything else.
 */
export function normalizeWhatsappLink(raw: string | null | undefined): string | null {
  const value = (raw ?? "").trim();
  if (!value) return null;
  if (/^https?:/i.test(value)) {
    if (!isMediaBuyerHttpsUrl(value)) return null;
    const url = new URL(value);
    if (url.hostname.toLowerCase() !== "wa.me") return null;
    const digits = url.pathname.replace(/^\/+/, "").replace(/\/+$/, "");
    if (!/^[1-9]\d{7,14}$/.test(digits)) return null;
    return `https://wa.me/${digits}`;
  }
  const phone = normalizeContactPhone(value);
  return phone ? `https://wa.me/${phone.slice(1)}` : null;
}

/** The WhatsApp button target: the buyer's WhatsApp link, else their contact phone. */
export function whatsappUrl(link: string | null, phone: string): string {
  const fromLink = normalizeWhatsappLink(link);
  if (fromLink) return fromLink;
  const normalized = normalizeContactPhone(phone);
  return normalized ? `https://wa.me/${normalized.slice(1)}` : "";
}

/**
 * The canonical https link for what the buyer typed for one link key, or null.
 * WhatsApp takes a number or a wa.me link, the shared social platforms follow
 * `normalizeSocialLink` (a handle or a link on the platform's own domains),
 * and `website` / `other` take any public https address.
 */
export function normalizeMediaBuyerLink(key: string, raw: string): string | null {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value || value.length > MEDIA_BUYER_LINK_MAX || !isMediaBuyerLinkKey(key)) return null;
  // Only https: the shared social rules would upgrade an http link, this directory refuses it.
  if (/^http:/i.test(value)) return null;
  if (key === "whatsapp") return normalizeWhatsappLink(value);
  if (key === "website" || key === "other") {
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`;
    return isMediaBuyerHttpsUrl(withScheme) ? withScheme : null;
  }
  const link = normalizeSocialLink(key, value);
  return link && link.length <= MEDIA_BUYER_LINK_MAX ? link : null;
}

const cleanedLinks = z.record(z.string(), z.unknown()).transform((input, ctx) => {
  const out: MediaBuyerLinks = {};
  for (const key of Object.keys(input)) {
    if (!isMediaBuyerLinkKey(key)) {
      ctx.addIssue({ code: "custom", message: "invalid_link", path: [key] });
      continue;
    }
    const raw = input[key];
    if (raw === null || raw === undefined) continue;
    if (typeof raw !== "string") {
      ctx.addIssue({ code: "custom", message: "invalid_link", path: [key] });
      continue;
    }
    const value = raw.trim();
    if (!value) continue;
    const link = normalizeMediaBuyerLink(key, value);
    if (!link) ctx.addIssue({ code: "custom", message: "invalid_link", path: [key] });
    else out[key] = link;
  }
  return out;
});

/** What the buyer sends from the profile form. `photoPath` is re-checked against the session user on the server. */
export const mediaBuyerProfileInputSchema = z.object({
  displayName: z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(MEDIA_BUYER_NAME_MIN).max(MEDIA_BUYER_NAME_MAX)),
  photoPath: z.string().max(200).nullable().default(null),
  yearsExperience: z.number().int().min(0).max(MEDIA_BUYER_YEARS_MAX),
  about: z
    .string()
    .transform((value) => value.trim())
    .pipe(z.string().min(MEDIA_BUYER_ABOUT_MIN).max(MEDIA_BUYER_ABOUT_MAX)),
  chargeModel: z.enum(MEDIA_BUYER_CHARGE_MODELS),
  email: z
    .string()
    .transform((value) => value.trim().toLowerCase())
    .pipe(z.string().max(MEDIA_BUYER_EMAIL_MAX).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)),
  phone: z
    .string()
    .max(40)
    .transform((value, ctx) => {
      const phone = normalizeContactPhone(value);
      if (!phone) ctx.addIssue({ code: "custom", message: "invalid_phone" });
      return phone ?? "";
    }),
  links: cleanedLinks.default({}),
  platforms: z
    .array(z.enum(MEDIA_BUYER_PLATFORMS))
    .max(MEDIA_BUYER_MAX_PLATFORMS * 2)
    .default([])
    .transform((list) => [...new Set(list)]),
});

export type MediaBuyerProfileInput = z.input<typeof mediaBuyerProfileInputSchema>;
export type MediaBuyerProfile = z.output<typeof mediaBuyerProfileInputSchema>;

/** The fields that decide whether a saved profile has to be reviewed again. */
type ReviewedFields = Pick<MediaBuyerProfile, "displayName" | "photoPath" | "about" | "email" | "phone" | "links">;

function stableLinks(links: MediaBuyerLinks): string {
  return JSON.stringify(Object.keys(links).sort().map((key) => [key, links[key as MediaBuyerLinkKey] ?? ""]));
}

/** True when text, photo or contact details changed: years, charge model and platforms never need a new review. */
export function needsReReview(prev: ReviewedFields, next: ReviewedFields): boolean {
  return (
    prev.displayName !== next.displayName ||
    (prev.photoPath ?? null) !== (next.photoPath ?? null) ||
    prev.about !== next.about ||
    prev.email !== next.email ||
    prev.phone !== next.phone ||
    stableLinks(prev.links) !== stableLinks(next.links)
  );
}

export type MediaBuyerFilters = {
  chargeModel?: MediaBuyerChargeModel;
  minYears?: number;
  platform?: MediaBuyerPlatform;
  page: number;
};

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * List filters from URL search params: `charge` (fixed | percent | both),
 * `years` (minimum years), `platform`, `page` (1-based). Junk is ignored.
 */
export function parseMediaBuyerFilters(sp: Record<string, string | string[] | undefined>): MediaBuyerFilters {
  const filters: MediaBuyerFilters = { page: 1 };
  const charge = firstParam(sp.charge);
  if (charge && (MEDIA_BUYER_CHARGE_MODELS as readonly string[]).includes(charge)) {
    filters.chargeModel = charge as MediaBuyerChargeModel;
  }
  const years = firstParam(sp.years);
  if (years && /^\d{1,6}$/.test(years)) {
    const n = Number(years);
    if (n > 0) filters.minYears = Math.min(n, MEDIA_BUYER_YEARS_MAX);
  }
  const platform = firstParam(sp.platform);
  if (platform && (MEDIA_BUYER_PLATFORMS as readonly string[]).includes(platform)) {
    filters.platform = platform as MediaBuyerPlatform;
  }
  const page = firstParam(sp.page);
  if (page && /^\d{1,6}$/.test(page)) {
    const n = Number(page);
    if (n >= 1) filters.page = Math.min(n, MAX_PAGE);
  }
  return filters;
}

/** One approved profile as the seller sees it (contact details included: approved rows only). */
export type MediaBuyerCard = {
  userId: string;
  displayName: string;
  /** Public URL of the photo, or null. */
  photoUrl: string | null;
  yearsExperience: number;
  about: string;
  chargeModel: MediaBuyerChargeModel;
  platforms: MediaBuyerPlatform[];
  email: string;
  phone: string;
  links: MediaBuyerLinks;
  /** Ready `https://wa.me/…` target. */
  whatsappUrl: string;
};

/** The signed-in buyer's own profile. */
export type OwnMediaBuyerProfile = {
  userId: string;
  displayName: string;
  photoPath: string | null;
  photoUrl: string | null;
  yearsExperience: number;
  about: string;
  chargeModel: MediaBuyerChargeModel;
  email: string;
  phone: string;
  links: MediaBuyerLinks;
  platforms: MediaBuyerPlatform[];
  status: MediaBuyerStatus;
  rejectReason: string | null;
  /** Who paused it: only `buyer` can be resumed by the buyer. */
  pausedBy: "buyer" | "admin" | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const mediaBuyerReportReasonSchema = z
  .string()
  .transform((value) => value.trim())
  .pipe(z.string().min(1).max(MEDIA_BUYER_REASON_MAX));

export const mediaBuyerRejectReasonSchema = mediaBuyerReportReasonSchema;
