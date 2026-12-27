import { and, between, db, desc, eq, freelancerEvents, freelancerRatings, freelancerServices, isNull, sql, stores } from "@workspace/db";
import { cairoToday } from "../products/preorder.lib";
import { FREELANCER_CHANNELS, type FreelancerChannel, type FreelancerPeriod } from "./freelancers.lib";
import { freelancerRatingTotal, type FreelancerRating } from "./seller.server";

/**
 * A freelancer's own numbers (ROADMAP.md F-182, 0223). Server-only. `userId`
 * always comes from the SESSION, and every query filters by it. Days are Cairo
 * days, as `freelancer_events.day` is.
 */

export type FreelancerDay = { day: string; profileViews: number; serviceViews: number; contacts: number };
export type FreelancerTotals = Omit<FreelancerDay, "day"> & {
  /** Service contacts out of service views, 0 to 1. Null without views. */
  contactRate: number | null;
};
export type FreelancerServiceStats = { id: string; title: string; deleted: boolean; views: number; contacts: number; contactRate: number | null };

const addDays = (day: string, count: number) => new Date(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000).toISOString().slice(0, 10);
/** Never above 1: a page opened before midnight can bring a contact after it. */
const rate = (contacts: number, views: number) => (views > 0 ? Math.min(1, contacts / views) : null);

type DayRow = { day: string; serviceId: string | null; views: number; contacts: number };

/** Views and contacts for each day and service. A seller who used two ways on one service in one day is one contact. */
const dayRows = (userId: string, from: string, to: string): Promise<DayRow[]> =>
  db
    .select({
      day: freelancerEvents.day,
      serviceId: freelancerEvents.serviceId,
      views: sql<number>`(count(*) FILTER (WHERE ${freelancerEvents.kind} = 'view'))::int`,
      contacts: sql<number>`(count(DISTINCT coalesce(${freelancerEvents.sellerId}, ${freelancerEvents.id})) FILTER (WHERE ${freelancerEvents.kind} = 'contact'))::int`,
    })
    .from(freelancerEvents)
    .where(and(eq(freelancerEvents.freelancerId, userId), between(freelancerEvents.day, from, to)))
    .groupBy(freelancerEvents.day, freelancerEvents.serviceId);

function totalsOf(rows: DayRow[]): FreelancerTotals {
  const sum = (key: "views" | "contacts", of: DayRow[]) => of.reduce((total, row) => total + row[key], 0);
  const onServices = rows.filter((row) => row.serviceId !== null);
  const serviceViews = sum("views", onServices);
  return {
    profileViews: sum("views", rows) - serviceViews,
    serviceViews,
    contacts: sum("contacts", rows),
    contactRate: rate(sum("contacts", onServices), serviceViews),
  };
}

export type FreelancerAnalytics = {
  current: FreelancerTotals;
  /** The same number of days, right before. */
  previous: FreelancerTotals;
  /** Oldest first, every day of the period. */
  days: FreelancerDay[];
  /** Sellers who used each way, once a day each. One who used two ways is in both. */
  channels: Record<FreelancerChannel, number>;
  /** Most viewed first. A deleted service is listed only while it has numbers in the period. */
  services: FreelancerServiceStats[];
};

export async function getFreelancerAnalytics(userId: string, period: FreelancerPeriod, now: Date = new Date()): Promise<FreelancerAnalytics> {
  const today = cairoToday(now);
  const from = addDays(today, 1 - period);
  const [rows, used, services] = await Promise.all([
    dayRows(userId, addDays(from, -period), today),
    db
      .select({ channel: freelancerEvents.channel, count: sql<number>`count(*)::int` })
      .from(freelancerEvents)
      .where(and(eq(freelancerEvents.freelancerId, userId), eq(freelancerEvents.kind, "contact"), between(freelancerEvents.day, from, today)))
      .groupBy(freelancerEvents.channel),
    db
      .select({ id: freelancerServices.id, title: freelancerServices.title, deletedAt: freelancerServices.deletedAt })
      .from(freelancerServices)
      .where(eq(freelancerServices.freelancerId, userId))
      .orderBy(freelancerServices.createdAt, freelancerServices.id),
  ]);
  const inPeriod = rows.filter((row) => row.day >= from);

  return {
    current: totalsOf(inPeriod),
    previous: totalsOf(rows.filter((row) => row.day < from)),
    days: Array.from({ length: period }, (_, index) => {
      const day = addDays(from, index);
      const { profileViews, serviceViews, contacts } = totalsOf(inPeriod.filter((row) => row.day === day));
      return { day, profileViews, serviceViews, contacts };
    }),
    channels: Object.fromEntries(FREELANCER_CHANNELS.map((channel) => [channel, used.find((row) => row.channel === channel)?.count ?? 0])) as Record<FreelancerChannel, number>,
    services: services
      .map(({ id, title, deletedAt }) => {
        const { serviceViews: views, contacts, contactRate } = totalsOf(inPeriod.filter((row) => row.serviceId === id));
        return { id, title, deleted: deletedAt !== null, views, contacts, contactRate };
      })
      .filter((service) => !service.deleted || service.views + service.contacts > 0)
      .sort((x, y) => y.views - x.views || y.contacts - x.contacts),
  };
}

export type FreelancerOverview = {
  /** The last 30 days. */
  totals: FreelancerTotals;
  /** All time, the same figure sellers see on the profile. */
  rating: { count: number; sum: number };
  /** The newest ratings, without the ones Admin hid. */
  latest: (FreelancerRating & { serviceTitle: string })[];
};

export async function getFreelancerOverview(userId: string, now: Date = new Date()): Promise<FreelancerOverview> {
  const today = cairoToday(now);
  const [rows, rating, latest] = await Promise.all([
    dayRows(userId, addDays(today, -29), today),
    freelancerRatingTotal(userId),
    db
      .select({
        id: freelancerRatings.id,
        stars: freelancerRatings.stars,
        comment: freelancerRatings.comment,
        storeName: stores.name,
        createdAt: freelancerRatings.createdAt,
        serviceTitle: freelancerServices.title,
      })
      .from(freelancerRatings)
      .innerJoin(freelancerServices, eq(freelancerServices.id, freelancerRatings.serviceId))
      .leftJoin(stores, eq(stores.id, freelancerRatings.storeId))
      .where(and(eq(freelancerServices.freelancerId, userId), isNull(freelancerRatings.hiddenAt)))
      .orderBy(desc(freelancerRatings.createdAt), freelancerRatings.id)
      .limit(5),
  ]);
  return { totals: totalsOf(rows), rating, latest };
}
