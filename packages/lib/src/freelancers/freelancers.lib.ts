/**
 * Freelancers (ROADMAP.md F-182, migration 0223). Pure: limits, input rules,
 * contact links, the rating score and a service's state. Safe on the client.
 * Server functions are in `./server`.
 *
 * A freelancer is a Supabase auth user with a `freelancers` row. Becoming one
 * creates no seller, store or wallet.
 */
import { z } from "zod";
import { normalizeSocialLink } from "@workspace/store-sections/social";

/** A key of `talent_categories` (0227), which Admin manages. */
export type FreelancerCategory = string;
export type TalentCategory = { key: FreelancerCategory; nameAr: string; nameEn: string; slug: string; /** Null for a main category. */ parentKey: string | null; position: number; isActive: boolean };

export const FREELANCER_CURRENCIES = ["EGP", "SAR", "AED", "USD"] as const;
export type FreelancerCurrency = (typeof FREELANCER_CURRENCIES)[number];

/** WhatsApp first: it is the main button, and the only one that unlocks rating. */
export const FREELANCER_CHANNELS = ["whatsapp", "phone", "telegram", "email"] as const;
export type FreelancerChannel = (typeof FREELANCER_CHANNELS)[number];

/** Days a freelancer can see their numbers for. */
export const FREELANCER_PERIODS = [7, 30, 90] as const;
export type FreelancerPeriod = (typeof FREELANCER_PERIODS)[number];

/** Until Admin changes it (`talent_settings`, 0227). */
export const FREELANCER_MAX_SERVICES = 3;
export const FREELANCER_MAX_WORKS = 6;

/** Same caps as the 0223 and 0227 CHECK constraints. */
export const FREELANCER_NAME_MIN = 2;
export const FREELANCER_NAME_MAX = 80;
export const FREELANCER_JOB_MIN = 2;
export const FREELANCER_JOB_MAX = 80;
export const FREELANCER_BIO_MAX = 4000;
export const FREELANCER_MAX_SKILLS = 15;
export const FREELANCER_SKILL_MAX = 30;
export const FREELANCER_EMAIL_MAX = 254;
export const FREELANCER_USERNAME_MIN = 3;
export const FREELANCER_USERNAME_MAX = 30;
export const FREELANCER_CITY_MAX = 60;
/** Languages a freelancer can say they work in. Names come from the browser's own list. */
export const FREELANCER_LANGUAGES = ["ar", "en", "fr", "de", "es", "it", "tr", "ru"] as const;
export const SERVICE_DELIVERY_DAYS_MAX = 365;
export const SERVICE_REVISIONS_MAX = 50;
export const SERVICE_MAX_FAQS = 6;
export const SERVICE_QUESTION_MAX = 150;
export const SERVICE_ANSWER_MAX = 600;
export const SERVICE_TITLE_MIN = 5;
export const SERVICE_TITLE_MAX = 100;
export const SERVICE_DESCRIPTION_MIN = 30;
export const SERVICE_DESCRIPTION_MAX = 8000;
export const WORK_TITLE_MIN = 2;
export const WORK_TITLE_MAX = 100;
export const WORK_DESCRIPTION_MAX = 2000;
export const WORK_LINK_MAX = 300;
export const FREELANCER_MAX_IMAGES = 8;
export const FREELANCER_REASON_MIN = 3;
export const FREELANCER_REASON_MAX = 500;
export const RATING_COMMENT_MAX = 500;
export const CONTACT_MESSAGE_MAX = 1000;

export const FREELANCER_BUCKET = "freelancers";
export const FREELANCER_IMAGE_MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;
export type FreelancerImageType = keyof typeof IMAGE_EXT;
export const FREELANCER_IMAGE_TYPES = Object.keys(IMAGE_EXT) as FreelancerImageType[];

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const UUID_RE = new RegExp(`^${UUID}$`, "i");

