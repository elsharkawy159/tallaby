import { randomUUID } from "node:crypto";
import { count, db, eq, freelancerRatings, freelancers, talentConversations, talentFiles, talentJobs, talentMessages, talentProjects, talentQuotes, talentServiceRequests, talentSettings, users } from "@workspace/db";
import { beforeAll, describe, expect, it } from "vitest";
import { setFreelancerRatingHidden } from "../admin/freelancers-admin.server";
import { getTalentNumbers, listTalentProjectsAdmin } from "../admin/talent-projects-admin.server";
import { listTalentNotifications } from "./bell.server";
import { getTalentChat, sendTalentMessage, setChatBlocked } from "./chat.server";
import { decideTalentQuote, endTalentRequest, listWaitingDeals, requestTalentService, sendTalentQuote, withdrawTalentQuote } from "./deals.server";
import type { ProjectStatus, TalentQuoteInput, TalentRequestInput } from "./deals.lib";
import { openTalentFile } from "./files.server";
import { liveService, newAdmin, newFreelancer, newPerson, serviceRow } from "./freelancers.fixtures";
import { deleteTalentClient, getHiringSummary, saveTalentClient } from "./hiring.server";
import { addDays, talentToday } from "./jobs.lib";
import { saveTalentJob } from "./jobs.server";
import { deleteOwnFreelancer } from "./own.server";
import { getTalentProject, listTalentProjects, moveTalentProject } from "./projects.server";
import { decideTalentProposal, sendTalentProposal } from "./proposals.server";
import { replyToTalentReview, reportTalentReview, saveTalentReview } from "./reviews.server";
import { getFreelancerProfile, getFreelancerService } from "./seller.server";

/** Requests, quotes, projects and reviews (0231, F-189f) against a real database. */

async function newClient(name = "Nour"): Promise<string> {
  const id = await newPerson();
  await saveTalentClient(id, { displayName: name });
  return id;
}
const request = (serviceId: string, change: Partial<TalentRequestInput> = {}): TalentRequestInput => ({ id: randomUUID(), serviceId, details: "Ads for my shoe store for one month.", budget: "3000", currency: "EGP", fileIds: [], ...change });
const quote = (conversationId: string, change: Partial<TalentQuoteInput> = {}): TalentQuoteInput => ({ id: randomUUID(), conversationId, requestId: null, title: "Ads for a month", details: "Three campaigns and a report every week.", price: "2500", currency: "EGP", deliveryDays: 30, validUntil: null, fileIds: [], ...change });
async function asked(client: string, serviceId: string): Promise<{ chat: string; id: string }> {
  const sent = request(serviceId);
  const result = await requestTalentService(client, sent);
  if (!result.success) throw new Error(result.error);
  const [row] = await db.select({ id: talentServiceRequests.id }).from(talentServiceRequests).where(eq(talentServiceRequests.messageId, sent.id));
  return { chat: result.conversationId, id: row!.id };
}
async function quoted(freelancer: string, chat: string, change: Partial<TalentQuoteInput> = {}): Promise<string> {
  const sent = quote(chat, change);
  const result = await sendTalentQuote(freelancer, sent);
  if (!result.success) throw new Error(result.error);
  return (await db.select({ id: talentQuotes.id }).from(talentQuotes).where(eq(talentQuotes.messageId, sent.id)))[0]!.id;
}
async function agreed(client: string, freelancer: string, serviceId?: string): Promise<string> {
  const { chat, id } = await asked(client, serviceId ?? (await liveService(freelancer)));
  const result = await decideTalentQuote(client, await quoted(freelancer, chat, { requestId: id }), true);
  if (!result.success) throw new Error(result.error);
  return result.projectId!;
}
const move = (who: string, id: string, to: ProjectStatus, note = "", fileIds: string[] = []) => moveTalentProject(who, id, { to, note, fileIds });
async function finished(client: string, freelancer: string, serviceId?: string): Promise<string> {
  const id = await agreed(client, freelancer, serviceId);
  await move(freelancer, id, "in_progress");
  await move(freelancer, id, "delivered", "All done");
  const done = await move(client, id, "completed");
  if (!done.success) throw new Error(done.error);
  return id;
}
const projectStatus = async (id: string) => (await db.select({ status: talentProjects.status }).from(talentProjects).where(eq(talentProjects.id, id)))[0]?.status;
const quoteStatus = async (id: string) => (await db.select({ status: talentQuotes.status }).from(talentQuotes).where(eq(talentQuotes.id, id)))[0]?.status;
const bells = async (id: string) => (await listTalentNotifications(id)).map(({ type }) => type);

