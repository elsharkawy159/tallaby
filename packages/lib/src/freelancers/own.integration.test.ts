import { randomUUID } from "node:crypto";
import { adminNotifications, db, eq, freelancerPortfolioItems, freelancers, freelancerServices, sellers, sql, stores } from "@workspace/db";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The only thing outside our database: Supabase Storage. It records what would be deleted.
const removed = vi.hoisted(() => ({ paths: [] as string[], calls: [] as number[] }));
const stored = vi.hoisted(() => ({ files: 1 }));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          removed.paths.push(...paths);
          removed.calls.push(paths.length);
          return { data: [], error: null };
        },
        // Like Storage: one page at a time, 100 files when no limit is given.
        list: async (folder: string, { limit = 100, offset = 0 } = {}) => ({
          data: Array.from({ length: stored.files }, (_, i) => ({ name: `left-over-of-${folder.slice(0, 4)}${i || ""}.webp` })).slice(offset, offset + limit),
          error: null,
        }),
        createSignedUploadUrl: async (path: string) => ({ data: { path, token: "signed" }, error: null }),
      }),
    },
  }),
}));

import { imageOf, liveService, newFreelancer, serviceInput, serviceRow } from "./freelancers.fixtures";
import {
  createFreelancer,
  deleteOwnFreelancer,
  deleteOwnService,
  deleteOwnWork,
  getOwnFreelancer,
  getOwnService,
  getOwnWork,
  listOwnServices,
  listOwnWorks,
  saveFreelancerProfile,
  saveOwnService,
  saveOwnWork,
  setOwnFreelancerPaused,
  setOwnServiceVisible,
} from "./own.server";
import { signFreelancerUpload } from "./images.server";

const welcome = { displayName: "Ahmed Ali", jobTitle: "Media buyer", country: "EG", whatsapp: "01012345678" };
const work = (userId: string) => ({ title: "Store launch", link: "", description: "", coverPath: imageOf(userId), imagePaths: [] as string[] });

