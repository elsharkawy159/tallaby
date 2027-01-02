import type { SQL, SQLWrapper } from "drizzle-orm";
import { getIdentityChecks } from "../identity/identity.server";
import {
  and,
  db,
  desc,
  eq,
  freelancerEvents,
  freelancerPortfolioItems,
  freelancerRatings,
  freelancerReports,
  freelancers,
  freelancerServices,
  isNull,
  lte,
  ne,
  sql,
  stores,
  talentClients,
  talentProjects,
} from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { escapeLikePattern, normalizeArabicSearch } from "../souq/souq-search.lib";
import { souqNormalizedSql } from "../souq/souq-sql.server";
import {
  CONTACT_MESSAGE_MAX,
  contactUrl,
  FREELANCER_CHANNELS,
  freelancerReasonSchema,
  isUuid,
  ratingAverage,
  type FreelancerCategory,
  type FreelancerChannel,
  type FreelancerCurrency,
} from "./freelancers.lib";

/**
 * What sellers see and do (ROADMAP.md F-182, 0223). Server-only. `sellerId`
 * always comes from the SESSION. A phone number, email or Telegram name leaves
 * this module only inside the address `contactFreelancer` returns; pages get
 * the list of ways that exist.
 */

/* ── Who and what sellers can see ──────────────────────────────────────── */

/** Active, not deleted, not suspended, and not closing the account. Read live, so a cancelled closing brings everything back. */
export const visibleFreelancer = sql`(${freelancers.status} = 'active' AND ${freelancers.deletedAt} IS NULL
  AND NOT EXISTS (SELECT 1 FROM users fl_u WHERE fl_u.id = ${freelancers.userId} AND fl_u.is_suspended)
  AND NOT EXISTS (SELECT 1 FROM seller_account_deletions fl_d WHERE fl_d.seller_id = ${freelancers.userId} AND fl_d.status = 'pending'))`;

const liveOnly = sql`(${freelancerServices.status} = 'approved' AND ${freelancerServices.isVisible} AND ${freelancerServices.deletedAt} IS NULL)`;

/** The one rule for every seller query and contact. Needs `freelancers` joined. */
export const visibleService = and(liveOnly, visibleFreelancer)!;

export const byTop = [desc(freelancerServices.ratingScore), desc(freelancerServices.ratingCount), desc(freelancerServices.approvedAt), freelancerServices.id];
const byNew = [desc(freelancerServices.approvedAt), freelancerServices.id];

/** Every word must be in the title, text or name, whatever the alef or marks. */
export function matchesService(q: string): SQL | undefined {
  const words = normalizeArabicSearch(q).split(" ").filter(Boolean).slice(0, 6);
  const text = souqNormalizedSql(sql`(${freelancerServices.title} || ' ' || ${freelancerServices.description} || ' ' || ${freelancers.displayName})`);
  return and(...words.map((word) => sql`${text} LIKE ${`%${escapeLikePattern(word)}%`}`));
}

/* ── Lists ─────────────────────────────────────────────────────────────── */

export type FreelancerServiceCard = {
  id: string;
  /** Ends its public address on talent.tallaby.com. */
  shortId: string;
  title: string;
  category: FreelancerCategory;
  coverPath: string | null;
  priceFrom: string | null;
  currency: FreelancerCurrency;
  ratingCount: number;
  /** One decimal; null without ratings. */
  ratingAverage: number | null;
  freelancer: { id: string; username: string; name: string; photoPath: string | null };
};

const cardColumns = {
  id: freelancerServices.id,
  shortId: freelancerServices.shortId,
  title: freelancerServices.title,
  category: freelancerServices.category,
  coverPath: freelancerServices.coverPath,
  priceFrom: freelancerServices.priceFrom,
  currency: freelancerServices.currency,
  ratingCount: freelancerServices.ratingCount,
  ratingSum: freelancerServices.ratingSum,
  freelancerId: freelancers.userId,
  freelancerUsername: freelancers.username,
  freelancerName: freelancers.displayName,
  freelancerPhoto: freelancers.photoPath,
};

