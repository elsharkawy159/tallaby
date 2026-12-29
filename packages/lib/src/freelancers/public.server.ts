import type { SQL } from "drizzle-orm";
import { and, db, desc, eq, freelancers, freelancerServices, ne, sql } from "@workspace/db";
import { escapeLikePattern, normalizeArabicSearch } from "../souq/souq-search.lib";
import { souqNormalizedSql } from "../souq/souq-sql.server";
import { RATING_PRIOR_COUNT, RATING_PRIOR_STARS, ratingAverage, serviceShortId, type FreelancerCategory } from "./freelancers.lib";
import { hasStars, inCategory, loadLiveFreelancer, loadLiveService, visibleFreelancer, visibleService, type PublicFreelancer, type PublicService } from "./seller.server";

/**
 * What anyone can see on talent.tallaby.com, signed in or not (ROADMAP.md
 * F-189, 0227). Server-only. The same rule as on the seller pages: approved,
 * visible services of active people. Nothing here says how to reach someone,
 * not even which ways exist. Read fresh each time, so a deleted, paused or
 * suspended profile is gone at once.
 */

/** `slug` is the whole last part of the address; only the short id at its end counts. */
export async function getPublicService(slug: string): Promise<PublicService | null> {
  const shortId = serviceShortId(slug);
  return shortId ? ((await loadLiveService(eq(freelancerServices.shortId, shortId)))?.service ?? null) : null;
}

export async function getPublicFreelancer(username: string): Promise<PublicFreelancer | null> {
  if (!/^[a-z0-9-]{3,30}$/.test(username)) return null;
  return (await loadLiveFreelancer(eq(freelancers.username, username)))?.freelancer ?? null;
}

export const PUBLIC_FREELANCERS_PAGE_SIZE = 24;
const MAX_PAGE = 20;

export type PublicFreelancerCard = {
  id: string;
  username: string;
  name: string;
  photoPath: string | null;
  jobTitle: string;
  country: string | null;
  city: string;
  skills: string[];
  isAvailable: boolean;
  services: number;
  ratingCount: number;
  ratingAverage: number | null;
};

/** People with at least one live service. Pages 1 to `page` together, so "load more" is one plain link. */
export async function listPublicFreelancers(filters: {
  q: string;
  category: FreelancerCategory | null;
  sort: "top" | "new";
  page: number;
  /** A language they work in, a two-letter country, and only people who take new work. */
  language?: string | null;
  country?: string | null;
  available?: boolean;
  minStars?: number | null;
}): Promise<{ cards: PublicFreelancerCard[]; hasMore: boolean }> {
  const page = Math.min(Math.max(Math.trunc(filters.page) || 1, 1), MAX_PAGE);
  const size = page * PUBLIC_FREELANCERS_PAGE_SIZE;
  const words = normalizeArabicSearch(filters.q).split(" ").filter(Boolean).slice(0, 6);
  const text = souqNormalizedSql(sql`(${freelancers.displayName} || ' ' || ${freelancers.jobTitle} || ' ' || ${freelancers.city} || ' ' || array_to_string(${freelancers.skills}, ' '))`);
  const cards = await freelancerCards({
    where: and(
      ...words.map((word) => sql`${text} LIKE ${`%${escapeLikePattern(word)}%`}`),
      filters.language ? sql`${filters.language} = ANY(${freelancers.languages})` : undefined,
      filters.country ? eq(freelancers.country, filters.country) : undefined,
      filters.available ? eq(freelancers.isAvailable, true) : undefined,
    ),
    category: filters.category,
    minStars: filters.minStars,
    sort: filters.sort,
    limit: size + 1,
  });
  return { cards: cards.slice(0, size), hasMore: cards.length > size && page < MAX_PAGE };
}