describe.skipIf(!process.env.TEST_DATABASE_URL)("a freelancer's own profile and services (database)", { timeout: 60_000 }, () => {
  beforeEach(() => {
    removed.paths = [];
    removed.calls = [];
    stored.files = 1;
  });

  describe("profile", () => {
    it("creates no seller, store or store wallet", async () => {
      const me = await newFreelancer();
      expect(await db.select().from(sellers).where(eq(sellers.id, me))).toEqual([]);
      expect(await db.select().from(stores).where(eq(stores.sellerId, me))).toEqual([]);
      expect(await getOwnFreelancer(me)).toMatchObject({ displayName: "Test Freelancer", whatsapp: "+201012345678", status: "active" });
    });

    it("a second welcome form doesn't overwrite the profile", async () => {
      const me = await newFreelancer({ name: "First Name" });
      expect(await createFreelancer(me, { ...welcome, displayName: "Second Name" })).toEqual({ success: true });
      expect((await getOwnFreelancer(me))!.displayName).toBe("First Name");
    });

    it("refuses a country that isn't on the list and another freelancer's photo", async () => {
      const me = await newFreelancer();
      const other = await newFreelancer();
      const profile = { ...welcome, username: "ahmed-ali", city: "", languages: [], coverPath: null, isAvailable: true, photoPath: null, bio: "", skills: [], phone: "", telegram: "", contactEmail: "" };
      expect(await saveFreelancerProfile(me, { ...profile, country: "ZZ" })).toEqual({ success: false, error: "invalid_input" });
      expect(await saveFreelancerProfile(me, { ...profile, photoPath: imageOf(other) })).toEqual({ success: false, error: "invalid_image" });
    });

    it("a new photo replaces the old file", async () => {
      const me = await newFreelancer();
      const old = (await getOwnFreelancer(me))!.photoPath!;
      const photoPath = imageOf(me);
      const saved = await saveFreelancerProfile(me, { ...welcome, username: `ahmed-${me.slice(0, 8)}`, city: "", languages: [], coverPath: null, isAvailable: true, photoPath, bio: "Hello", skills: ["Meta"], phone: "", telegram: "@ahmed_ads", contactEmail: "" });
      expect(saved).toEqual({ success: true });
      expect(await getOwnFreelancer(me)).toMatchObject({ photoPath, telegram: "ahmed_ads", skills: ["Meta"] });
      expect(removed.paths).toEqual([old]);
    });

    it("ends only a pause the freelancer set", async () => {
      const me = await newFreelancer();
      expect(await setOwnFreelancerPaused(me, true)).toEqual({ success: true });
      expect(await getOwnFreelancer(me)).toMatchObject({ status: "paused", pausedBy: "freelancer" });
      expect(await setOwnFreelancerPaused(me, false)).toEqual({ success: true });
      await db.update(freelancers).set({ status: "paused", pausedBy: "admin", pauseReason: "Spam" }).where(eq(freelancers.userId, me));
      expect(await setOwnFreelancerPaused(me, false)).toEqual({ success: false, error: "paused_by_admin" });
      expect(await getOwnFreelancer(me)).toMatchObject({ status: "paused", pausedBy: "admin" });
    });

    it("deleting clears the personal data, and coming back keeps an admin pause and leaves old services gone", async () => {
      const me = await newFreelancer({ name: "Private Person" });
      await saveOwnWork(me, randomUUID(), work(me));
      const service = await liveService(me);
      await db.update(freelancers).set({ status: "paused", pausedBy: "admin", pauseReason: "Spam", phone: "+201112345678" }).where(eq(freelancers.userId, me));

      expect(await deleteOwnFreelancer(me)).toEqual({ success: true });
      expect(await getOwnFreelancer(me)).toBeNull();
      const [row] = await db.select().from(freelancers).where(eq(freelancers.userId, me));
      expect(row).toMatchObject({ displayName: "", photoPath: null, jobTitle: "", country: null, bio: "", skills: [], whatsapp: null, phone: null, telegram: null, contactEmail: null });
      expect(await db.select().from(freelancerPortfolioItems).where(eq(freelancerPortfolioItems.freelancerId, me))).toEqual([]);
      expect(await serviceRow(service)).toMatchObject({ coverPath: null, galleryPaths: [] });
      // The whole folder goes, uploads that were never saved included.
      expect(removed.paths).toEqual([`${me}/left-over-of-${me.slice(0, 4)}.webp`]);

      expect(await createFreelancer(me, welcome)).toEqual({ success: true });
      expect(await getOwnFreelancer(me)).toMatchObject({ displayName: "Ahmed Ali", status: "paused", pausedBy: "admin" });
      expect(await listOwnServices(me)).toEqual([]);
    });

    it("removes every picture, however many there are", async () => {
      const me = await newFreelancer();
      stored.files = 2300;
      await deleteOwnFreelancer(me);
      expect(new Set(removed.paths).size).toBe(2300);
      // Storage takes at most 1,000 in one call.
      expect(Math.max(...removed.calls)).toBeLessThanOrEqual(1000);
    });
  });

  describe("services", () => {
    it("keeps one freelancer away from another's services and works", async () => {
      const me = await newFreelancer();
      const other = await newFreelancer();
      const service = await liveService(other);
      const workId = randomUUID();
      await saveOwnWork(other, workId, work(other));
      expect(await getOwnService(me, service)).toBeNull();
      expect(await getOwnWork(me, workId)).toBeNull();
      expect(await saveOwnService(me, service, serviceInput(me))).toEqual({ success: false, error: "not_found" });
      expect(await saveOwnWork(me, workId, work(me))).toEqual({ success: false, error: "not_found" });
      expect(await setOwnServiceVisible(me, service, false)).toEqual({ success: false, error: "not_found" });
      expect(await deleteOwnService(me, service)).toEqual({ success: false, error: "not_found" });
      expect(await deleteOwnWork(me, workId)).toEqual({ success: false, error: "not_found" });
      expect(await serviceRow(service)).toMatchObject({ freelancerId: other, isVisible: true, deletedAt: null });
      expect(await listOwnWorks(other)).toHaveLength(1);
    });

    it("sends a new service for review and rings the admin bell once", async () => {
      const me = await newFreelancer();
      const id = randomUUID();
      expect(await saveOwnService(me, id, serviceInput(me, { priceFrom: "١٥٠٠" }))).toEqual({ success: true, state: "in_review", sent: true });
      expect(await serviceRow(id)).toMatchObject({ status: "pending", priceFrom: "1500.00", version: 1 });
      const bells = await db.select().from(adminNotifications).where(sql`${adminNotifications.data}->>'serviceId' = ${id}`);
      expect(bells).toHaveLength(1);
      expect(bells[0]).toMatchObject({ type: "freelancer_service_submitted", data: { edit: false, freelancerId: me } });
    });

    it("a double tap makes one service", async () => {
      const me = await newFreelancer();
      const id = randomUUID();
      const input = serviceInput(me);
      const results = await Promise.all([saveOwnService(me, id, input), saveOwnService(me, id, input)]);
      expect(results.every((result) => result.success)).toBe(true);
      expect(await listOwnServices(me)).toHaveLength(1);
      expect((await serviceRow(id)).version).toBe(1);
    });

    it("holds the limit under parallel saves, and a deleted service frees its place", async () => {
      const me = await newFreelancer();
      const first = await liveService(me);
      await liveService(me);
      const results = await Promise.all([saveOwnService(me, randomUUID(), serviceInput(me)), saveOwnService(me, randomUUID(), serviceInput(me))]);
      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results).toContainEqual({ success: false, error: "limit_reached" });
      expect(await listOwnServices(me)).toHaveLength(3);
      expect(await deleteOwnService(me, first)).toEqual({ success: true });
      expect(await saveOwnService(me, randomUUID(), serviceInput(me))).toMatchObject({ success: true });
    });

    it("needs a photo first, refuses a paused freelancer and another folder's pictures", async () => {
      const noPhoto = await newFreelancer({ photo: false });
      expect(await saveOwnService(noPhoto, randomUUID(), serviceInput(noPhoto))).toEqual({ success: false, error: "profile_incomplete" });
      const me = await newFreelancer();
      expect(await saveOwnService(me, randomUUID(), serviceInput(me, { galleryPaths: [imageOf(noPhoto)] }))).toEqual({ success: false, error: "invalid_image" });
      await db.update(freelancers).set({ status: "paused", pausedBy: "admin" }).where(eq(freelancers.userId, me));
      expect(await saveOwnService(me, randomUUID(), serviceInput(me))).toEqual({ success: false, error: "paused_by_admin" });
    });

    it("keeps the live text while an edit waits, and changes price and visibility at once", async () => {
      const me = await newFreelancer();
      const id = await liveService(me);
      const live = await serviceRow(id);
      const same = { title: live.title, category: "media_buying" as const, description: live.description, coverPath: live.coverPath!, galleryPaths: [] };

      expect(await saveOwnService(me, id, serviceInput(me, { ...same, priceFrom: "900", isVisible: false }))).toEqual({ success: true, state: "hidden", sent: false });
      expect(await serviceRow(id)).toMatchObject({ priceFrom: "900.00", isVisible: false, pendingChanges: null, version: 1 });

      const cover = imageOf(me);
      expect(await saveOwnService(me, id, serviceInput(me, { ...same, title: "A better title", coverPath: cover }))).toEqual({ success: true, state: "edit_in_review", sent: true });
      expect(await serviceRow(id)).toMatchObject({ title: live.title, coverPath: live.coverPath, status: "approved", version: 2, pendingChanges: { title: "A better title", coverPath: cover } });
      // The live picture is still shown to sellers.
      expect(removed.paths).toEqual([]);

      expect(await saveOwnService(me, id, serviceInput(me, same))).toEqual({ success: true, state: "live", sent: false });
      expect(await serviceRow(id)).toMatchObject({ pendingChanges: null, changesSubmittedAt: null, version: 3 });
      expect(removed.paths).toEqual([cover]);
    });

    it("sends a rejected service and a rejected edit again", async () => {
      const me = await newFreelancer();
      const rejected = await liveService(me, { status: "rejected", rejectReason: "Blurry" });
      expect(await saveOwnService(me, rejected, serviceInput(me))).toEqual({ success: true, state: "in_review", sent: true });
      expect(await serviceRow(rejected)).toMatchObject({ status: "pending", rejectReason: null, version: 2 });

      const edit = { title: "A better title", category: "media_buying", description: "x".repeat(40), coverPath: imageOf(me), galleryPaths: [] };
      const edited = await liveService(me, { pendingChanges: edit, changesRejectReason: "Too short", version: 2 });
      expect(await saveOwnService(me, edited, serviceInput(me, edit as never))).toEqual({ success: true, state: "edit_in_review", sent: true });
      expect(await serviceRow(edited)).toMatchObject({ changesRejectReason: null, version: 3 });
      expect((await serviceRow(edited)).changesSubmittedAt).not.toBeNull();
    });

    it("keeps a picture that another place still uses", async () => {
      const me = await newFreelancer();
      const shared = (await getOwnFreelancer(me))!.photoPath!;
      const id = randomUUID();
      await saveOwnService(me, id, serviceInput(me, { coverPath: shared }));
      await deleteOwnService(me, id);
      expect(removed.paths).toEqual([]);
      const [row] = await db.select().from(freelancerServices).where(eq(freelancerServices.id, id));
      expect(row!.deletedAt).not.toBeNull();
    });
  });

  describe("works and uploads", () => {
    it("holds 6 works, and deleting one removes its pictures", async () => {
      const me = await newFreelancer();
      const ids = Array.from({ length: 6 }, () => randomUUID());
      const first = { ...work(me), imagePaths: [imageOf(me)] };
      expect(await saveOwnWork(me, ids[0]!, first)).toEqual({ success: true });
      for (const id of ids.slice(1)) await saveOwnWork(me, id, work(me));
      expect(await saveOwnWork(me, randomUUID(), work(me))).toEqual({ success: false, error: "limit_reached" });
      expect((await listOwnWorks(me)).map((row) => row.id)).toEqual(ids);
      expect(await deleteOwnWork(me, ids[0]!)).toEqual({ success: true });
      expect(removed.paths.sort()).toEqual([first.coverPath, ...first.imagePaths].sort());
    });

    it("an edit doesn't show a work Admin hid", async () => {
      const me = await newFreelancer();
      const id = randomUUID();
      await saveOwnWork(me, id, work(me));
      await db.update(freelancerPortfolioItems).set({ hiddenAt: new Date().toISOString() }).where(eq(freelancerPortfolioItems.id, id));
      await saveOwnWork(me, id, { ...work(me), title: "New title" });
      expect(await getOwnWork(me, id)).toMatchObject({ title: "New title", hidden: true });
    });

    it("signs an upload only for a freelancer, into their own folder", async () => {
      const me = await newFreelancer();
      const signed = await signFreelancerUpload(me, { type: "image/png", size: 1000 });
      expect(signed).toMatchObject({ success: true, token: "signed" });
      expect(signed.success && signed.path.startsWith(`${me}/`) && signed.path.endsWith(".png")).toBe(true);
      expect(await signFreelancerUpload(me, { type: "image/svg+xml", size: 1000 })).toEqual({ success: false, error: "invalid_image" });
      expect(await signFreelancerUpload(randomUUID(), { type: "image/png", size: 1000 })).toEqual({ success: false, error: "not_found" });
    });
  });
});