describe.skipIf(!process.env.TEST_DATABASE_URL)("deals", { timeout: 60_000 }, () => {
  let client: string;
  let mona: string;
  let stranger: string;
  beforeAll(async () => {
    [client, mona, stranger] = await Promise.all([newClient(), newFreelancer({ name: "Mona" }), newClient("Stranger")]);
  });

  describe("requests", () => {
    it("reaches the freelancer as a card in the chat, once however often it is sent", async () => {
      const service = await liveService(mona);
      const sent = request(service);
      const results = await Promise.all([requestTalentService(client, sent), requestTalentService(client, sent)]);
      expect(results.every(({ success }) => success)).toBe(true);
      const chat = results[0]!.success ? results[0]!.conversationId : "";
      const seen = await getTalentChat(mona, chat);
      expect(seen!.cards).toMatchObject([{ kind: "request", messageId: sent.id, mine: false, title: "Meta ads for your store", budget: "3000.00", status: "open", quoted: false }]);
      expect(seen!.messages.at(-1)).toMatchObject({ id: sent.id, body: sent.details });
      expect(await requestTalentService(client, request(service))).toMatchObject({ error: "already_requested" });
      expect(await bells(mona)).toContain("request_received");
      expect(await listWaitingDeals(mona)).toMatchObject([{ kind: "request", mine: true, person: "Nour" }]);
      expect(await listWaitingDeals(client)).toMatchObject([{ kind: "request", mine: false, person: "Mona" }]);
      expect(await listWaitingDeals(stranger)).toEqual([]);
    });

    it("needs a client name, a service that shows, and clean text", async () => {
      const service = await liveService(mona);
      expect(await requestTalentService(await newPerson(), request(service))).toMatchObject({ error: "client_needed" });
      expect(await requestTalentService(client, request(await liveService(mona, { isVisible: false })))).toMatchObject({ success: false });
      expect(await requestTalentService(client, request(service, { details: "Call me on 01012345678 today" }))).toMatchObject({ error: "text_blocked", problem: { field: "message" } });
      const [row] = await db.select({ count: count() }).from(talentServiceRequests).where(eq(talentServiceRequests.serviceId, service));
      expect(row!.count).toBe(0);
    });

    it("is ended by its two people only, and a declined one can be asked again", async () => {
      const service = await liveService(mona);
      const { id, chat } = await asked(client, service);
      const offer = await quoted(mona, chat, { requestId: id });
      expect(await endTalentRequest(stranger, id)).toMatchObject({ error: "not_found" });
      expect(await endTalentRequest(mona, id)).toMatchObject({ success: true });
      expect(await quoteStatus(offer)).toBe("withdrawn");
      expect(await endTalentRequest(client, id)).toMatchObject({ error: "deal_changed" });
      expect(await bells(client)).toContain("request_declined");
      expect(await requestTalentService(client, request(service))).toMatchObject({ success: true });
    });
  });

  describe("quotes", () => {
    it("only the freelancer sends one, and its title is checked too", async () => {
      const { chat, id } = await asked(client, await liveService(mona));
      expect(await sendTalentQuote(client, quote(chat))).toMatchObject({ success: false });
      expect(await sendTalentQuote(stranger, quote(chat))).toMatchObject({ error: "not_found" });
      expect(await sendTalentQuote(mona, quote(chat, { title: "Call 01012345678" }))).toMatchObject({ error: "text_blocked", problem: { field: "title" } });
      expect(await sendTalentQuote(mona, quote(chat, { validUntil: addDays(talentToday(), -1) }))).toMatchObject({ error: "invalid_input" });
      // Someone else's request.
      const other = await asked(stranger, await liveService(mona));
      expect(await sendTalentQuote(mona, quote(chat, { requestId: other.id }))).toMatchObject({ error: "deal_changed" });
      const first = await quoted(mona, chat, { requestId: id });
      const second = await quoted(mona, chat, { requestId: id, price: "2000" });
      expect([await quoteStatus(first), await quoteStatus(second)]).toEqual(["withdrawn", "sent"]);
      expect((await getTalentChat(client, chat))!.cards.find((card) => card.id === id)).toMatchObject({ status: "open", quoted: true });
    });

    it("accepting makes one project, however many times it is pressed", async () => {
      const service = await liveService(mona);
      const { chat, id } = await asked(client, service);
      const offer = await quoted(mona, chat, { requestId: id });
      for (const who of [mona, stranger]) expect(await decideTalentQuote(who, offer, true)).toMatchObject({ error: "not_found" });
      const results = await Promise.all([1, 2, 3].map(() => decideTalentQuote(client, offer, true)));
      expect(results.filter(({ success }) => success)).toHaveLength(1);
      const made = await db.select().from(talentProjects).where(eq(talentProjects.quoteId, offer));
      expect(made).toMatchObject([{ clientId: client, freelancerId: mona, serviceId: service, title: "Ads for a month", description: "Three campaigns and a report every week.", price: "2500.00", status: "pending", dueOn: addDays(talentToday(), 30) }]);
      const seen = await getTalentChat(client, chat);
      expect(seen!.cards.find((card) => card.id === offer)).toMatchObject({ status: "accepted", projectId: made[0]!.id });
      expect(seen!.cards.find((card) => card.id === id)).toMatchObject({ status: "accepted" });
      expect(seen!.deal).toBe(true);
      expect(await withdrawTalentQuote(mona, offer)).toMatchObject({ error: "deal_changed" });
    });

    it("can't be accepted late, after a block, or from a suspended freelancer", async () => {
      const karim = await newFreelancer({ name: "Karim" });
      const { chat } = await asked(client, await liveService(karim));
      const offer = await quoted(karim, chat, { validUntil: talentToday() });
      await db.update(talentQuotes).set({ validUntil: addDays(talentToday(), -1) }).where(eq(talentQuotes.id, offer));
      expect(await decideTalentQuote(client, offer, true)).toMatchObject({ error: "offer_ended" });
      const next = await quoted(karim, chat);
      await setChatBlocked(client, chat, true);
      expect(await decideTalentQuote(client, next, true)).toMatchObject({ error: "chat_blocked" });
      await setChatBlocked(client, chat, false);
      await db.update(users).set({ isSuspended: true }).where(eq(users.id, karim));
      expect(await decideTalentQuote(client, next, true)).toMatchObject({ error: "not_found" });
      expect(await decideTalentQuote(client, next, false)).toMatchObject({ success: true, projectId: null });
      expect(await db.$count(talentProjects, eq(talentProjects.freelancerId, karim))).toBe(0);
    });
  });

  describe("projects", () => {
    it("go from start to delivery, changes and the client's confirmation", async () => {
      const id = await agreed(client, mona);
      expect(await getTalentProject(stranger, id)).toBeNull();
      expect(await move(stranger, id, "cancelled")).toMatchObject({ error: "not_found" });
      expect(await move(client, id, "in_progress")).toMatchObject({ error: "project_changed" });
      expect(await move(mona, id, "in_progress")).toMatchObject({ success: true });
      const [file] = await db.insert(talentFiles).values({ ownerId: mona, path: `${mona}/${randomUUID()}.pdf`, name: "work.pdf", type: "application/pdf", size: 10, checkedAt: new Date().toISOString() }).returning({ id: talentFiles.id });
      expect(await move(mona, id, "delivered", "First version", [file!.id])).toMatchObject({ success: true });
      expect(await move(mona, id, "cancelled")).toMatchObject({ error: "project_changed" });
      expect(await openTalentFile(stranger, file!.id)).toBeNull();
      // Contact details are fine by now, bad words never.
      await db.update(talentSettings).set({ blockedWords: ["zzbad"] });
      expect(await move(client, id, "revision_requested", "zzbad work")).toMatchObject({ error: "text_blocked", problem: { field: "note" } });
      expect(await move(client, id, "revision_requested", "Bigger logo, call 01012345678")).toMatchObject({ success: true });
      await db.update(talentSettings).set({ blockedWords: [] });
      expect(await move(mona, id, "delivered", "Second version")).toMatchObject({ success: true });
      const results = await Promise.all([move(client, id, "completed"), move(client, id, "completed")]);
      expect(results.filter(({ success }) => success)).toHaveLength(1);
      const project = await getTalentProject(client, id);
      expect(project).toMatchObject({ status: "completed", side: "hire", person: { name: "Mona" }, review: null });
      expect(project!.events.map(({ kind }) => kind)).toEqual(["completed", "delivered", "revision_requested", "delivered", "started", "created"]);
      expect(project!.events[3]!.files).toMatchObject([{ name: "work.pdf" }]);
      expect((await listTalentProjects(client)).find((row) => row.id === id)).toMatchObject({ toReview: true, person: "Mona" });
      expect((await listTalentProjects(mona)).find((row) => row.id === id)).toMatchObject({ toReview: false, person: "Nour", side: "work" });
    });

    it("an accepted proposal makes one too, and the job ends with it", async () => {
      const job = randomUUID();
      await saveTalentJob(client, job, { title: "Product photos for a store", category: "product_photos", description: "Ten products on a white background, delivered as files ready for the store.", skills: [], budgetType: "open", budgetMin: null, budgetMax: null, currency: "EGP", durationDays: null, experience: "any", workPlace: "remote", city: "", applyUntil: addDays(talentToday(), 10), whatsapp: null, storeId: null, fileIds: [] }, true);
      const sent = await sendTalentProposal(mona, job, { letter: "I shot products for three stores and can start this week.", price: "1400", currency: "EGP", deliveryDays: 5, milestones: [], validUntil: null, fileIds: [] });
      const accepted = await decideTalentProposal(client, sent.success ? sent.proposalId : "", true);
      const id = accepted.success ? accepted.projectId! : "";
      expect(await getTalentProject(mona, id)).toMatchObject({ title: "Product photos for a store", price: "1400.00", dueOn: addDays(talentToday(), 5) });
      expect((await listTalentNotifications(mona)).find(({ type }) => type === "proposal_accepted")!.data.ref).toBe(id);
      const jobStatus = async () => (await db.select({ status: talentJobs.status }).from(talentJobs).where(eq(talentJobs.id, job)))[0]!.status;
      expect(await jobStatus()).toBe("in_progress");
      await move(mona, id, "in_progress");
      await move(client, id, "completed");
      expect(await jobStatus()).toBe("completed");
    });

    it("contact details close again when the only project is cancelled", async () => {
      const [buyer, omar] = [await newClient("Sara"), await newFreelancer({ name: "Omar" })];
      const id = await agreed(buyer, omar);
      const [chat] = await db.select({ id: talentConversations.id }).from(talentConversations).innerJoin(talentMessages, eq(talentMessages.conversationId, talentConversations.id)).where(eq(talentMessages.senderId, omar));
      const say = () => sendTalentMessage(omar, { id: randomUUID(), conversationId: chat!.id, about: null, body: "My number is 01012345678", fileIds: [] });
      expect(await say()).toMatchObject({ success: true });
      await move(buyer, id, "cancelled");
      expect(await say()).toMatchObject({ error: "text_blocked" });
    });

    it("leaving a side ends what waits and what isn't delivered", async () => {
      const [buyer, omar] = [await newClient("Leaving"), await newFreelancer({ name: "Leaving too" })];
      const [open, delivered] = [await agreed(buyer, mona), await agreed(buyer, mona)];
      await move(mona, delivered, "in_progress");
      await move(mona, delivered, "delivered", "Done");
      const waiting = await asked(buyer, await liveService(omar));
      const offer = await quoted(omar, waiting.chat);
      const theirs = await agreed(client, omar);
      await deleteOwnFreelancer(omar);
      expect([await quoteStatus(offer), await projectStatus(theirs)]).toEqual(["withdrawn", "cancelled"]);
      expect((await db.select().from(talentServiceRequests).where(eq(talentServiceRequests.id, waiting.id)))[0]!.status).toBe("declined");
      await deleteTalentClient(buyer);
      expect([await projectStatus(open), await projectStatus(delivered)]).toEqual(["cancelled", "delivered"]);
      expect(await getTalentProject(mona, open)).toMatchObject({ person: { name: null } });
    });
  });

  describe("what the seller dashboard and Admin read", () => {
    it("a client's summary is their own hiring only", async () => {
      const [buyer, lina] = [await newClient("Hoda"), await newFreelancer({ name: "Lina" })];
      expect(await getHiringSummary(buyer)).toEqual({ started: true, jobs: 0, offers: 0, projects: 0, delivered: 0, unread: 0 });
      const id = await agreed(buyer, lina);
      await move(lina, id, "in_progress");
      await move(lina, id, "delivered", "Done");
      const summary = await getHiringSummary(buyer);
      expect(summary).toMatchObject({ projects: 1, delivered: 1, unread: 1 });
      expect(await getHiringSummary(lina)).toMatchObject({ started: false, projects: 0, delivered: 0 });
      await move(buyer, id, "completed");
      expect(await getHiringSummary(buyer)).toMatchObject({ projects: 0, delivered: 0 });
    });

    it("Admin finds a project by its people, and sees when it is late", async () => {
      const [buyer, lina] = [await newClient("Hoda Admin_1"), await newFreelancer({ name: "Lina" })];
      const id = await agreed(buyer, lina);
      const find = (view: "open" | "completed" | "cancelled", q = "admin_1") => listTalentProjectsAdmin({ q, view, page: 1 });
      expect(await find("open")).toMatchObject({ total: 1, rows: [{ id, client: "Hoda Admin_1", freelancer: "Lina", from: "quote", price: "2500.00", status: "pending", late: false }] });
      expect((await find("open", "admin%1")).total).toBe(0);
      await db.update(talentProjects).set({ dueOn: addDays(talentToday(), -1) }).where(eq(talentProjects.id, id));
      expect((await find("open")).rows[0]!.late).toBe(true);
      await move(buyer, id, "cancelled");
      expect((await find("open")).total).toBe(0);
      expect((await find("cancelled")).rows[0]).toMatchObject({ id, late: false });
    });

    it("the numbers follow what happened, now and in the last 30 days", async () => {
      const before = await getTalentNumbers();
      const id = await finished(await newClient("Hoda"), await newFreelancer({ name: "Lina" }));
      const after = await getTalentNumbers();
      for (const key of ["freelancers", "clients", "conversations", "requests", "quotes", "acceptedQuotes", "projects", "completedProjects"] as const)
        expect([key, after.counts[key].total - before.counts[key].total, after.counts[key].recent - before.counts[key].recent]).toEqual([key, 1, 1]);
      expect(after.counts.acceptedProposals).toEqual(before.counts.acceptedProposals);
      expect(after.now).toEqual({ ...before.now, liveServices: before.now.liveServices + 1 });
      await db.update(talentProjects).set({ completedAt: "2026-01-01T00:00:00Z" }).where(eq(talentProjects.id, id));
      const old = (await getTalentNumbers()).counts.completedProjects;
      expect(old).toEqual({ total: after.counts.completedProjects.total, recent: after.counts.completedProjects.recent - 1 });
    });
  });

  describe("reviews", () => {
    it("come from the client of a completed project only, once, and count everywhere", async () => {
      const lina = await newFreelancer({ name: "Lina" });
      const service = await liveService(lina);
      const open = await agreed(client, lina, service);
      expect(await saveTalentReview(client, open, { stars: 5, comment: "" })).toMatchObject({ error: "not_found" });
      await move(client, open, "cancelled");
      const id = await finished(client, lina, service);
      for (const who of [lina, stranger]) expect(await saveTalentReview(who, id, { stars: 5, comment: "" })).toMatchObject({ error: "not_found" });
      expect(await saveTalentReview(client, id, { stars: 5, comment: "Call 01012345678" })).toMatchObject({ error: "text_blocked" });
      await Promise.all([saveTalentReview(client, id, { stars: 2, comment: "" }), saveTalentReview(client, id, { stars: 2, comment: "" })]);
      expect(await saveTalentReview(client, id, { stars: 4, comment: "Good work" })).toMatchObject({ success: true });
      expect(await db.$count(freelancerRatings, eq(freelancerRatings.projectId, id))).toBe(1);
      expect(await serviceRow(service)).toMatchObject({ ratingCount: 1, ratingSum: 4 });
      expect(await getFreelancerProfile(lina)).toMatchObject({ ratingCount: 1, ratingAverage: 4, completedProjects: 1, ratings: [{ stars: 4, name: "Nour", comment: "Good work", about: "Ads for a month" }] });
      expect((await getFreelancerService(service))!.ratings).toMatchObject([{ name: "Nour", stars: 4 }]);
    });

    it("the freelancer answers and reports, which ends the client's changes", async () => {
      const lina = await newFreelancer({ name: "Lina" });
      const id = await finished(client, lina);
      const saved = await saveTalentReview(client, id, { stars: 1, comment: "Late" });
      const review = saved.success ? saved.reviewId : "";
      for (const who of [client, mona]) {
        expect(await replyToTalentReview(who, review, "Sorry about that")).toMatchObject({ error: "not_found" });
        expect(await reportTalentReview(who, review, "Not true")).toMatchObject({ error: "not_found" });
      }
      expect(await replyToTalentReview(lina, review, "Write to me@example.com")).toMatchObject({ error: "text_blocked" });
      expect(await replyToTalentReview(lina, review, "Sorry about that")).toEqual({ success: true });
      expect(await saveTalentReview(client, id, { stars: 5, comment: "" })).toMatchObject({ error: "review_answered" });
      expect(await reportTalentReview(lina, review, "Not true")).toEqual({ success: true });
      expect(await getTalentProject(client, id)).toMatchObject({ review: { reply: "Sorry about that", reported: true } });
      expect(await bells(client)).toContain("review_answered");
    });

    it("can't be written or answered from a suspended account", async () => {
      const [buyer, lina] = [await newClient("Salma"), await newFreelancer({ name: "Lina" })];
      const id = await finished(buyer, lina);
      const suspend = (who: string, isSuspended: boolean) => db.update(users).set({ isSuspended }).where(eq(users.id, who));
      await suspend(buyer, true);
      expect(await saveTalentReview(buyer, id, { stars: 1, comment: "" })).toMatchObject({ error: "not_found" });
      await suspend(buyer, false);
      const saved = await saveTalentReview(buyer, id, { stars: 1, comment: "" });
      await suspend(lina, true);
      expect(await replyToTalentReview(lina, saved.success ? saved.reviewId : "", "Sorry")).toMatchObject({ error: "not_found" });
    });

    it("one Admin hid stays hidden, and stops counting for a project without a service", async () => {
      const [lina, admin] = [await newFreelancer({ name: "Lina" }), await newAdmin()];
      const id = await finished(client, lina);
      await db.update(freelancerRatings).set({ serviceId: null }).where(eq(freelancerRatings.projectId, id));
      const saved = await saveTalentReview(client, id, { stars: 1, comment: "" });
      expect(await setFreelancerRatingHidden(admin, saved.success ? saved.reviewId : "", true, "Not true.")).toMatchObject({ success: true });
      expect((await db.select().from(freelancers).where(eq(freelancers.userId, lina)))[0]).toMatchObject({ ratingCount: 0, ratingSum: 0 });
      expect(await saveTalentReview(client, id, { stars: 5, comment: "" })).toMatchObject({ error: "rating_hidden" });
    });
  });
});
