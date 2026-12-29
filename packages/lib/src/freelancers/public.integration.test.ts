import { db, eq, freelancerPortfolioItems, freelancers, freelancerServices, inArray, talentCategories, talentSettings as settingsTable, users } from "@workspace/db";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({ storage: { from: () => ({ remove: async () => ({ data: [], error: null }), list: async () => ({ data: [], error: null }) }) } }),
}));

import { saveTalentCategory, saveTalentSettings } from "../admin/talent-admin.server";
import { randomUUID } from "node:crypto";
import { imageOf, liveService, newAdmin, newFreelancer, serviceInput, serviceRow } from "./freelancers.fixtures";
import { serviceSlug } from "./freelancers.lib";
import { createFreelancer, deleteOwnFreelancer, getOwnFreelancer, saveFreelancerProfile, saveOwnService, saveOwnWork, setOwnFreelancerPaused } from "./own.server";
import { getPublicFreelancer, getPublicService, listPublicFreelancers, listPublicPages } from "./public.server";
import { listFreelancerServices } from "./seller.server";
import { listTalentCategories, talentSettings } from "./settings.server";

const profile = (change: object = {}) => ({
  displayName: "Mona Design",
  jobTitle: "Graphic designer",
  country: "EG",
  whatsapp: "01012345678",
  photoPath: null,
  coverPath: null,
  username: `mona-${randomUUID().slice(0, 8)}`,
  city: "Cairo",
  languages: ["en", "ar"],
  isAvailable: true,
  bio: "",
  skills: [],
  phone: "",
  telegram: "",
  contactEmail: "",
  ...change,
});
const usernameOf = async (id: string) => (await getOwnFreelancer(id))!.username;
const TEST_KEYS = ["qa_main", "qa_sub", "qa_other"];

/** The limits 0229 added, at their defaults. */
const LIMITS = { maxProposalsPerDay: 10, maxOpenJobs: 5, maxBlockedPerDay: 5 };