export const isUuid = (value: unknown): value is string => typeof value === "string" && UUID_RE.test(value);
/** The shape of a category key. Whether it exists is the database's answer. */
export const isFreelancerCategory = (value: unknown): value is FreelancerCategory => typeof value === "string" && /^[a-z][a-z_]{1,39}$/.test(value);
export const isFreelancerChannel = (value: unknown): value is FreelancerChannel => (FREELANCER_CHANNELS as readonly unknown[]).includes(value);

/* ── Text ──────────────────────────────────────────────────────────────── */

export const latinDigits = (text: string) => text.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));

/** One line ending, no control characters (Postgres refuses NUL), no outer spaces. */
// eslint-disable-next-line no-control-regex -- removing them is the point
const cleanText = (text: string) => text.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim();

/** Cleaned text of `min` to `max` characters, counted the way Postgres does (an emoji is one). */
const text = (min: number, max: number) =>
  z
    .string()
    .transform(cleanText)
    .refine((value) => [...value].length >= min && [...value].length <= max);

/** Empty means "not given"; anything else must be valid. */
const optional = (read: (value: string) => string | null) =>
  z
    .string()
    .max(1000)
    .nullable()
    .transform((value, ctx) => {
      const typed = cleanText(value ?? "");
      if (!typed) return null;
      const result = read(typed);
      if (result === null) ctx.addIssue({ code: "custom", message: "invalid" });
      return result;
    });

/* ── Categories and public addresses ───────────────────────────────────── */

export const talentCategoryName = (category: Pick<TalentCategory, "nameAr" | "nameEn">, locale: string) => (locale.startsWith("ar") ? category.nameAr : category.nameEn);

/** Names by key, for cards and labels. */
export const talentCategoryNames = (categories: TalentCategory[], locale: string): Record<string, string> =>
  Object.fromEntries(categories.map((category) => [category.key, talentCategoryName(category, locale)]));

/** Main categories in order, each followed by its own. */
export function sortTalentCategories(categories: TalentCategory[]): TalentCategory[] {
  const order = (a: TalentCategory, b: TalentCategory) => a.position - b.position || a.key.localeCompare(b.key);
  return categories
    .filter((category) => category.parentKey === null)
    .sort(order)
    .flatMap((main) => [main, ...categories.filter((category) => category.parentKey === main.key).sort(order)]);
}

const slugOf = (value: string, pattern: RegExp, max: number) =>
  [...value.normalize("NFKC").toLowerCase().replace(pattern, "-")].slice(0, max).join("").replace(/^-+|-+$/g, "");

/** `/services/<this>`. It ends with the short id, which alone finds the service, so a new title never breaks a link. */
export const serviceSlug = (title: string, shortId: string) => [slugOf(title.replace(/[\u064b-\u065f\u0640]/g, ""), /[^\p{L}\p{N}]+/gu, 60), shortId].filter(Boolean).join("-");
export const serviceShortId = (slug: string): string | null => /(?:^|-)([0-9a-f]{10})$/.exec(slug)?.[1] ?? null;

/** A first username from a Latin name, or null for one that has too few Latin letters. `suffix` keeps it free. */
export function usernameFrom(name: string, suffix: string): string | null {
  const base = slugOf(name.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), /[^a-z0-9]+/g, 20);
  return base.length >= 3 && !isReservedUsername(base) ? `${base}-${suffix}` : null;
}

/** Nobody can look like Tallaby. */
const isReservedUsername = (username: string) => /tal+aby/.test(username.replaceAll("-", "")) || ["admin", "support", "help", "official", "talent"].includes(username);

/* ── Contact details ───────────────────────────────────────────────────── */

/**
 * A number as `+<country><number>`, or null. An Egyptian mobile typed locally
 * becomes `+20…`; every other country needs its `+` or `00`. Arabic digits,
 * spaces and the direction marks chats add around a number are fine.
 */