export async function serviceCards(where: SQL | undefined, order: (typeof byTop)[number][], limit: number): Promise<FreelancerServiceCard[]> {
  const rows = await db
    .select(cardColumns)
    .from(freelancerServices)
    .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
    .where(and(visibleService, where))
    .orderBy(...order)
    .limit(limit);
  return rows.map(({ ratingSum, freelancerId, freelancerUsername, freelancerName, freelancerPhoto, ...row }) => ({
    ...row,
    category: row.category as FreelancerCategory,
    currency: row.currency as FreelancerCurrency,
    ratingAverage: ratingAverage(row.ratingCount, ratingSum),
    freelancer: { id: freelancerId, username: freelancerUsername, name: freelancerName, photoPath: freelancerPhoto },
  }));
}

export const FREELANCER_SERVICES_PAGE_SIZE = 24;
const MAX_PAGE = 20;

/** A main category stands for its subcategories too. */
export const inCategory = (key: FreelancerCategory) =>
  sql`(${freelancerServices.category} = ${key} OR ${freelancerServices.category} IN (SELECT key FROM talent_categories WHERE parent_key = ${key}))`;

/** Rated, and at least this much with one decimal, as the page shows it. */
export const hasStars = (count: SQLWrapper, sum: SQLWrapper, min: number) => sql`(${count} > 0 AND round(${sum}::numeric / nullif(${count}, 0), 1) >= ${min})`;

export type FreelancerServiceSort = "top" | "new";

/** Pages 1 to `page` together, so "load more" is one plain link. */
export async function listFreelancerServices(filters: {
  q: string;
  category: FreelancerCategory | null;
  sort: FreelancerServiceSort;
  page: number;
  /** Up to this price, in this currency. Services without a price are left out then. */
  maxPrice?: { amount: number; currency: FreelancerCurrency } | null;
  /** Delivered within this many days, for services that say so. */
  maxDays?: number | null;
  minStars?: number | null;
}): Promise<{ cards: FreelancerServiceCard[]; hasMore: boolean }> {
  const page = Math.min(Math.max(Math.trunc(filters.page) || 1, 1), MAX_PAGE);
  const size = page * FREELANCER_SERVICES_PAGE_SIZE;
  const rows = await serviceCards(
    and(
      matchesService(filters.q),
      filters.category ? inCategory(filters.category) : undefined,
      filters.maxPrice ? and(eq(freelancerServices.currency, filters.maxPrice.currency), lte(freelancerServices.priceFrom, String(filters.maxPrice.amount))) : undefined,
      filters.maxDays ? lte(freelancerServices.deliveryDays, filters.maxDays) : undefined,
      filters.minStars ? hasStars(freelancerServices.ratingCount, freelancerServices.ratingSum, filters.minStars) : undefined,
    ),
    filters.sort === "new" ? byNew : byTop,
    size + 1,
  );
  return { cards: rows.slice(0, size), hasMore: rows.length > size && page < MAX_PAGE };
}

/** How many live services each category has for this search. A category without any is absent. */
export async function countFreelancerServices(q: string): Promise<Partial<Record<FreelancerCategory, number>>> {
  const rows = await db
    .select({ category: freelancerServices.category, count: sql<number>`count(*)::int` })
    .from(freelancerServices)
    .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
    .where(and(visibleService, matchesService(q)))
    .groupBy(freelancerServices.category);
  return Object.fromEntries(rows.map((row) => [row.category, row.count]));
}

/* ── One freelancer, one service ───────────────────────────────────────── */

export type FreelancerSummary = {
  id: string;
  /** Their public address. */
  username: string;
  name: string;
  photoPath: string | null;
  jobTitle: string;
  country: string | null;
  city: string;
  languages: string[];
  isAvailable: boolean;
  memberSince: string;
  completedProjects: number;
  /** Every review, of deleted services too: starting again doesn't clean the record. */
  ratingCount: number;
  ratingAverage: number | null;
};

