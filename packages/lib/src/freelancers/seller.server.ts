import type { SQL, SQLWrapper } from "drizzle-orm";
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
  isNotNull,
  isNull,
  lte,
  ne,
  sql,
  stores,
} from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { escapeLikePattern, normalizeArabicSearch } from "../souq/souq-search.lib";
import { souqNormalizedSql } from "../souq/souq-sql.server";
import {
  CONTACT_MESSAGE_MAX,
  contactUrl,
  FREELANCER_CHANNELS,
  freelancerRatingSchema,
  freelancerReasonSchema,
  isUuid,
  RATING_PRIOR_COUNT,
  RATING_PRIOR_STARS,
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

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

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
  /** Across all their services, deleted ones included: adding a bad one again doesn't clean the record. */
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
};
const freelancerDetails = () => db.select(freelancerColumns).from(freelancers).$dynamic();
type FreelancerDetails = Awaited<ReturnType<typeof freelancerDetails>>[number];

const contactValue = (row: Pick<FreelancerDetails, "whatsapp" | "phone" | "telegram" | "contactEmail">, channel: FreelancerChannel) =>
  channel === "email" ? row.contactEmail : row[channel];
const channelsOf = (row: FreelancerDetails) => FREELANCER_CHANNELS.filter((channel) => contactValue(row, channel));

/** Across all their services, deleted ones included. */
export async function freelancerRatingTotal(freelancerId: string): Promise<{ count: number; sum: number }> {
  const [total] = await db
    .select({ count: sql<number>`coalesce(sum(${freelancerServices.ratingCount}), 0)::int`, sum: sql<number>`coalesce(sum(${freelancerServices.ratingSum}), 0)::int` })
    .from(freelancerServices)
    .where(eq(freelancerServices.freelancerId, freelancerId));
  return total!;
}

async function summaryOf({ id, username, name, photoPath, jobTitle, country, city, languages, isAvailable, memberSince }: FreelancerDetails): Promise<FreelancerSummary> {
  const { count, sum } = await freelancerRatingTotal(id);
  return { id, username, name, photoPath, jobTitle, country, city, languages, isAvailable, memberSince, ratingCount: count, ratingAverage: ratingAverage(count, sum) };
}

export type RateState = "can_rate" | "contact_first" | "publish_first" | "own_service";
export type FreelancerRating = { id: string; stars: number; comment: string | null; storeName: string | null; createdAt: string };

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

export type FreelancerServiceDetail = PublicService & {
  channels: FreelancerChannel[];
  myRating: { stars: number; comment: string | null; storeId: string | null; hidden: boolean } | null;
  rateState: RateState;
  /** The seller's published stores, to rate as. */
  myStores: { id: string; name: string }[];
};

const publishedStores = (q: Tx | typeof db, sellerId: string) =>
  q
    .select({ id: stores.id, name: stores.name })
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), isNotNull(stores.firstPublishedAt), isNull(stores.deletedAt)))
    .orderBy(stores.createdAt);

async function contactedOnWhatsapp(q: Tx | typeof db, sellerId: string, serviceId: string): Promise<boolean> {
  const [event] = await q
    .select({ id: freelancerEvents.id })
    .from(freelancerEvents)
    .where(and(eq(freelancerEvents.sellerId, sellerId), eq(freelancerEvents.serviceId, serviceId), eq(freelancerEvents.channel, "whatsapp")))
    .limit(1);
  return Boolean(event);
}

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
    db
      .select({ id: freelancerRatings.id, stars: freelancerRatings.stars, comment: freelancerRatings.comment, storeName: stores.name, createdAt: freelancerRatings.createdAt })
      .from(freelancerRatings)
      .leftJoin(stores, eq(stores.id, freelancerRatings.storeId))
      .where(and(eq(freelancerRatings.serviceId, service.id), isNull(freelancerRatings.hiddenAt)))
      .orderBy(desc(freelancerRatings.createdAt), freelancerRatings.id)
      .limit(20),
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

export async function getFreelancerService(sellerId: string, serviceId: string): Promise<FreelancerServiceDetail | null> {
  if (!isUuid(serviceId)) return null;
  const [live, mine, contacted, myStores] = await Promise.all([
    loadLiveService(eq(freelancerServices.id, serviceId)),
    db
      .select({ stars: freelancerRatings.stars, comment: freelancerRatings.comment, storeId: freelancerRatings.storeId, hidden: sql<boolean>`${freelancerRatings.hiddenAt} IS NOT NULL` })
      .from(freelancerRatings)
      .where(and(eq(freelancerRatings.serviceId, serviceId), eq(freelancerRatings.sellerId, sellerId))),
    contactedOnWhatsapp(db, sellerId, serviceId),
    publishedStores(db, sellerId),
  ]);
  if (!live) return null;
  return {
    ...live.service,
    channels: live.channels,
    myRating: mine[0] ?? null,
    rateState: live.service.freelancer.id === sellerId ? "own_service" : !contacted ? "contact_first" : myStores.length === 0 ? "publish_first" : "can_rate",
    myStores,
  };
}