describe.skipIf(!process.env.TEST_DATABASE_URL)("public pages of Tallaby Talent (database)", { timeout: 60_000 }, () => {
  afterEach(async () => {
    await db.update(settingsTable).set({ maxServices: 3, blockedWords: [] });
    await db.delete(freelancerServices).where(inArray(freelancerServices.category, TEST_KEYS));
    await db.delete(talentCategories).where(inArray(talentCategories.key, ["qa_sub"]));
    await db.delete(talentCategories).where(inArray(talentCategories.key, TEST_KEYS));
  });

  describe("usernames", () => {
    it("come from a Latin name, or are random", async () => {
      expect(await usernameOf(await newFreelancer({ name: "Mona Design" }))).toMatch(/^mona-design-[0-9a-f]{6}$/);
      expect(await usernameOf(await newFreelancer({ name: "منى أحمد" }))).toMatch(/^user-[0-9a-f]{10}$/);
      expect(await usernameOf(await newFreelancer({ name: "Tallaby Support" }))).toMatch(/^user-/);
    });

    it("belong to one person, whatever the case, also when two save at once", async () => {
      const [a, b] = [await newFreelancer(), await newFreelancer()];
      const username = `same-${randomUUID().slice(0, 8)}`;
      const answers = await Promise.all([a, b].map((id) => saveFreelancerProfile(id, profile({ username: username.toUpperCase() }))));
      expect(answers.map((answer) => answer.success).sort()).toEqual([false, true]);
      expect(answers.find((answer) => !answer.success)).toEqual({ success: false, error: "username_taken" });
    });

    it.each(["tallaby", "tallaby-team", "ta-llaby", "admin", "a", "-mona", "mona_design", "منى"])("refuses %j", async (username) => {
      expect(await saveFreelancerProfile(await newFreelancer(), profile({ username }))).toMatchObject({ success: false, error: "invalid_input" });
    });

    it("a deleted profile gives its name and details up", async () => {
      const me = await newFreelancer();
      const mine = profile();
      expect(await saveFreelancerProfile(me, mine)).toEqual({ success: true });
      await deleteOwnFreelancer(me);
      const [row] = await db.select().from(freelancers).where(eq(freelancers.userId, me));
      expect(row).toMatchObject({ city: "", languages: [], coverPath: null, isAvailable: true });
      expect(await saveFreelancerProfile(await newFreelancer(), mine)).toEqual({ success: true });
    });
  });

  describe("the automatic check", () => {
    it("stops contact details and bad words before anything is saved", async () => {
      const me = await newFreelancer();
      const id = randomUUID();
      expect(await saveOwnService(me, id, serviceInput(me, { description: "I run your ads every week. Call 010 1234 5678 today." }))).toEqual({
        success: false,
        error: "text_blocked",
        problem: { field: "description", kind: "phone", match: "010 1234 5678" },
      });
      expect(await db.select().from(freelancerServices).where(eq(freelancerServices.id, id))).toEqual([]);
      expect(await saveOwnService(me, id, serviceInput(me, { faqs: [{ q: "How do I pay?", a: "Write to me@mail.com" }] }))).toMatchObject({ problem: { field: "faqs", kind: "email" } });
      expect(await saveFreelancerProfile(me, profile({ bio: "t.me/mona_design" }))).toMatchObject({ problem: { field: "bio", kind: "link" } });
      expect(await saveFreelancerProfile(me, profile({ username: "mona-01012345678" }))).toMatchObject({ problem: { field: "username", kind: "phone" } });
      expect(await saveOwnWork(me, randomUUID(), { title: "Logo, wa.me/2010", link: "", description: "", coverPath: imageOf(me), imagePaths: [] })).toMatchObject({ problem: { field: "title", kind: "link" } });
      expect(await createFreelancer(randomUUID(), { ...profile(), displayName: "Mona 01012345678" })).toMatchObject({ problem: { field: "displayName", kind: "phone" } });
      expect((await getOwnFreelancer(me))!.bio).toBe("");
    });

    it("the contact fields themselves are not checked", async () => {
      expect(await saveFreelancerProfile(await newFreelancer(), profile({ phone: "01012345678", telegram: "@mona_design", contactEmail: "mona@mail.com" }))).toEqual({ success: true });
    });

    it("uses Admin's words", async () => {
      const admin = await newAdmin();
      expect(await saveTalentSettings(admin, { ...LIMITS, maxServices: 3, blockedWords: "guaranteed profit\n\n guaranteed  profit \nمقلد" })).toEqual({ success: true, changed: true });
      expect((await talentSettings()).blockedWords).toEqual(["guaranteed profit", "مقلد"]);
      const me = await newFreelancer();
      expect(await saveOwnService(me, randomUUID(), serviceInput(me, { title: "Guaranteed Profit in a week" }))).toMatchObject({ problem: { kind: "word", match: "Guaranteed Profit" } });
    });
  });

  describe("what anyone sees", () => {
    it("a service by its short id, whatever the title in the address says", async () => {
      const me = await newFreelancer();
      const id = await liveService(me, { deliveryDays: 5, revisions: 0, faqs: [{ q: "Q?", a: "A" }] });
      const { shortId, title } = await serviceRow(id);
      for (const slug of [serviceSlug(title, shortId), serviceSlug("عنوان قديم", shortId), shortId]) {
        expect(await getPublicService(slug)).toMatchObject({ id, deliveryDays: 5, revisions: 0, faqs: [{ q: "Q?", a: "A" }], freelancer: { username: await usernameOf(me) } });
      }
      expect(await getPublicService("no-such-0123456789")).toBeNull();
      expect(await getPublicService("../../x")).toBeNull();
    });

    it("never how to reach the freelancer", async () => {
      const me = await newFreelancer();
      await saveFreelancerProfile(me, profile({ phone: "+966501234567", telegram: "mona_secret", contactEmail: "secret@mail.com" }));
      const { shortId } = await serviceRow(await liveService(me));
      const seen = JSON.stringify([await getPublicService(shortId), await getPublicFreelancer(await usernameOf(me)), await listPublicFreelancers({ q: "", category: null, sort: "new", page: 1 }), await listPublicPages()]);
      expect(seen).toContain("Mona Design");
      for (const secret of ["201012345678", "966501234567", "mona_secret", "secret@mail.com", "whatsapp", "channels"]) expect(seen).not.toContain(secret);
    });

    it.each<[string, (me: string, service: string) => Promise<unknown>]>([
      ["the service waits for Admin", (_, id) => db.update(freelancerServices).set({ status: "pending" }).where(eq(freelancerServices.id, id))],
      ["the service is hidden", (_, id) => db.update(freelancerServices).set({ isVisible: false }).where(eq(freelancerServices.id, id))],
      ["the service is deleted", (_, id) => db.update(freelancerServices).set({ deletedAt: new Date().toISOString() }).where(eq(freelancerServices.id, id))],
      ["the profile is paused", (me) => setOwnFreelancerPaused(me, true)],
      ["the account is suspended", (me) => db.update(users).set({ isSuspended: true }).where(eq(users.id, me))],
    ])("nothing when %s", async (_, change) => {
      const me = await newFreelancer({ name: "Hidden Person" });
      const id = await liveService(me);
      const username = await usernameOf(me);
      const { shortId } = await serviceRow(id);
      await db.update(freelancers).set({ bio: "About me" }).where(eq(freelancers.userId, me));
      expect((await listPublicPages()).freelancers.map((one) => one.username)).toContain(username);
      await change(me, id);
      expect(await getPublicService(shortId)).toBeNull();
      expect(await getPublicFreelancer(username)).toBeNull();
      expect((await listPublicFreelancers({ q: "Hidden Person", category: null, sort: "new", page: 1 })).cards.map((card) => card.username)).not.toContain(username);
      const pages = await listPublicPages();
      expect(pages.services.map((one) => one.shortId)).not.toContain(shortId);
      expect(pages.freelancers.map((one) => one.username)).not.toContain(username);
    });

    it("a hidden work stays off the profile", async () => {
      const me = await newFreelancer();
      await liveService(me);
      for (const title of ["Shown", "Secret"]) await saveOwnWork(me, randomUUID(), { title, link: "", description: "", coverPath: imageOf(me), imagePaths: [] });
      await db.update(freelancerPortfolioItems).set({ hiddenAt: new Date().toISOString() }).where(eq(freelancerPortfolioItems.title, "Secret"));
      expect((await getPublicFreelancer(await usernameOf(me)))!.works.map((one) => one.title)).toEqual(["Shown"]);
    });

    it("finds people by name, job, city or skill, best rated first, each once", async () => {
      const tag = `zz${randomUUID().replace(/\D/g, "").slice(0, 6)}q`;
      const [low, high] = [await newFreelancer({ name: `Low ${tag}` }), await newFreelancer({ name: `High ${tag}` })];
      await liveService(low, { ratingCount: 4, ratingSum: 8 });
      await liveService(high, { ratingCount: 9, ratingSum: 45 });
      await liveService(high);
      await db.update(freelancers).set({ skills: ["Figma"], city: "الإسكندرية" }).where(eq(freelancers.userId, high));
      const { cards } = await listPublicFreelancers({ q: tag, category: null, sort: "top", page: 1 });
      expect(cards.map(({ name, services, ratingAverage }) => ({ name, services, ratingAverage }))).toEqual([
        { name: `High ${tag}`, services: 2, ratingAverage: 5 },
        { name: `Low ${tag}`, services: 1, ratingAverage: 2 },
      ]);
      expect((await listPublicFreelancers({ q: `figma ${tag} الاسكندريه`, category: null, sort: "top", page: 1 })).cards).toHaveLength(1);
      expect((await listPublicFreelancers({ q: tag, category: "accounting", sort: "top", page: 1 })).cards).toEqual([]);
    });
  });

  describe("categories and limits, by Admin", () => {
    const main = { nameAr: "تصنيف رئيسي", nameEn: "QA main", parentKey: "", position: 90, isActive: true };

    it("a main category shows its subcategory's services, one level deep only", async () => {
      const admin = await newAdmin();
      expect(await saveTalentCategory(admin, null, main)).toEqual({ success: true, changed: true });
      expect(await saveTalentCategory(admin, null, { ...main, nameEn: "QA sub", parentKey: "qa_main" })).toEqual({ success: true, changed: true });
      expect(await saveTalentCategory(admin, null, { ...main, nameEn: "QA other", parentKey: "qa_sub" })).toEqual({ success: false, error: "bad_parent" });
      expect(await saveTalentCategory(admin, "qa_main", { ...main, parentKey: "design" })).toEqual({ success: false, error: "bad_parent" });
      expect(await saveTalentCategory(admin, "qa_sub", { ...main, parentKey: "qa_sub" })).toEqual({ success: false, error: "bad_parent" });
      expect(await saveTalentCategory(admin, null, main)).toEqual({ success: false, error: "exists" });
      expect(await saveTalentCategory(admin, "nothing", main)).toEqual({ success: false, error: "not_found" });
      expect(await saveTalentCategory(admin, "qa_main", main)).toEqual({ success: true, changed: false });
      const keys = (await listTalentCategories()).map((one) => one.key);
      expect(keys.indexOf("qa_sub")).toBe(keys.indexOf("qa_main") + 1);
      const me = await newFreelancer();
      const id = await liveService(me, { category: "qa_sub" });
      const listed = await listFreelancerServices({ q: "", category: "qa_main", sort: "new", page: 1 });
      expect(listed.cards.map((card) => card.id)).toEqual([id]);
    });

    it("one that is off can't be picked, but services keep it", async () => {
      const admin = await newAdmin();
      await saveTalentCategory(admin, null, main);
      const me = await newFreelancer();
      const id = randomUUID();
      expect(await saveOwnService(me, id, serviceInput(me, { category: "qa_main" }))).toMatchObject({ success: true });
      await saveTalentCategory(admin, "qa_main", { ...main, isActive: false });
      expect(await saveOwnService(me, id, serviceInput(me, { category: "qa_main", title: "A new title" }))).toMatchObject({ success: true });
      expect(await saveOwnService(me, randomUUID(), serviceInput(me, { category: "qa_main" }))).toEqual({ success: false, error: "invalid_input" });
      expect(await saveOwnService(me, randomUUID(), serviceInput(me, { category: "no_such" }))).toEqual({ success: false, error: "invalid_input" });
    });

    it("the limit follows the setting, also under two saves at once", async () => {
      const admin = await newAdmin();
      expect(await saveTalentSettings(admin, { ...LIMITS, maxServices: 1, blockedWords: "" })).toEqual({ success: true, changed: true });
      const me = await newFreelancer();
      const answers = await Promise.all([1, 2].map(() => saveOwnService(me, randomUUID(), serviceInput(me))));
      expect(answers.map((answer) => (answer.success ? "saved" : answer.error)).sort()).toEqual(["limit_reached", "saved"]);
    });

    it("only an admin", async () => {
      const me = await newFreelancer();
      expect(await saveTalentCategory(me, null, main)).toEqual({ success: false, error: "not_admin" });
      expect(await saveTalentSettings(me, { ...LIMITS, maxServices: 9, blockedWords: "" })).toEqual({ success: false, error: "not_admin" });
    });

    it("an edit of the questions waits for Admin like the description", async () => {
      const me = await newFreelancer();
      const input = serviceInput(me, { faqs: [{ q: "First?", a: "Yes" }] });
      const id = await liveService(me, { ...input, priceFrom: null, coverPath: input.coverPath, faqs: input.faqs });
      expect(await saveOwnService(me, id, { ...input, deliveryDays: 3 })).toMatchObject({ success: true, state: "live", sent: false });
      expect((await serviceRow(id)).deliveryDays).toBe(3);
      expect(await saveOwnService(me, id, { ...input, faqs: [{ q: "First?", a: "No" }] })).toMatchObject({ success: true, state: "edit_in_review", sent: true });
    });
  });
});