const freelancerColumns = {
  id: freelancers.userId,
  username: freelancers.username,
  name: freelancers.displayName,
  photoPath: freelancers.photoPath,
  jobTitle: freelancers.jobTitle,
  country: freelancers.country,
  city: freelancers.city,
  languages: freelancers.languages,
  isAvailable: freelancers.isAvailable,
  coverPath: freelancers.coverPath,
  memberSince: freelancers.createdAt,
  bio: freelancers.bio,
  skills: freelancers.skills,
  whatsapp: freelancers.whatsapp,
  phone: freelancers.phone,
  telegram: freelancers.telegram,
  contactEmail: freelancers.contactEmail,
  ratingCount: freelancers.ratingCount,
  ratingSum: freelancers.ratingSum,
};
const freelancerDetails = () => db.select(freelancerColumns).from(freelancers).$dynamic();
type FreelancerDetails = Awaited<ReturnType<typeof freelancerDetails>>[number];

const contactValue = (row: Pick<FreelancerDetails, "whatsapp" | "phone" | "telegram" | "contactEmail">, channel: FreelancerChannel) =>
  channel === "email" ? row.contactEmail : row[channel];
const channelsOf = (row: FreelancerDetails) => FREELANCER_CHANNELS.filter((channel) => contactValue(row, channel));

async function summaryOf({ id, username, name, photoPath, jobTitle, country, city, languages, isAvailable, memberSince, ratingCount, ratingSum }: FreelancerDetails): Promise<FreelancerSummary> {
  const completedProjects = await db.$count(talentProjects, and(eq(talentProjects.freelancerId, id), eq(talentProjects.status, "completed")));
  return { id, username, name, photoPath, jobTitle, country, city, languages, isAvailable, memberSince, completedProjects, ratingCount, ratingAverage: ratingAverage(ratingCount, ratingSum) };
}

export type FreelancerRating = { id: string; stars: number; comment: string | null; /** Who wrote it. Null for a closed account. */ name: string | null; /** The freelancer's answer. */ reply: string | null; createdAt: string };

/** The newest reviews that show. */
export function shownRatings(where: SQL, limit: number): Promise<(FreelancerRating & { about: string | null })[]> {
  return db
    .select({
      id: freelancerRatings.id,
      stars: freelancerRatings.stars,
      comment: freelancerRatings.comment,
      name: sql<string | null>`coalesce(${talentClients.displayName}, ${stores.name})`,
      reply: freelancerRatings.reply,
      createdAt: freelancerRatings.createdAt,
      about: sql<string | null>`coalesce(${talentProjects.title}, ${freelancerServices.title})`,
    })
    .from(freelancerRatings)
    .leftJoin(talentClients, eq(talentClients.userId, freelancerRatings.clientId))
    .leftJoin(stores, eq(stores.id, freelancerRatings.storeId))
    .leftJoin(talentProjects, eq(talentProjects.id, freelancerRatings.projectId))
    .leftJoin(freelancerServices, eq(freelancerServices.id, freelancerRatings.serviceId))
    .where(and(where, isNull(freelancerRatings.hiddenAt)))
    .orderBy(desc(freelancerRatings.createdAt), freelancerRatings.id)
    .limit(limit);
}
const RATINGS_SHOWN = 20;

/** What anyone may see of a live service. */
export type PublicService = Omit<FreelancerServiceCard, "freelancer"> & {
  description: string;
  galleryPaths: string[];
  faqs: { q: string; a: string }[];
  deliveryDays: number | null;
  revisions: number | null;
  freelancer: FreelancerSummary;
  /** Newest first, at most 20, without the ones Admin hid. */
  ratings: FreelancerRating[];
  similar: FreelancerServiceCard[];
};

export type FreelancerServiceDetail = PublicService & { channels: FreelancerChannel[] };

