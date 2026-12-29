import { randomUUID } from "node:crypto";
import { db, eq, freelancerEvents, freelancerRatings, freelancerServices } from "@workspace/db";
import { beforeAll, describe, expect, it } from "vitest";
import { liveService, newFreelancer, newSeller } from "./freelancers.fixtures";
import type { FreelancerChannel } from "./freelancers.lib";
import { getFreelancerAnalytics, getFreelancerOverview } from "./stats.server";

// 22:30 on the 10th in London is already the 11th in Cairo.
const NOW = new Date("2026-03-10T22:30:00Z");

describe.skipIf(!process.env.TEST_DATABASE_URL)("a freelancer's numbers (database)", { timeout: 60_000 }, () => {
  let a: { id: string; storeId: string };
  let b: { id: string; storeId: string };
  beforeAll(async () => {
    [a, b] = [await newSeller({ name: "First Store" }), await newSeller({ name: "Second Store" })];
  }, 60_000);

  const event = (freelancerId: string, day: string, serviceId: string | null, seller: { id: string } | null, channel: FreelancerChannel | null = null) =>
    db.insert(freelancerEvents).values({ id: randomUUID(), freelancerId, serviceId, sellerId: seller?.id ?? null, kind: channel ? "contact" : "view", channel, day });

  it("counts Cairo days, every day listed, and the period before never overlaps", async () => {
    const me = await newFreelancer();
    const service = await liveService(me);
    // This period: the 5th to the 11th.
    await event(me, "2026-03-11", service, a);
    await event(me, "2026-03-05", service, a);
    await event(me, "2026-03-05", null, a);
    // The one before: 26 February to the 4th.
    await event(me, "2026-03-04", service, a);
    await event(me, "2026-02-26", null, b);
    // Outside both: the day before, and tomorrow.
    await event(me, "2026-02-25", service, a);
    await event(me, "2026-03-12", service, a);

    const { days, current, previous } = await getFreelancerAnalytics(me, 7, NOW);
    expect(days.map((day) => day.day)).toEqual(["2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08", "2026-03-09", "2026-03-10", "2026-03-11"]);
    expect(days[0]).toEqual({ day: "2026-03-05", profileViews: 1, serviceViews: 1, contacts: 0 });
    expect(days[1]).toEqual({ day: "2026-03-06", profileViews: 0, serviceViews: 0, contacts: 0 });
    expect(current).toMatchObject({ profileViews: 1, serviceViews: 2 });
    expect(previous).toMatchObject({ profileViews: 1, serviceViews: 1 });
    expect((await getFreelancerAnalytics(me, 90, NOW)).days).toHaveLength(90);
  });

  it("counts a seller once a day for each service, and every way they used", async () => {
    const me = await newFreelancer();
    const service = await liveService(me);
    for (const seller of [a, b]) await event(me, "2026-03-10", service, seller);
    for (const channel of ["whatsapp", "phone"] as const) await event(me, "2026-03-10", service, a, channel);
    // From the profile, so it isn't part of a service's rate.
    await event(me, "2026-03-10", null, b, "whatsapp");

    const { current, channels, services } = await getFreelancerAnalytics(me, 7, NOW);
    expect(current).toEqual({ profileViews: 0, serviceViews: 2, contacts: 2, contactRate: 0.5 });
    expect(channels).toEqual({ whatsapp: 2, phone: 1, telegram: 0, email: 0 });
    expect(services).toEqual([{ id: service, title: "Meta ads for your store", deleted: false, views: 2, contacts: 1, contactRate: 0.5 }]);
  });

  it("has no rate without views, and never one above 100%", async () => {
    const me = await newFreelancer();
    const service = await liveService(me);
    const before = await getFreelancerAnalytics(me, 7, NOW);
    expect(before.current).toEqual({ profileViews: 0, serviceViews: 0, contacts: 0, contactRate: null });
    expect(before.services[0]!.contactRate).toBeNull();
    // Opened before midnight, contacted after it.
    await event(me, "2026-03-04", service, a);
    await event(me, "2026-03-05", service, b);
    await event(me, "2026-03-05", service, a, "whatsapp");
    await event(me, "2026-03-05", service, b, "whatsapp");
    expect((await getFreelancerAnalytics(me, 7, NOW)).current.contactRate).toBe(1);
  });

  it("keeps the numbers of a purged seller", async () => {
    const me = await newFreelancer();
    const service = await liveService(me);
    await event(me, "2026-03-10", service, null);
    await event(me, "2026-03-10", service, null, "whatsapp");
    await event(me, "2026-03-10", service, null, "whatsapp");
    expect((await getFreelancerAnalytics(me, 7, NOW)).current).toMatchObject({ serviceViews: 1, contacts: 2 });
  });

  it("lists a deleted service only while it has numbers in the period", async () => {
    const me = await newFreelancer();
    const kept = await liveService(me, { title: "Kept service" });
    const gone = await liveService(me, { title: "Gone service", deletedAt: new Date().toISOString() });
    await event(me, "2026-03-04", gone, a);
    expect((await getFreelancerAnalytics(me, 7, NOW)).services.map((row) => row.id)).toEqual([kept]);
    expect((await getFreelancerAnalytics(me, 30, NOW)).services.map((row) => [row.id, row.deleted])).toEqual([[gone, true], [kept, false]]);
  });

  it("shows only their own numbers", async () => {
    const [me, other] = [await newFreelancer(), await newFreelancer()];
    const theirs = await liveService(other);
    await event(other, "2026-03-10", theirs, a);
    await event(other, "2026-03-10", theirs, a, "whatsapp");
    await db.insert(freelancerRatings).values({ freelancerId: other, serviceId: theirs, sellerId: a.id, storeId: a.storeId, stars: 1 });
    const mine = await getFreelancerAnalytics(me, 30, NOW);
    expect(mine.current).toEqual({ profileViews: 0, serviceViews: 0, contacts: 0, contactRate: null });
    expect(mine.services).toEqual([]);
    expect(await getFreelancerOverview(me, NOW)).toEqual({ totals: mine.current, rating: { count: 0, sum: 0 }, latest: [] });
  });

  it("the overview has the last 30 days, the rating of all time and the latest ratings", async () => {
    const me = await newFreelancer();
    const service = await liveService(me, { title: "Rated service", ratingCount: 2, ratingSum: 9 });
    const gone = await liveService(me, { title: "Gone service", deletedAt: new Date().toISOString(), ratingCount: 1, ratingSum: 1 });
    await event(me, "2026-02-10", service, a);
    await event(me, "2026-02-09", service, a);
    await db.insert(freelancerRatings).values([
      { freelancerId: me, serviceId: service, sellerId: a.id, storeId: a.storeId, stars: 5, comment: "Great", createdAt: "2026-03-01T10:00:00Z" },
      { freelancerId: me, serviceId: service, sellerId: b.id, storeId: b.storeId, stars: 4, createdAt: "2026-03-02T10:00:00Z" },
      { freelancerId: me, serviceId: gone, sellerId: a.id, storeId: a.storeId, stars: 1, comment: "Hidden", hiddenAt: new Date().toISOString() },
    ]);
    const overview = await getFreelancerOverview(me, NOW);
    expect(overview.totals.serviceViews).toBe(1);
    // The same rule as the profile sellers see: a deleted service still counts.
    expect(overview.rating).toEqual({ count: 3, sum: 10 });
    expect(overview.latest).toEqual([
      expect.objectContaining({ stars: 4, comment: null, name: "Second Store", about: "Rated service" }),
      expect.objectContaining({ stars: 5, comment: "Great", name: "First Store", about: "Rated service" }),
    ]);
    await db.delete(freelancerServices).where(eq(freelancerServices.id, gone));
  });
});