export function freelancerPhone(raw: string): string | null {
  const compact = latinDigits(raw).replace(/[\s\-.()\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, "");
  if (/^01[0125]\d{8}$/.test(compact)) return `+20${compact.slice(1)}`;
  const international = compact.replace(/^00/, "+");
  return /^\+[1-9]\d{7,14}$/.test(international) ? international : null;
}

/** The user name in `@name`, `t.me/name` or a full link, or null. */
export function telegramName(raw: string): string | null {
  const link = normalizeSocialLink("telegram", raw.trim());
  return link ? (/^https:\/\/(?:t|telegram)\.me\/([A-Za-z0-9_]{5,32})\/?$/.exec(link)?.[1] ?? null) : null;
}

const contactEmail = (raw: string): string | null => {
  const email = raw.toLowerCase();
  return email.length <= FREELANCER_EMAIL_MAX && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
};

/** The address one contact button opens. Server only in practice: `value` must never reach a page. */
export function contactUrl(channel: FreelancerChannel, value: string, message: string): string {
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/${value.replace(/\D/g, "")}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
    case "phone":
      return `tel:${value}`;
    case "telegram":
      return `https://t.me/${encodeURIComponent(value)}`;
    case "email":
      return `mailto:${encodeURIComponent(value).replace("%40", "@")}${message ? `?body=${encodeURIComponent(message)}` : ""}`;
  }
}

/** A public https address (https:// added when missing), or null. */
function publicLink(raw: string): string | null {
  const value = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  if (value.length > WORK_LINK_MAX || /\s/.test(value) || !URL.canParse(value)) return null;
  const url = new URL(value);
  if (url.protocol !== "https:" || url.username || url.password) return null;
  return /^[^.].*\.[^.]+$/.test(url.hostname) && !CHAT_HOSTS.test(url.hostname) ? url.href : null;
}

/** A link that opens a chat is a way of contact, not a past work. */
const CHAT_HOSTS = /^(?:.+\.)?(?:wa\.me|wa\.link|whatsapp\.com|t\.me|telegram\.me|m\.me|ig\.me|signal\.me|messenger\.com)$/;

/* ── Images ────────────────────────────────────────────────────────────── */

/** Why a file can't be used, or null. Checked in the browser and again when signing. */
export function freelancerImageProblem(file: { type: string; size: number }): "type" | "size" | null {
  if (!Object.hasOwn(IMAGE_EXT, file.type)) return "type";
  return file.size > 0 && file.size <= FREELANCER_IMAGE_MAX_BYTES ? null : "size";
}

/** `<userId>/<fileId>.<ext>`, or null for an unsupported type or bad ids. */
export function buildFreelancerImagePath(userId: string, fileId: string, type: string): string | null {
  if (!Object.hasOwn(IMAGE_EXT, type) || !isUuid(userId) || !isUuid(fileId)) return null;
  return `${userId.toLowerCase()}/${fileId.toLowerCase()}.${IMAGE_EXT[type as FreelancerImageType]}`;
}

/** Only images in the freelancer's own folder, in the shape `buildFreelancerImagePath` makes. */
export function isOwnFreelancerImagePath(userId: string, path: unknown): path is string {
  if (typeof path !== "string" || !isUuid(userId)) return false;
  return new RegExp(`^${userId.toLowerCase()}/${UUID}\\.(jpg|png|webp)$`).test(path);
}

export function freelancerImageUrl(path: string | null): string | null {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  return path && base ? `${base.replace(/\/+$/, "")}/storage/v1/object/public/${FREELANCER_BUCKET}/${path}` : null;
}

/* ── Prices ────────────────────────────────────────────────────────────── */

const CURRENCY_WORDS: Record<FreelancerCurrency, string> = { EGP: "جنيه", SAR: "ريال", AED: "درهم", USD: "دولار" };

/** "1,500 جنيه" or "1,500 EGP". English digits in both languages, as everywhere in Tallaby. */
export function freelancerPrice(amount: string, currency: FreelancerCurrency, locale: string): string {
  const arabic = locale.startsWith("ar");
  return `${new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(Number(amount))} ${arabic ? CURRENCY_WORDS[currency] : currency}`;
}