/** What anyone may see of a freelancer. */
export type PublicFreelancer = FreelancerSummary & {
  bio: string;
  skills: string[];
  coverPath: string | null;
  services: FreelancerServiceCard[];
  works: { id: string; title: string; link: string | null; description: string; coverPath: string; imagePaths: string[] }[];
};
export type FreelancerPublicProfile = PublicFreelancer & { channels: FreelancerChannel[] };

/** Null without a live service: Admin has approved nothing of this freelancer that anyone can see. */
export async function loadLiveFreelancer(where: SQL): Promise<{ freelancer: PublicFreelancer; channels: FreelancerChannel[] } | null> {
  const [row] = await freelancerDetails().where(and(where, visibleFreelancer));
  if (!row) return null;
  const services = await serviceCards(eq(freelancerServices.freelancerId, row.id), byTop, 50);
  if (services.length === 0) return null;
  const [summary, works] = await Promise.all([
    summaryOf(row),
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
  return { channels: channelsOf(row), freelancer: { ...summary, bio: row.bio, skills: row.skills, coverPath: row.coverPath, services, works } };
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

/* ── Ratings ───────────────────────────────────────────────────────────── */

export type RatingError = "invalid_input" | "not_found" | "own_service" | "contact_first" | "publish_first" | "rating_hidden";
export type RatingResult = { success: true } | { success: false; error: RatingError };

const refuse = (error: RatingError) => ({ success: false, error }) as const;

/** Counts the ratings that show again. Call it in the transaction that changed one, with the service row locked. */
export async function recomputeServiceRating(tx: Tx, serviceId: string): Promise<void> {
  await tx.execute(sql`
    UPDATE freelancer_services s
    SET rating_count = r.count, rating_sum = r.sum,
      rating_score = (${RATING_PRIOR_COUNT * RATING_PRIOR_STARS}::numeric + r.sum) / (${RATING_PRIOR_COUNT}::int + r.count)
    FROM (
      SELECT count(*)::int AS count, coalesce(sum(stars), 0)::int AS sum
      FROM freelancer_ratings WHERE service_id = ${serviceId} AND hidden_at IS NULL
    ) r
    WHERE s.id = ${serviceId}`);
}

const ratingBy = (sellerId: string, serviceId: string) => and(eq(freelancerRatings.serviceId, serviceId), eq(freelancerRatings.sellerId, sellerId));

/** Adds or changes the seller's rating of a service they contacted on WhatsApp, as one of their published stores. */
export async function saveFreelancerRating(sellerId: string, input: unknown): Promise<RatingResult> {
  const parsed = freelancerRatingSchema.safeParse(input);
  if (!parsed.success) return refuse("invalid_input");
  const { serviceId, storeId, stars, comment } = parsed.data;
  return db.transaction(async (tx) => {
    const [service] = await tx
      .select({ freelancerId: freelancerServices.freelancerId })
      .from(freelancerServices)
      .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
      .where(and(visibleService, eq(freelancerServices.id, serviceId)))
      .for("update", { of: freelancerServices });
    if (!service) return refuse("not_found");
    if (service.freelancerId === sellerId) return refuse("own_service");
    if (!(await contactedOnWhatsapp(tx, sellerId, serviceId))) return refuse("contact_first");
    const mine = await publishedStores(tx, sellerId);
    if (mine.length === 0) return refuse("publish_first");
    if (!mine.some((store) => store.id === storeId)) return refuse("invalid_input");
    const [before] = await tx.select({ hiddenAt: freelancerRatings.hiddenAt }).from(freelancerRatings).where(ratingBy(sellerId, serviceId));
    if (before?.hiddenAt) return refuse("rating_hidden");
    await tx
      .insert(freelancerRatings)
      .values({ serviceId, sellerId, storeId, stars, comment })
      .onConflictDoUpdate({
        target: [freelancerRatings.serviceId, freelancerRatings.sellerId],
        set: { storeId, stars, comment, updatedAt: new Date().toISOString() },
      });
    await recomputeServiceRating(tx, serviceId);
    return { success: true };
  });
}

/** Removes the seller's own rating. One Admin hid stays, or a new one could replace it. */
export async function deleteFreelancerRating(sellerId: string, serviceId: string): Promise<RatingResult> {
  if (!isUuid(serviceId)) return refuse("not_found");
  return db.transaction(async (tx) => {
    await tx.select({ id: freelancerServices.id }).from(freelancerServices).where(eq(freelancerServices.id, serviceId)).for("update");
    const [mine] = await tx.select({ hiddenAt: freelancerRatings.hiddenAt }).from(freelancerRatings).where(ratingBy(sellerId, serviceId));
    if (!mine) return refuse("not_found");
    if (mine.hiddenAt) return refuse("rating_hidden");
    await tx.delete(freelancerRatings).where(ratingBy(sellerId, serviceId));
    await recomputeServiceRating(tx, serviceId);
    return { success: true };
  });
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
