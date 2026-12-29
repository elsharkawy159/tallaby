import { randomUUID } from "node:crypto";
import { db, eq, freelancerEvents, freelancerRatings, freelancerReports, freelancers, sellerAccountDeletions, sellers, users } from "@workspace/db";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { liveService, newFreelancer, newSeller, serviceRow } from "./freelancers.fixtures";
import {
  contactFreelancer,
  countFreelancerServices,
  getFreelancerProfile,
  getFreelancerService,
  listFreelancerServices,
  recordFreelancerView,
  reportFreelancer,
} from "./seller.server";

// A word only this run's services hold, so other rows in the database don't matter.
const TAG = `zq${randomUUID().slice(0, 8)}`;
const list = async (change: Partial<Parameters<typeof listFreelancerServices>[0]> = {}) =>
  (await listFreelancerServices({ q: TAG, category: null, sort: "top", page: 1, ...change })).cards;
const ids = (cards: { id: string }[]) => cards.map((card) => card.id);
const eventsOf = (freelancerId: string) => db.select().from(freelancerEvents).where(eq(freelancerEvents.freelancerId, freelancerId));

describe.skipIf(!process.env.TEST_DATABASE_URL)("freelancers for sellers (database)", { timeout: 60_000 }, () => {
  let seller: { id: string; storeId: string };
  beforeAll(async () => {
    seller = await newSeller();
  }, 60_000);

  describe("what sellers can see", () => {
    const freelancer: Record<"ok" | "paused" | "suspended" | "closing" | "deleted", string> = { ok: "", paused: "", suspended: "", closing: "", deleted: "" };
    const hidden: Record<string, string> = {};
    let live = "";

    beforeAll(async () => {
      for (const key of Object.keys(freelancer) as (keyof typeof freelancer)[]) freelancer[key] = await newFreelancer({ name: `Person ${key}` });
      const title = `Service ${TAG}`;
      live = await liveService(freelancer.ok, { title, pendingChanges: { title: "Secret new title", category: "design", description: "x".repeat(40), coverPath: null, galleryPaths: [] } });
      hidden.pending = await liveService(freelancer.ok, { title, status: "pending", approvedAt: null });
      hidden.rejected = await liveService(freelancer.ok, { title, status: "rejected" });
      hidden.invisible = await liveService(freelancer.ok, { title, isVisible: false });
      hidden.deleted = await liveService(freelancer.ok, { title, deletedAt: new Date().toISOString() });
      for (const key of ["paused", "suspended", "closing", "deleted"] as const) hidden[`of ${key}`] = await liveService(freelancer[key], { title });
      await db.update(freelancers).set({ status: "paused", pausedBy: "freelancer" }).where(eq(freelancers.userId, freelancer.paused));
      await db.update(freelancers).set({ deletedAt: new Date().toISOString() }).where(eq(freelancers.userId, freelancer.deleted));
      await db.update(users).set({ isSuspended: true }).where(eq(users.id, freelancer.suspended));
      await db.insert(sellerAccountDeletions).values({ sellerId: freelancer.closing, email: "fl@example.test", purgeAfter: new Date(Date.now() + 86_400_000).toISOString() });
    }, 60_000);

    afterAll(async () => {
      await db.delete(sellerAccountDeletions).where(eq(sellerAccountDeletions.sellerId, freelancer.closing));
    });

    it("lists only the approved, visible service of an active freelancer", async () => {
      expect(ids(await list())).toEqual([live]);
      expect(await countFreelancerServices(TAG)).toEqual({ media_buying: 1 });
    });

    it("refuses the page and the contact of every other one", async () => {
      expect(await getFreelancerService(live)).not.toBeNull();
      for (const [name, id] of Object.entries(hidden)) {
        const { freelancerId } = await serviceRow(id);
        expect(await getFreelancerService(id), name).toBeNull();
        expect(await contactFreelancer(seller.id, { freelancerId, serviceId: id, channel: "whatsapp", message: "" }), name).toEqual({ success: false, error: "not_found" });
      }
      for (const key of ["paused", "suspended", "closing", "deleted"] as const) {
        expect(await getFreelancerProfile(freelancer[key]), key).toBeNull();
        expect(await contactFreelancer(seller.id, { freelancerId: freelancer[key], serviceId: null, channel: "whatsapp", message: "" }), key).toEqual({ success: false, error: "not_found" });
      }
    });

    it("never shows an edit that waits for review", async () => {
      expect(JSON.stringify([await list(), await getFreelancerService(live), await getFreelancerProfile(freelancer.ok)])).not.toContain("Secret new title");
    });

    it("says which ways exist, never the details", async () => {
      await db.update(freelancers).set({ phone: "+201111111111", telegram: "secret_name", contactEmail: "secret@example.test" }).where(eq(freelancers.userId, freelancer.ok));
      const detail = await getFreelancerService(live);
      const profile = await getFreelancerProfile(freelancer.ok);
      expect(detail!.channels).toEqual(["whatsapp", "phone", "telegram", "email"]);
      expect(profile!.channels).toEqual(["whatsapp", "phone", "telegram", "email"]);
      const sent = JSON.stringify([await list(), detail, profile]);
      for (const secret of ["1012345678", "1111111111", "secret_name", "secret@example.test"]) expect(sent).not.toContain(secret);
    });

    it("a freelancer without a live service has no page", async () => {
      expect(await getFreelancerProfile(await newFreelancer())).toBeNull();
    });
  });

  describe("order and search", () => {
    const tag = `${TAG}o`;
    const made: Record<string, string> = {};
    beforeAll(async () => {
      const me = await newFreelancer({ name: "أحمد الإعلانات" });
      const service = (title: string, count: number, sum: number, day: number, category = "design") =>
        liveService(me, { title: `${title} ${tag}`, ratingCount: count, ratingSum: sum, approvedAt: new Date(Date.UTC(2026, 0, day)).toISOString(), category });
      made.bad = await service("Bad", 5, 10, 9);
      made.none = await service("New", 0, 0, 8);
      made.one = await service("One", 1, 5, 7);
      made.many = await service("Many 100%", 600, 2940, 1, "video");
    }, 60_000);

    it("puts 4.9 from 600 first, one 5.0 next, new ones after, bad ones last", async () => {
      expect(ids(await list({ q: tag }))).toEqual([made.many, made.one, made.none, made.bad]);
      expect(ids(await list({ q: tag, sort: "new" }))).toEqual([made.bad, made.none, made.one, made.many]);
    });

    it("shows the real average and count, never the score", async () => {
      const [first] = await list({ q: tag });
      expect(first).toMatchObject({ ratingCount: 600, ratingAverage: 4.9 });
      expect(first).not.toHaveProperty("ratingScore");
    });

    it("filters by category and counts all of them", async () => {
      expect(ids(await list({ q: tag, category: "video" }))).toEqual([made.many]);
      expect(await countFreelancerServices(tag)).toEqual({ design: 3, video: 1 });
    });

    it("reads % and _ as characters, and finds a name typed with another alef", async () => {
      expect(ids(await list({ q: `100% ${tag}` }))).toEqual([made.many]);
      expect(ids(await list({ q: `_% ${tag}` }))).toEqual([]);
      const percent = await list({ q: "%" });
      expect(percent.length).toBeGreaterThan(0);
      expect(percent.every((card) => card.title.includes("%"))).toBe(true);
      expect(ids(await list({ q: `احمد ${tag}` }))).toHaveLength(4);
    });
  });

  describe("views and contacts", () => {
    it("counts one view a day, and never the freelancer's own", async () => {
      const me = await newFreelancer();
      const service = await liveService(me);
      await recordFreelancerView(seller.id, { freelancerId: me, serviceId: service });
      await recordFreelancerView(seller.id, { freelancerId: me, serviceId: service });
      await recordFreelancerView(seller.id, { freelancerId: me, serviceId: null });
      await recordFreelancerView(me, { freelancerId: me, serviceId: service });
      expect((await eventsOf(me)).map((event) => [event.sellerId, event.serviceId, event.kind])).toEqual(
        expect.arrayContaining([[seller.id, service, "view"], [seller.id, null, "view"]]),
      );
      expect(await eventsOf(me)).toHaveLength(2);
    });

    it("opens WhatsApp with the message and records it", async () => {
      const me = await newFreelancer();
      const service = await liveService(me);
      expect(await contactFreelancer(seller.id, { freelancerId: me, serviceId: service, channel: "whatsapp", message: "Hi" })).toEqual({ success: true, url: "https://wa.me/201012345678?text=Hi" });
      expect(await eventsOf(me)).toMatchObject([{ sellerId: seller.id, serviceId: service, kind: "contact", channel: "whatsapp" }]);
      expect(await contactFreelancer(seller.id, { freelancerId: me, serviceId: service, channel: "telegram", message: "" })).toEqual({ success: false, error: "not_found" });
    });

    it("still opens WhatsApp when the contact can't be recorded", async () => {
      const me = await newFreelancer();
      const service = await liveService(me);
      const unknownSeller = randomUUID();
      expect(await contactFreelancer(unknownSeller, { freelancerId: me, serviceId: service, channel: "whatsapp", message: "" })).toEqual({ success: true, url: "https://wa.me/201012345678" });
      expect(await eventsOf(me)).toEqual([]);
    });

    it("refuses a service of another freelancer", async () => {
      const service = await liveService(await newFreelancer());
      expect(await contactFreelancer(seller.id, { freelancerId: await newFreelancer(), serviceId: service, channel: "whatsapp", message: "" })).toEqual({ success: false, error: "not_found" });
    });
  });

  describe("ratings", () => {
    it("keeps the score and the numbers when seller accounts are purged", async () => {
      const me = await newFreelancer();
      const service = await liveService(me, { ratingCount: 2, ratingSum: 8 });
      const gone = [await newSeller(), await newSeller()];
      for (const buyer of gone) {
        await contactFreelancer(buyer.id, { freelancerId: me, serviceId: service, channel: "whatsapp", message: "" });
        await db.insert(freelancerRatings).values({ freelancerId: me, serviceId: service, sellerId: buyer.id, storeId: buyer.storeId, stars: 4 });
      }
      for (const buyer of gone) await db.delete(sellers).where(eq(sellers.id, buyer.id));
      expect(await serviceRow(service)).toMatchObject({ ratingCount: 2, ratingSum: 8 });
      expect((await eventsOf(me)).map((event) => event.sellerId)).toEqual([null, null]);
      expect((await getFreelancerService(service))!.ratings).toHaveLength(2);
    });

    it("the freelancer's own average keeps counting a deleted service", async () => {
      const me = await newFreelancer();
      await liveService(me, { ratingCount: 1, ratingSum: 5 });
      await liveService(me, { ratingCount: 3, ratingSum: 3, deletedAt: new Date().toISOString() });
      expect(await getFreelancerProfile(me)).toMatchObject({ ratingCount: 4, ratingAverage: 2 });
    });
  });

  it("holds one open report per seller and freelancer", async () => {
    const me = await newFreelancer();
    const service = await liveService(me);
    const report = () => reportFreelancer(seller.id, { freelancerId: me, serviceId: service, reason: "Asked for money outside" });
    expect(await report()).toEqual({ success: true, created: true });
    expect(await report()).toEqual({ success: true, created: false });
    expect(await reportFreelancer(seller.id, { freelancerId: me, serviceId: service, reason: " " })).toEqual({ success: false, error: "invalid_input" });
    expect(await db.select().from(freelancerReports).where(eq(freelancerReports.freelancerId, me))).toHaveLength(1);
  });
});