/** A live service, with the ways to reach its freelancer: `channels` is for signed-in sellers only. */
export async function loadLiveService(where: SQL): Promise<{ service: PublicService; channels: FreelancerChannel[] } | null> {
  const [row] = await db
    .select({ service: freelancerServices, freelancer: freelancerColumns })
    .from(freelancerServices)
    .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
    .where(and(visibleService, where));
  if (!row) return null;
  const { service, freelancer } = row;
  const [summary, ratings, similar] = await Promise.all([
    summaryOf(freelancer),
    shownRatings(eq(freelancerRatings.serviceId, service.id), RATINGS_SHOWN),
    serviceCards(and(eq(freelancerServices.category, service.category), ne(freelancerServices.id, service.id)), byTop, 3),
  ]);
  return {
    channels: channelsOf(freelancer),
    service: {
      id: service.id,
      shortId: service.shortId,
      title: service.title,
      category: service.category,
      description: service.description,
      coverPath: service.coverPath,
      galleryPaths: service.galleryPaths,
      faqs: service.faqs,
      priceFrom: service.priceFrom,
      currency: service.currency as FreelancerCurrency,
      deliveryDays: service.deliveryDays,
      revisions: service.revisions,
      ratingCount: service.ratingCount,
      ratingAverage: ratingAverage(service.ratingCount, service.ratingSum),
      freelancer: summary,
      ratings,
      similar,
    },
  };
}

export async function getFreelancerService(serviceId: string): Promise<FreelancerServiceDetail | null> {
  if (!isUuid(serviceId)) return null;
  const live = await loadLiveService(eq(freelancerServices.id, serviceId));
  return live && { ...live.service, channels: live.channels };
}

/** What anyone may see of a freelancer. */
export type PublicFreelancer = FreelancerSummary & {
  /** An admin checked their ID: optional, for the badge. */
  idVerified: boolean;
  bio: string;
  skills: string[];
  coverPath: string | null;
  services: FreelancerServiceCard[];
  /** Newest first, at most 20, without the ones Admin hid. `about` is the project or the service. */
  ratings: (FreelancerRating & { about: string | null })[];
  works: { id: string; title: string; link: string | null; description: string; coverPath: string; imagePaths: string[] }[];
};
export type FreelancerPublicProfile = PublicFreelancer & { channels: FreelancerChannel[] };

/** Null without a live service: Admin has approved nothing of this freelancer that anyone can see. */
export async function loadLiveFreelancer(where: SQL): Promise<{ freelancer: PublicFreelancer; channels: FreelancerChannel[] } | null> {
  const [row] = await freelancerDetails().where(and(where, visibleFreelancer));
  if (!row) return null;
  const services = await serviceCards(eq(freelancerServices.freelancerId, row.id), byTop, 50);
  if (services.length === 0) return null;
  const [summary, identity, ratings, works] = await Promise.all([
    summaryOf(row),
    getIdentityChecks(db, row.id, "personal"),
    shownRatings(eq(freelancerRatings.freelancerId, row.id), RATINGS_SHOWN),
    db
      .select({
        id: freelancerPortfolioItems.id,
        title: freelancerPortfolioItems.title,
        link: freelancerPortfolioItems.link,
        description: freelancerPortfolioItems.description,
        coverPath: freelancerPortfolioItems.coverPath,
        imagePaths: freelancerPortfolioItems.imagePaths,
      })
      .from(freelancerPortfolioItems)
      .where(and(eq(freelancerPortfolioItems.freelancerId, row.id), isNull(freelancerPortfolioItems.hiddenAt)))
      .orderBy(freelancerPortfolioItems.position, freelancerPortfolioItems.createdAt),
  ]);
  return { channels: channelsOf(row), freelancer: { ...summary, idVerified: identity.state === "verified", bio: row.bio, skills: row.skills, coverPath: row.coverPath, services, ratings, works } };
}

