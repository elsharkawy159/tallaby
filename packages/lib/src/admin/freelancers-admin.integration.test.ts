import { adminAuditLog, db, eq, freelancerRatings, freelancerReports, freelancerServices, sql } from "@workspace/db";
import { beforeEach, describe, expect, it, vi } from "vitest";

// The only thing outside our database: Supabase Storage. It records what would be deleted.
const removed = vi.hoisted(() => ({ paths: [] as string[] }));
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: () => ({
        remove: async (paths: string[]) => {
          removed.paths.push(...paths);
          return { data: [], error: null };
        },
        list: async () => ({ data: [], error: null }),
      }),
    },
  }),
}));

import { imageOf, liveService, newAdmin, newFreelancer, newSeller, serviceInput, serviceRow } from "../freelancers/freelancers.fixtures";
import { deleteOwnFreelancer, deleteOwnService, getOwnFreelancer, getOwnService, listOwnWorks, saveOwnService, saveOwnWork, setOwnFreelancerPaused } from "../freelancers/own.server";
import { reportTalentReview } from "../freelancers/reviews.server";
import { getFreelancerProfile, getFreelancerService, listFreelancerServices } from "../freelancers/seller.server";
import {
  decideFreelancerService,
  listFreelancerRatingsAdmin,
  listFreelancerReports,
  listFreelancerReviews,
  listFreelancersAdmin,
  resolveFreelancerReport,
  setFreelancerPaused,
  setFreelancerRatingHidden,
  keepFreelancerRating,
  setFreelancerWorkHidden,
  takeDownFreelancerService,
} from "./freelancers-admin.server";
import { countTodoForAdmin, listTodoForAdmin } from "./todo.server";

const audit = (targetId: string) =>
  db
    .select({ action: adminAuditLog.action, actorId: adminAuditLog.actorId, reason: adminAuditLog.reason, targetType: adminAuditLog.targetType })
    .from(adminAuditLog)
    .where(eq(adminAuditLog.targetId, targetId))
    .orderBy(adminAuditLog.createdAt);
/** The titles sellers find for this freelancer. */
const seen = async (freelancerId: string) => (await getFreelancerProfile(freelancerId))?.services.map((service) => service.title) ?? [];
const sent = async (userId: string, change = {}) => {
  const id = crypto.randomUUID();
  const saved = await saveOwnService(userId, id, serviceInput(userId, change));
  if (!saved.success) throw new Error(saved.error);
  return id;
};
const rate = async (serviceId: string, seller: { id: string; storeId: string }, stars: number, comment: string | null = null) =>
  (await db.insert(freelancerRatings).values({ freelancerId: (await serviceRow(serviceId)).freelancerId, serviceId, sellerId: seller.id, storeId: seller.storeId, stars, comment }).returning({ id: freelancerRatings.id }))[0]!.id;