/* ── Ratings ───────────────────────────────────────────────────────────── */

/** Every service starts with this many imaginary ratings of this many stars, so one 5.0 can't beat 4.9 from 600. */
export const RATING_PRIOR_COUNT = 5;
export const RATING_PRIOR_STARS = 3.5;

/** What "top rated" sorts by. Sellers see `ratingAverage`, never this. */
export const ratingScore = (count: number, sum: number) => (RATING_PRIOR_COUNT * RATING_PRIOR_STARS + sum) / (RATING_PRIOR_COUNT + count);

/** The real average with one decimal, or null without ratings. */
export const ratingAverage = (count: number, sum: number) => (count > 0 ? Math.round((sum / count) * 10) / 10 : null);

/* ── What the forms send ───────────────────────────────────────────────── */

const requiredPhone = z.string().max(100).transform((value, ctx) => {
  const phone = freelancerPhone(value);
  if (!phone) ctx.addIssue({ code: "custom", message: "invalid" });
  return phone ?? "";
});

const imagePath = z.string().min(1).max(200);
const images = z
  .array(imagePath)
  .max(FREELANCER_MAX_IMAGES)
  .transform((paths) => [...new Set(paths)]);

/** Arabic or English digits, with or without thousands separators; "" is no price. */
const price = optional((typed) => {
  const value = latinDigits(typed).replaceAll("٫", ".").replaceAll("٬", ",");
  // A comma only separates thousands: "12,5" is refused, never read as 125.
  if (!/^(\d{1,7}|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(value)) return null;
  const amount = Number(value.replaceAll(",", ""));
  return amount > 0 && amount < 10_000_000 ? amount.toFixed(2) : null;
});

/** Up to `max` skills, without repeats. */
const skillList = (max: number) =>
  z
    .array(z.string().transform(cleanText))
    .transform((skills) => {
      const seen = new Set<string>();
      return skills.filter((skill) => skill && !seen.has(skill.toLowerCase()) && seen.add(skill.toLowerCase()));
    })
    .pipe(z.array(text(1, FREELANCER_SKILL_MAX)).max(max));

/** The field rules that jobs and proposals share (`jobs.lib.ts`). */
export const talentFields = { text, price, phone: requiredPhone, skills: skillList };

export const freelancerWelcomeSchema = z.object({
  displayName: text(FREELANCER_NAME_MIN, FREELANCER_NAME_MAX),
  jobTitle: text(FREELANCER_JOB_MIN, FREELANCER_JOB_MAX),
  country: z
    .string()
    .transform((value) => value.trim().toUpperCase())
    .pipe(z.string().regex(/^[A-Z]{2}$/)),
  whatsapp: requiredPhone,
});
export type FreelancerWelcomeInput = z.input<typeof freelancerWelcomeSchema>;

/** Someone who hires (0228). The name is all we ask: nothing else is used yet. */
export const TALENT_CLIENT_NAME_MAX = 60;
export const talentClientSchema = z.object({ displayName: text(FREELANCER_NAME_MIN, TALENT_CLIENT_NAME_MAX) });
export type TalentClientInput = z.input<typeof talentClientSchema>;

/** What a person can save for later: a freelancer by user id, or a service by id. */
export const TALENT_SAVED_KINDS = ["freelancer", "service"] as const;
export type TalentSavedKind = (typeof TALENT_SAVED_KINDS)[number];
export const TALENT_SAVED_MAX = 200;

export const freelancerProfileSchema = freelancerWelcomeSchema.extend({
  photoPath: imagePath.nullable(),
  username: z
    .string()
    .transform((value) => value.trim().toLowerCase())
    .pipe(z.string().min(FREELANCER_USERNAME_MIN).max(FREELANCER_USERNAME_MAX).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/))
    .refine((value) => !isReservedUsername(value)),
  city: text(0, FREELANCER_CITY_MAX),
  languages: z.array(z.enum(FREELANCER_LANGUAGES)).transform((codes) => FREELANCER_LANGUAGES.filter((code) => codes.includes(code))),
  coverPath: imagePath.nullable(),
  isAvailable: z.boolean(),
  bio: text(0, FREELANCER_BIO_MAX),
  skills: skillList(FREELANCER_MAX_SKILLS),
  phone: optional(freelancerPhone),
  telegram: optional(telegramName),
  contactEmail: optional(contactEmail),
});
export type FreelancerProfileInput = z.input<typeof freelancerProfileSchema>;