export async function getFreelancerProfile(freelancerId: string): Promise<FreelancerPublicProfile | null> {
  if (!isUuid(freelancerId)) return null;
  const live = await loadLiveFreelancer(eq(freelancers.userId, freelancerId));
  return live && { ...live.freelancer, channels: live.channels };
}

/* ── Views and contacts ────────────────────────────────────────────────── */

type Target = { freelancerId: string; serviceId: string | null };

/** One row per seller, thing and Cairo day; the freelancer's own visits don't count. */
async function recordEvent(sellerId: string, { freelancerId, serviceId }: Target, channel: FreelancerChannel | null): Promise<void> {
  if (sellerId === freelancerId) return;
  await db
    .insert(freelancerEvents)
    .values({ sellerId, freelancerId, serviceId, kind: channel ? "contact" : "view", channel, day: sql`(now() AT TIME ZONE 'Africa/Cairo')::date` })
    .onConflictDoNothing();
}

/** Call it with ids the page just loaded. A failure is logged and never breaks the page. */
export async function recordFreelancerView(sellerId: string, target: Target): Promise<void> {
  try {
    await recordEvent(sellerId, target, null);
  } catch (error) {
    logServerError("freelancers", "view not recorded", { sellerId, ...target }, error);
  }
}

export type ContactResult = { success: true; url: string } | { success: false; error: "not_found" };

/**
 * The address one contact button opens, for a freelancer and service sellers
 * can see now. WhatsApp still opens when recording the contact fails.
 */
export async function contactFreelancer(sellerId: string, input: Target & { channel: FreelancerChannel; message: string }): Promise<ContactResult> {
  const { freelancerId, serviceId, channel, message } = input;
  if (!isUuid(freelancerId) || (serviceId !== null && !isUuid(serviceId))) return { success: false, error: "not_found" };
  const [row] = await db
    .select({ whatsapp: freelancers.whatsapp, phone: freelancers.phone, telegram: freelancers.telegram, contactEmail: freelancers.contactEmail })
    .from(freelancers)
    .innerJoin(freelancerServices, eq(freelancerServices.freelancerId, freelancers.userId))
    .where(and(visibleService, eq(freelancers.userId, freelancerId), serviceId ? eq(freelancerServices.id, serviceId) : undefined))
    .limit(1);
  const value = row && contactValue(row, channel);
  if (!value) return { success: false, error: "not_found" };
  try {
    await recordEvent(sellerId, { freelancerId, serviceId }, channel);
  } catch (error) {
    logServerError("freelancers", "contact not recorded", { sellerId, freelancerId, serviceId, channel }, error);
  }
  return { success: true, url: contactUrl(channel, value, message.slice(0, CONTACT_MESSAGE_MAX)) };
}

/* ── Reports ───────────────────────────────────────────────────────────── */

export type ReportResult = { success: true; created: boolean } | { success: false; error: "invalid_input" | "not_found" };

/** One open report per seller and freelancer; `created: false` when one is already open. */
export async function reportFreelancer(sellerId: string, input: Target & { reason: string }): Promise<ReportResult> {
  const reason = freelancerReasonSchema.safeParse(input.reason);
  if (!reason.success) return { success: false, error: "invalid_input" };
  const { freelancerId, serviceId } = input;
  if (!isUuid(freelancerId) || (serviceId !== null && !isUuid(serviceId)) || sellerId === freelancerId) return { success: false, error: "not_found" };
  const [seen] = await db
    .select({ id: freelancers.userId })
    .from(freelancers)
    .innerJoin(freelancerServices, eq(freelancerServices.freelancerId, freelancers.userId))
    .where(and(visibleService, eq(freelancers.userId, freelancerId), serviceId ? eq(freelancerServices.id, serviceId) : undefined))
    .limit(1);
  if (!seen) return { success: false, error: "not_found" };
  const rows = await db.insert(freelancerReports).values({ sellerId, freelancerId, serviceId, reason: reason.data }).onConflictDoNothing().returning({ id: freelancerReports.id });
  return { success: true, created: rows.length > 0 };
}