describe.skipIf(!process.env.TEST_DATABASE_URL)("Admin decides about freelancers (database)", { timeout: 60_000 }, () => {
  let admin = "";
  beforeEach(async () => {
    removed.paths = [];
    admin = await newAdmin();
  });

  describe("reviewing a service", () => {
    it("refuses anyone who isn't an admin", async () => {
      const me = await newFreelancer();
      const id = await sent(me);
      const { id: seller } = await newSeller();
      for (const actor of [me, seller, "nobody"]) {
        expect(await decideFreelancerService(actor, { serviceId: id, version: 1, approve: true })).toEqual({ success: false, error: "not_admin" });
        expect(await setFreelancerPaused(actor, me, true, "Spam")).toEqual({ success: false, error: "not_admin" });
      }
      expect((await serviceRow(id)).status).toBe("pending");
      expect(await audit(id)).toEqual([]);
    });

    it("approve shows a new service to sellers", async () => {
      const me = await newFreelancer();
      const id = await sent(me, { title: "Ads for clothes stores" });
      expect(await seen(me)).toEqual([]);
      expect(await decideFreelancerService(admin, { serviceId: id, version: 1, approve: true })).toEqual({ success: true });
      expect(await seen(me)).toEqual(["Ads for clothes stores"]);
      expect(await serviceRow(id)).toMatchObject({ status: "approved", reviewedBy: admin, lastDecision: "approved" });
      expect(await audit(id)).toMatchObject([{ action: "approve_freelancer_service", actorId: admin, targetType: "freelancer_service" }]);
    });

    it("reject needs a reason, and the freelancer reads it and sends again", async () => {
      const me = await newFreelancer();
      const id = await sent(me);
      expect(await decideFreelancerService(admin, { serviceId: id, version: 1, approve: false, reason: " " })).toEqual({ success: false, error: "reason_required" });
      expect(await decideFreelancerService(admin, { serviceId: id, version: 1, approve: false, reason: "Say how long it takes." })).toEqual({ success: true });
      expect(await getOwnService(me, id)).toMatchObject({ state: "rejected", reason: "Say how long it takes." });
      expect(await audit(id)).toMatchObject([{ action: "reject_freelancer_service", reason: "Say how long it takes." }]);
      expect(await saveOwnService(me, id, serviceInput(me, { title: "Ads in seven days" }))).toMatchObject({ state: "in_review", sent: true });
    });

    it("decides only on the version Admin saw", async () => {
      const me = await newFreelancer();
      const id = await sent(me);
      await saveOwnService(me, id, serviceInput(me, { title: "Something else entirely" }));
      expect(await decideFreelancerService(admin, { serviceId: id, version: 1, approve: true })).toEqual({ success: false, error: "changed" });
      expect((await serviceRow(id)).status).toBe("pending");
      expect(await decideFreelancerService(admin, { serviceId: id, version: 2, approve: true })).toEqual({ success: true });
    });

    it("two admins at once: one decision, one audit row", async () => {
      const id = await sent(await newFreelancer());
      const other = await newAdmin();
      const results = await Promise.all([
        decideFreelancerService(admin, { serviceId: id, version: 1, approve: true }),
        decideFreelancerService(other, { serviceId: id, version: 1, approve: false, reason: "No thanks" }),
      ]);
      expect(results.filter((result) => result.success)).toHaveLength(1);
      expect(results).toContainEqual({ success: false, error: "changed" });
      expect(await audit(id)).toHaveLength(1);
    });

    it("a deleted service can't be decided", async () => {
      const me = await newFreelancer();
      const id = await sent(me);
      await deleteOwnService(me, id);
      expect(await decideFreelancerService(admin, { serviceId: id, version: 1, approve: true })).toEqual({ success: false, error: "not_found" });
      expect(await decideFreelancerService(admin, { serviceId: "x", version: 1, approve: true })).toEqual({ success: false, error: "not_found" });
    });
  });

  describe("reviewing an edit of a live service", () => {
    it("approve replaces the live text and drops the old picture, not the date it went live", async () => {
      const me = await newFreelancer();
      const approvedAt = "2026-01-05 10:00:00+00";
      const id = await liveService(me, { title: "Old title here", approvedAt });
      const old = (await serviceRow(id)).coverPath!;
      const input = serviceInput(me, { title: "New title here", category: "video" });
      await saveOwnService(me, id, input);
      expect(await seen(me)).toEqual(["Old title here"]);
      expect(await decideFreelancerService(admin, { serviceId: id, version: 2, approve: true })).toEqual({ success: true });
      expect(await seen(me)).toEqual(["New title here"]);
      const row = await serviceRow(id);
      expect(row).toMatchObject({ category: "video", coverPath: input.coverPath, pendingChanges: null, changesSubmittedAt: null, lastDecision: "changes_approved" });
      // "Newest" is about new services: an edit doesn't put an old one on top.
      expect(new Date(row.approvedAt!).getTime()).toBe(new Date(approvedAt).getTime());
      expect(removed.paths).toEqual([old]);
    });

    it("reject keeps the live text and the freelancer's edit", async () => {
      const me = await newFreelancer();
      const id = await liveService(me, { title: "Old title here" });
      await saveOwnService(me, id, serviceInput(me, { title: "New title here" }));
      expect(await decideFreelancerService(admin, { serviceId: id, version: 2, approve: false, reason: "No phone numbers." })).toEqual({ success: true });
      expect(await seen(me)).toEqual(["Old title here"]);
      expect(await getOwnService(me, id)).toMatchObject({ state: "edit_rejected", reason: "No phone numbers.", edit: { title: "New title here" } });
      expect(await serviceRow(id)).toMatchObject({ status: "approved", lastDecision: "changes_rejected" });
      expect(removed.paths).toEqual([]);
      expect(await decideFreelancerService(admin, { serviceId: id, version: 2, approve: true })).toEqual({ success: false, error: "changed" });
    });
  });

  describe("taking down a live service", () => {
    it("removes it from the seller pages at once, and it can be sent again", async () => {
      const me = await newFreelancer();
      const seller = await newSeller();
      const id = await liveService(me, { title: "Taken down title" });
      expect(await takeDownFreelancerService(admin, id, "")).toEqual({ success: false, error: "reason_required" });
      expect(await takeDownFreelancerService(admin, id, "Copied pictures.")).toEqual({ success: true });
      expect((await listFreelancerServices({ q: "Taken down title", category: null, sort: "top", page: 1 })).cards.filter((card) => card.id === id)).toEqual([]);
      expect(await getFreelancerService(seller.id, id)).toBeNull();
      expect(await getOwnService(me, id)).toMatchObject({ state: "rejected", reason: "Copied pictures." });
      expect(await serviceRow(id)).toMatchObject({ lastDecision: "taken_down" });
      expect(await takeDownFreelancerService(admin, id, "Again.")).toEqual({ success: false, error: "changed" });
      expect(await audit(id)).toMatchObject([{ action: "take_down_freelancer_service", reason: "Copied pictures." }]);
    });

    it("the freelancer goes on from an edit that was waiting", async () => {
      const me = await newFreelancer();
      const id = await liveService(me, { title: "Old title here" });
      const edit = serviceInput(me, { title: "New title here" });
      await saveOwnService(me, id, edit);
      await takeDownFreelancerService(admin, id, "Copied pictures.");
      expect(await getOwnService(me, id)).toMatchObject({ state: "rejected", content: { title: "New title here" }, edit: null });
      expect(await saveOwnService(me, id, { ...edit, title: "Third title here" })).toMatchObject({ state: "in_review", sent: true });
      const { version } = await serviceRow(id);
      expect(await decideFreelancerService(admin, { serviceId: id, version, approve: true })).toEqual({ success: true });
      expect(await seen(me)).toEqual(["Third title here"]);
    });
  });

  describe("the review list", () => {
    it("holds new services and waiting edits, the longest wait first, like the to-do list", async () => {
      const me = await newFreelancer({ name: "Mona Design" });
      const before = (await countTodoForAdmin(["freelancer_service"])).freelancer_service!;
      const edited = await liveService(me, { title: "Live one here" });
      await saveOwnService(me, edited, serviceInput(me, { title: "Edited one here" }));
      const fresh = await sent(me, { title: "Fresh one here" });
      await db.update(freelancerServices).set({ submittedAt: "2020-01-01 00:00:00+00" }).where(eq(freelancerServices.id, fresh));
      await liveService(me, { title: "Nothing waits here" });

      const mine = (await listFreelancerReviews()).filter((row) => row.freelancer.id === me);
      expect(mine.map((row) => [row.id, row.live?.title ?? null, row.next.title])).toEqual([
        [fresh, null, "Fresh one here"],
        [edited, "Live one here", "Edited one here"],
      ]);
      expect(mine[0]).toMatchObject({ version: 1, freelancer: { name: "Mona Design", whatsapp: "+201012345678", seller: null, suspended: false } });

      expect((await countTodoForAdmin(["freelancer_service"])).freelancer_service).toBe(before + 2);
      const todo = (await listTodoForAdmin("freelancer_service", 500)).filter((item) => [fresh, edited].includes(item.id));
      expect(todo.map((item) => item.data)).toEqual([
        { freelancer: "Mona Design", title: "Fresh one here", edit: false },
        { freelancer: "Mona Design", title: "Edited one here", edit: true },
      ]);
    });

    it("shows the ratings of services the freelancer deleted", async () => {
      const me = await newFreelancer();
      const bad = await liveService(me, { title: "Badly rated one", ratingCount: 4, ratingSum: 5 });
      await deleteOwnService(me, bad);
      const id = await sent(me);
      const row = (await listFreelancerReviews()).find((review) => review.id === id)!;
      expect(row.freelancer.deletedRatings).toEqual([{ title: "Badly rated one", count: 4, sum: 5 }]);
    });
  });

  describe("pausing", () => {
    it("takes everything off the seller pages, and the freelancer can't end it", async () => {
      const me = await newFreelancer();
      await liveService(me);
      expect(await setFreelancerPaused(admin, me, true, "")).toEqual({ success: false, error: "reason_required" });
      expect(await setFreelancerPaused(admin, me, true, "Asked for money first.")).toEqual({ success: true, changed: true });
      expect(await seen(me)).toEqual([]);
      expect(await getOwnFreelancer(me)).toMatchObject({ status: "paused", pausedBy: "admin", pauseReason: "Asked for money first." });
      expect(await setOwnFreelancerPaused(me, false)).toEqual({ success: false, error: "paused_by_admin" });
      expect(await setFreelancerPaused(admin, me, false)).toEqual({ success: true, changed: true });
      expect(await seen(me)).toHaveLength(1);
      expect((await getOwnFreelancer(me))!.pauseReason).toBeNull();
      expect((await audit(me)).map((row) => row.action)).toEqual(["pause_freelancer", "unpause_freelancer"]);
    });

    it("leaves a pause the freelancer set alone", async () => {
      const me = await newFreelancer();
      await setOwnFreelancerPaused(me, true);
      expect(await setFreelancerPaused(admin, me, false)).toEqual({ success: true, changed: false });
      expect(await getOwnFreelancer(me)).toMatchObject({ status: "paused", pausedBy: "freelancer" });
      expect(await audit(me)).toEqual([]);
    });

    it("gives the freelancer's own pause back when it ends", async () => {
      const me = await newFreelancer();
      await liveService(me);
      await setOwnFreelancerPaused(me, true);
      await setFreelancerPaused(admin, me, true, "Asked for money first.");
      // A second reason on top must not make Admin's own pause the one to go back to.
      await setFreelancerPaused(admin, me, true, "Two sellers complained.");
      expect(await setFreelancerPaused(admin, me, false)).toEqual({ success: true, changed: true, stillPaused: true });
      expect(await getOwnFreelancer(me)).toMatchObject({ status: "paused", pausedBy: "freelancer", pauseReason: null });
      expect(await seen(me)).toEqual([]);
      // Ending it is theirs, and an old pause is not brought back by the next one.
      expect(await setOwnFreelancerPaused(me, false)).toEqual({ success: true });
      await setFreelancerPaused(admin, me, true, "Once more.");
      expect(await setFreelancerPaused(admin, me, false)).toEqual({ success: true, changed: true });
      expect(await seen(me)).toHaveLength(1);
    });

    it("still works after the freelancer deleted the profile", async () => {
      const me = await newFreelancer();
      await deleteOwnFreelancer(me);
      expect(await setFreelancerPaused(admin, me, true, "Scam.")).toEqual({ success: true, changed: true });
    });
  });

  it("a hidden work leaves the profile and comes back", async () => {
    const me = await newFreelancer();
    await liveService(me);
    const id = crypto.randomUUID();
    await saveOwnWork(me, id, { title: "Store launch", link: "", description: "", coverPath: imageOf(me), imagePaths: [] });
    expect(await setFreelancerWorkHidden(admin, id, true)).toEqual({ success: true, changed: true });
    expect((await getFreelancerProfile(me))!.works).toEqual([]);
    expect(await listOwnWorks(me)).toMatchObject([{ id, hidden: true }]);
    expect(await setFreelancerWorkHidden(admin, id, true)).toEqual({ success: true, changed: false });
    expect(await setFreelancerWorkHidden(admin, id, false)).toEqual({ success: true, changed: true });
    expect((await getFreelancerProfile(me))!.works).toHaveLength(1);
    expect((await audit(id)).map((row) => row.action)).toEqual(["hide_freelancer_work", "unhide_freelancer_work"]);
  });

  describe("ratings", () => {
    it("hiding one changes the score, showing it restores the score", async () => {
      const me = await newFreelancer();
      const id = await liveService(me, { ratingCount: 2, ratingSum: 6 });
      await rate(id, await newSeller(), 5);
      const bad = await rate(id, await newSeller({ name: "Rival" }), 1, "Fake");
      expect(await setFreelancerRatingHidden(admin, bad, true, "")).toEqual({ success: false, error: "reason_required" });
      expect(await setFreelancerRatingHidden(admin, bad, true, "Fake account.")).toEqual({ success: true, changed: true });
      expect(await serviceRow(id)).toMatchObject({ ratingCount: 1, ratingSum: 5, ratingScore: "3.7500" });
      expect(await setFreelancerRatingHidden(admin, bad, false)).toEqual({ success: true, changed: true });
      expect(await serviceRow(id)).toMatchObject({ ratingCount: 2, ratingSum: 6, ratingScore: "3.3571" });
      expect((await audit(bad)).map((row) => row.action)).toEqual(["hide_freelancer_rating", "unhide_freelancer_rating"]);
    });

    it("hiding one leaves the others alone", async () => {
      const id = await liveService(await newFreelancer());
      const mine = await rate(id, await newSeller(), 4);
      const other = await rate(id, await newSeller(), 3);
      await setFreelancerRatingHidden(admin, mine, true, "Fake account.");
      const [row] = await db.select().from(freelancerRatings).where(eq(freelancerRatings.id, other));
      expect(row).toMatchObject({ hiddenAt: null, hiddenBy: null });
    });

    it("lists them newest first, by stars, with what makes a fake stand out", async () => {
      const me = await newFreelancer({ name: "Rated Freelancer" });
      const id = await liveService(me, { title: "Rated service here" });
      const seller = await newSeller({ name: "Nour Shop" });
      const mine = await rate(id, seller, 2, "Slow");
      await rate(id, await newSeller(), 5);
      const { rows, total } = await listFreelancerRatingsAdmin({ stars: 2, page: 1 });
      expect(total).toBeGreaterThanOrEqual(1);
      expect(rows.every((row) => row.stars === 2)).toBe(true);
      expect(rows.find((row) => row.id === mine)).toMatchObject({
        comment: "Slow",
        from: "Nour Shop",
        report: null,
        seller: { id: seller.id, name: "Nour Shop", orders: 0 },
        about: "Rated service here",
        freelancer: { id: me, name: "Rated Freelancer" },
        hiddenAt: null,
      });
    });
  });

  it("keeps or hides a review its freelancer reported, once", async () => {
    const me = await newFreelancer({ name: "Reporting One" });
    const id = await liveService(me);
    const [kept, hidden] = [await rate(id, await newSeller(), 1, "Rude"), await rate(id, await newSeller(), 1, "Fake")];
    const open = async () => (await listFreelancerRatingsAdmin({ stars: 1, page: 1 })).rows.filter((row) => row.freelancer.id === me && row.report).map((row) => row.id);
    expect(await keepFreelancerRating(admin, kept)).toEqual({ success: false, error: "changed" });
    for (const review of [kept, hidden]) expect(await reportTalentReview(me, review, "Never my client")).toEqual({ success: true });
    expect((await open()).sort()).toEqual([kept, hidden].sort());
    expect(await keepFreelancerRating(me, kept)).toEqual({ success: false, error: "not_admin" });
    expect(await keepFreelancerRating(admin, kept)).toEqual({ success: true });
    expect(await keepFreelancerRating(admin, kept)).toEqual({ success: false, error: "changed" });
    await setFreelancerRatingHidden(admin, hidden, true, "Fake account.");
    expect(await open()).toEqual([]);
    // Showing it again doesn't open the answered report.
    await setFreelancerRatingHidden(admin, hidden, false);
    expect(await open()).toEqual([]);
    expect((await audit(kept)).map((row) => row.action)).toEqual(["keep_freelancer_rating"]);
  });

  describe("reports", () => {
    it("lists the open ones oldest first and resolves each once", async () => {
      const me = await newFreelancer({ name: "Reported One" });
      const first = await newSeller({ name: "First Seller" });
      const second = await newSeller({ name: "Second Seller" });
      const serviceId = await liveService(me, { title: "Reported service" });
      const [late] = await db.insert(freelancerReports).values({ sellerId: second.id, freelancerId: me, reason: "No answer" }).returning({ id: freelancerReports.id });
      const [early] = await db
        .insert(freelancerReports)
        .values({ sellerId: first.id, freelancerId: me, serviceId, reason: "Took money", createdAt: "2020-01-01 00:00:00+00" })
        .returning({ id: freelancerReports.id });
      const mine = async (status: "open" | "resolved") => (await listFreelancerReports(status)).filter((row) => row.freelancer.id === me);
      expect((await mine("open")).map((row) => [row.id, row.seller.name, row.service?.title ?? null])).toEqual([
        [early!.id, "First Seller", "Reported service"],
        [late!.id, "Second Seller", null],
      ]);
      expect((await listTodoForAdmin("freelancer_report", 500)).find((item) => item.id === early!.id)).toMatchObject({ sellerId: first.id, data: { freelancer: "Reported One" } });

      expect(await resolveFreelancerReport(admin, early!.id)).toEqual({ success: true, changed: true });
      expect(await resolveFreelancerReport(admin, early!.id)).toEqual({ success: true, changed: false });
      expect((await mine("open")).map((row) => row.id)).toEqual([late!.id]);
      expect((await mine("resolved")).map((row) => row.id)).toEqual([early!.id]);
      expect(await audit(early!.id)).toHaveLength(1);
    });
  });

  describe("the freelancers list", () => {
    it("finds them by name, login email and any way of writing the number", async () => {
      const name = `Zed ${crypto.randomUUID().slice(0, 8)}`;
      const me = await newFreelancer({ name });
      const number = `+2010${String(Date.now()).slice(-8)}`;
      await db.execute(sql`UPDATE freelancers SET whatsapp = ${number} WHERE user_id = ${me}`);
      const find = async (q: string) => (await listFreelancersAdmin({ q, status: "all", page: 1 })).rows.map((row) => row.id);
      expect(await find(name.toLowerCase())).toEqual([me]);
      expect(await find(`qa-${me}@example.test`)).toEqual([me]);
      expect(await find(number.replace("+2", "").replace(/^(\d{3})(\d{4})/, "$1 $2 "))).toEqual([me]);
      expect(await find("%")).not.toContain(me);
    });

    it("shows services, works, the seller account and the pause", async () => {
      const name = `Ann ${crypto.randomUUID().slice(0, 8)}`;
      const me = await newFreelancer({ name });
      const id = await liveService(me, { title: "One live service", ratingCount: 2, ratingSum: 9 });
      const workId = crypto.randomUUID();
      await saveOwnWork(me, workId, { title: "Store launch", link: "", description: "", coverPath: imageOf(me), imagePaths: [] });
      const only = async (status: "all" | "active" | "paused") => (await listFreelancersAdmin({ q: name, status, page: 1 })).rows;
      expect(await only("all")).toMatchObject([
        { id: me, email: `qa-${me}@example.test`, status: "active", seller: null, services: [{ id, title: "One live service", state: "live", ratingCount: 2 }], works: [{ id: workId, hidden: false }] },
      ]);
      await setFreelancerPaused(admin, me, true, "Spam.");
      expect(await only("active")).toEqual([]);
      expect(await only("paused")).toMatchObject([{ id: me, pausedBy: "admin", pauseReason: "Spam." }]);
      await deleteOwnFreelancer(me);
      expect(await only("all")).toEqual([]);
    });
  });
});