export const freelancerServiceSchema = z.object({
  title: text(SERVICE_TITLE_MIN, SERVICE_TITLE_MAX),
  category: z.string().refine(isFreelancerCategory),
  description: text(SERVICE_DESCRIPTION_MIN, SERVICE_DESCRIPTION_MAX),
  coverPath: imagePath,
  galleryPaths: images,
  priceFrom: price,
  deliveryDays: z.number().int().min(1).max(SERVICE_DELIVERY_DAYS_MAX).nullable(),
  revisions: z.number().int().min(0).max(SERVICE_REVISIONS_MAX).nullable(),
  faqs: z.array(z.object({ q: text(1, SERVICE_QUESTION_MAX), a: text(1, SERVICE_ANSWER_MAX) })).max(SERVICE_MAX_FAQS),
  currency: z.enum(FREELANCER_CURRENCIES),
  isVisible: z.boolean(),
});
export type FreelancerServiceInput = z.input<typeof freelancerServiceSchema>;

export const freelancerWorkSchema = z.object({
  title: text(WORK_TITLE_MIN, WORK_TITLE_MAX),
  link: optional(publicLink),
  description: text(0, WORK_DESCRIPTION_MAX),
  coverPath: imagePath,
  imagePaths: images,
});
export type FreelancerWorkInput = z.input<typeof freelancerWorkSchema>;

export const freelancerReasonSchema = text(FREELANCER_REASON_MIN, FREELANCER_REASON_MAX);

export const freelancerRatingSchema = z.object({
  serviceId: z.string().regex(UUID_RE),
  storeId: z.string().regex(UUID_RE),
  stars: z.number().int().min(1).max(5),
  comment: text(0, RATING_COMMENT_MAX).transform((value) => value || null),
});
export type FreelancerRatingInput = z.input<typeof freelancerRatingSchema>;

/* ── A service's review ────────────────────────────────────────────────── */

/** The part of a service Admin reviews. Price, currency, delivery, revisions and visibility change at once. */
export type ServiceContent = {
  title: string;
  category: FreelancerCategory;
  description: string;
  coverPath: string | null;
  galleryPaths: string[];
  faqs: { q: string; a: string }[];
};

/** `faqs` may be missing in an edit that waited since before 0227, and Postgres gives its keys back in another order. */
export const serviceContentOf = ({ title, category, description, coverPath, galleryPaths, faqs }: Omit<ServiceContent, "faqs"> & { faqs?: ServiceContent["faqs"] }): ServiceContent => ({
  title,
  category,
  description,
  coverPath,
  galleryPaths,
  faqs: (faqs ?? []).map(({ q, a }) => ({ q, a })),
});

export const sameServiceContent = (a: ServiceContent, b: ServiceContent) => JSON.stringify(serviceContentOf(a)) === JSON.stringify(serviceContentOf(b));

export type ServiceState = "in_review" | "live" | "hidden" | "rejected" | "edit_in_review" | "edit_rejected";

/** What the freelancer sees. An edit waits while `pendingChanges` is set and has no reject reason. */
export function serviceState(row: { status: string; isVisible: boolean; pendingChanges: unknown; changesRejectReason: string | null }): ServiceState {
  if (row.status === "pending") return "in_review";
  if (row.status === "rejected") return "rejected";
  if (row.pendingChanges) return row.changesRejectReason ? "edit_rejected" : "edit_in_review";
  return row.isVisible ? "live" : "hidden";
}
