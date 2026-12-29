import { randomUUID } from "node:crypto";
import { db, eq, freelancers, freelancerServices, sellers, sql, stores, talentClients, talentSaved } from "@workspace/db";
import { describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({ storage: { from: () => ({ remove: async () => ({ data: [], error: null }), list: async () => ({ data: [], error: null }) }) } }),
}));

import { liveService, newFreelancer, newPerson } from "./freelancers.fixtures";
import { TALENT_SAVED_MAX } from "./freelancers.lib";
import { deleteTalentClient, getTalentClient, listTalentSaved, listTalentSavedIds, saveTalentClient, setTalentSaved } from "./hiring.server";
import { getOwnFreelancer, setOwnFreelancerPaused } from "./own.server";
import { listFreelancerCountries, listPublicFreelancers } from "./public.server";
import { listFreelancerServices } from "./seller.server";

const save = (userId: string, kind: "freelancer" | "service", id: string, saved = true) => setTalentSaved(userId, { kind, id, saved });

describe.skipIf(!process.env.TEST_DATABASE_URL)("the hiring side of Tallaby Talent (database)", { timeout: 60_000 }, () => {
  describe("clients", () => {
    it("are a name, with no seller or store", async () => {
      const me = await newPerson();
      expect(await getTalentClient(me)).toBeNull();
      expect(await saveTalentClient(me, { displayName: "  Omar Ali " })).toEqual({ success: true });
      expect(await getTalentClient(me)).toEqual({ displayName: "Omar Ali" });
      expect(await saveTalentClient(me, { displayName: "Omar Shop" })).toEqual({ success: true });
      expect(await getTalentClient(me)).toEqual({ displayName: "Omar Shop" });
      expect(await db.select().from(sellers).where(eq(sellers.id, me))).toEqual([]);
      expect(await db.select().from(stores).where(eq(stores.sellerId, me))).toEqual([]);
    });

    it("can't put a phone number in the name", async () => {
      const me = await newPerson();
      expect(await saveTalentClient(me, { displayName: "Omar 01012345678" })).toMatchObject({ success: false, error: "text_blocked", problem: { field: "displayName" } });
      expect(await saveTalentClient(me, { displayName: "O" })).toEqual({ success: false, error: "invalid_input" });
      expect(await getTalentClient(me)).toBeNull();
    });

    it("can also be freelancers, and leaving one side keeps the other", async () => {
      const me = await newFreelancer();
      const other = await newFreelancer();
      await liveService(other);
      await saveTalentClient(me, { displayName: "Omar" });
      await save(me, "freelancer", other);
      expect(await deleteTalentClient(me)).toEqual({ success: true });
      expect(await getTalentClient(me)).toBeNull();
      expect(await listTalentSavedIds(me)).toEqual([]);
      expect(await getOwnFreelancer(me)).not.toBeNull();
    });
  });

  describe("saving", () => {
    it("keeps each thing once, for that person only, the last first", async () => {
      const [me, other, freelancer] = [await newPerson(), await newPerson(), await newFreelancer()];
      const [first, second] = [await liveService(freelancer), await liveService(freelancer)];
      await Promise.all([save(me, "service", first), save(me, "service", first)]);
      await save(me, "service", second);
      await save(me, "freelancer", freelancer);
      const saved = await listTalentSaved(me);
      expect(saved.services.map(({ id }) => id)).toEqual([second, first]);
      expect(saved.freelancers.map(({ id }) => id)).toEqual([freelancer]);
      expect((await listTalentSavedIds(me)).sort()).toEqual([first, second, freelancer].sort());
      expect(await listTalentSavedIds(other)).toEqual([]);

      await save(other, "service", first, false);
      expect(await listTalentSavedIds(me)).toHaveLength(3);
      await save(me, "service", first, false);
      expect((await listTalentSaved(me)).services.map(({ id }) => id)).toEqual([second]);
    });

    it("refuses what isn't public, and hides what stops being", async () => {
      const [me, freelancer] = [await newPerson(), await newFreelancer()];
      const waiting = await liveService(freelancer, { status: "pending", approvedAt: null });
      const live = await liveService(freelancer);
      for (const [kind, id] of [["service", waiting], ["service", randomUUID()], ["freelancer", randomUUID()], ["freelancer", live]] as const) {
        expect(await save(me, kind, id)).toEqual({ success: false, error: "not_found" });
      }
      expect(await save(me, "service", "x")).toEqual({ success: false, error: "invalid_input" });
      expect(await setTalentSaved(me, { kind: "store" as never, id: live, saved: true })).toEqual({ success: false, error: "invalid_input" });

      await save(me, "service", live);
      await save(me, "freelancer", freelancer);
      await setOwnFreelancerPaused(freelancer, true);
      expect(await listTalentSaved(me)).toEqual({ services: [], freelancers: [] });
      await setOwnFreelancerPaused(freelancer, false);
      expect((await listTalentSaved(me)).services).toHaveLength(1);
      await db.delete(freelancerServices).where(eq(freelancerServices.id, live));
      expect(await listTalentSavedIds(me)).toEqual([freelancer]);
    });

    it("stops at the limit", async () => {
      const [me, freelancer] = [await newPerson(), await newFreelancer()];
      const extra = await liveService(freelancer);
      const [sample] = await db.select().from(freelancerServices).where(eq(freelancerServices.id, extra));
      const { id: _id, shortId: _shortId, ...row } = sample!;
      const many = await db.insert(freelancerServices).values(Array.from({ length: TALENT_SAVED_MAX }, () => row)).returning({ id: freelancerServices.id });
      await db.insert(talentSaved).values(many.map(({ id }) => ({ userId: me, serviceId: id })));
      expect(await save(me, "service", extra)).toEqual({ success: false, error: "limit_reached" });
      expect(await save(me, "service", many[0]!.id, false)).toEqual({ success: true });
      expect(await save(me, "service", extra)).toEqual({ success: true });
    });
  });

  describe("filters", () => {
    it("narrow services by price, delivery and rating", async () => {
      const name = `Filter ${randomUUID().slice(0, 8)}`;
      const freelancer = await newFreelancer({ name });
      const cheap = await liveService(freelancer, { priceFrom: "500", currency: "EGP", deliveryDays: 2, ratingCount: 2, ratingSum: 10 });
      const dear = await liveService(freelancer, { priceFrom: "5000", currency: "EGP", deliveryDays: 20, ratingCount: 2, ratingSum: 6 });
      const dollars = await liveService(freelancer, { priceFrom: "100", currency: "USD" });
      const open = await liveService(freelancer);
      const find = async (filters: object) => (await listFreelancerServices({ q: name, category: null, sort: "top", page: 1, ...filters })).cards.map(({ id }) => id).sort();
      expect(await find({})).toEqual([cheap, dear, dollars, open].sort());
      expect(await find({ maxPrice: { amount: 1000, currency: "EGP" } })).toEqual([cheap]);
      expect(await find({ maxPrice: { amount: 1000, currency: "USD" } })).toEqual([dollars]);
      expect(await find({ maxDays: 7 })).toEqual([cheap]);
      expect(await find({ minStars: 4 })).toEqual([cheap]);
    });

    it("narrow people by language, country, availability and rating", async () => {
      const mark = `Mark${randomUUID().slice(0, 8)}`;
      const [a, b] = [await newFreelancer({ name: mark }), await newFreelancer({ name: mark })];
      await liveService(a, { ratingCount: 1, ratingSum: 5 });
      await liveService(b);
      await db.update(freelancers).set({ languages: ["ar", "fr"], country: "SA" }).where(eq(freelancers.userId, a));
      await db.update(freelancers).set({ languages: ["ar"], isAvailable: false }).where(eq(freelancers.userId, b));
      const find = async (filters: object) => (await listPublicFreelancers({ q: mark, category: null, sort: "top", page: 1, ...filters })).cards.map(({ id }) => id).sort();
      expect(await find({ language: "ar" })).toEqual([a, b].sort());
      expect(await find({ language: "fr" })).toEqual([a]);
      expect(await find({ country: "EG" })).toEqual([b]);
      expect(await find({ available: true })).toEqual([a]);
      expect(await find({ minStars: 4 })).toEqual([a]);
      expect(await listFreelancerCountries()).toEqual(expect.arrayContaining(["EG", "SA"]));
    });
  });

  it("goes with the account", async () => {
    const me = await newPerson();
    await saveTalentClient(me, { displayName: "Omar" });
    await db.execute(sql`DELETE FROM auth.users WHERE id = ${me}`);
    expect(await db.select().from(talentClients).where(eq(talentClients.userId, me))).toEqual([]);
  });
});