/** People with at least one live service, as cards. `where` reads `freelancers`; `sort` can be an order of the caller's own. */
export async function freelancerCards({ where, category = null, minStars, sort, limit }: { where: SQL | undefined; category?: FreelancerCategory | null; minStars?: number | null; sort: "top" | "new" | SQL; limit: number }): Promise<PublicFreelancerCard[]> {
  // Ratings count over every service, deleted ones too: starting again doesn't clean the record.
  const total = db
    .select({
      freelancerId: freelancerServices.freelancerId,
      count: sql<number>`sum(${freelancerServices.ratingCount})::int`.as("rating_count"),
      sum: sql<number>`sum(${freelancerServices.ratingSum})::int`.as("rating_sum"),
    })
    .from(freelancerServices)
    .groupBy(freelancerServices.freelancerId)
    .as("total");
  const live = db
    .select({ freelancerId: freelancerServices.freelancerId, services: sql<number>`count(*)::int`.as("services"), newest: sql<string>`max(${freelancerServices.approvedAt})`.as("newest") })
    .from(freelancerServices)
    .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
    .where(and(visibleService, category ? inCategory(category) : undefined))
    .groupBy(freelancerServices.freelancerId)
    .as("live");
  const score = sql`(${RATING_PRIOR_COUNT * RATING_PRIOR_STARS}::numeric + ${total.sum}) / (${RATING_PRIOR_COUNT}::int + ${total.count})`;
  const rows = await db
    .select({
      id: freelancers.userId,
      username: freelancers.username,
      name: freelancers.displayName,
      photoPath: freelancers.photoPath,
      jobTitle: freelancers.jobTitle,
      country: freelancers.country,
      city: freelancers.city,
      skills: freelancers.skills,
      isAvailable: freelancers.isAvailable,
      services: live.services,
      ratingCount: total.count,
      ratingSum: total.sum,
    })
    .from(freelancers)
    .innerJoin(live, eq(live.freelancerId, freelancers.userId))
    .innerJoin(total, eq(total.freelancerId, freelancers.userId))
    .where(and(where, minStars ? hasStars(total.count, total.sum, minStars) : undefined))
    .orderBy(...(sort === "new" ? [desc(freelancers.createdAt)] : sort === "top" ? [desc(score), desc(total.count), desc(live.newest)] : [sort]), freelancers.userId)
    .limit(limit);
  return rows.map(({ ratingSum, ...row }) => ({ ...row, ratingAverage: ratingAverage(row.ratingCount, ratingSum) }));
}

/** The countries of people with a live service, for the filter. */
export async function listFreelancerCountries(): Promise<string[]> {
  const rows = await db
    .selectDistinct({ country: freelancers.country })
    .from(freelancers)
    .innerJoin(freelancerServices, eq(freelancerServices.freelancerId, freelancers.userId))
    .where(visibleService);
  return rows.flatMap(({ country }) => country ?? []).sort();
}

/** A sitemap file holds up to 50,000 addresses; ours has two languages of each. */
const SITEMAP_MAX = 10_000;

/** What search engines may visit: live services, and people who also have a photo and a bio. */
export async function listPublicPages(): Promise<{ services: { title: string; shortId: string; updatedAt: string }[]; freelancers: { username: string; updatedAt: string }[] }> {
  const [services, people] = await Promise.all([
    db
      .select({ title: freelancerServices.title, shortId: freelancerServices.shortId, updatedAt: freelancerServices.updatedAt })
      .from(freelancerServices)
      .innerJoin(freelancers, eq(freelancers.userId, freelancerServices.freelancerId))
      .where(visibleService)
      .orderBy(desc(freelancerServices.approvedAt))
      .limit(SITEMAP_MAX),
    db
      .select({ username: freelancers.username, updatedAt: freelancers.updatedAt })
      .from(freelancers)
      .where(
        and(
          visibleFreelancer,
          sql`${freelancers.photoPath} IS NOT NULL`,
          ne(freelancers.bio, ""),
          sql`EXISTS (SELECT 1 FROM freelancer_services s WHERE s.freelancer_id = ${freelancers.userId} AND s.status = 'approved' AND s.is_visible AND s.deleted_at IS NULL)`,
        ),
      )
      .orderBy(desc(freelancers.createdAt))
      .limit(SITEMAP_MAX),
  ]);
  return { services, freelancers: people };
}
