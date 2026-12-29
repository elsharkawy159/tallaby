import { and, db, eq, freelancers, sellers, sql, talentBlockedTexts, talentInvitations, talentJobs, talentProposals, talentSettings, users } from "@workspace/db";
import { randomUUID } from "node:crypto";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { decideTalentReview, liftTalentPause, listTalentJobsAdmin, listTalentPauses, listTalentReviews, removeTalentJob } from "../admin/talent-jobs-admin.server";
import { askTalentReview, lastBlocked, talentPausedUntil } from "./blocked.server";
import { newAdmin, newFreelancer, newPerson, newSeller } from "./freelancers.fixtures";
import { deleteTalentClient, saveTalentClient } from "./hiring.server";
import { addDays, talentToday, type TalentJobInput, type TalentProposalInput } from "./jobs.lib";
import { getJobViewer, getOwnJob, getPublicJob, inviteFreelancer, listInvitedJobs, listJobsToInvite, listOpenJobs, listOwnJobs, listPublicJobPages, openJobWhatsapp, saveTalentJob, setTalentJobStatus } from "./jobs.server";
import { deleteOwnFreelancer } from "./own.server";
import { decideTalentProposal, getOwnProposal, listJobProposals, listOwnProposals, openDealWhatsapp, sendTalentProposal, shortlistTalentProposal, withdrawTalentProposal } from "./proposals.server";

/** Jobs and proposals (0229, F-189d) against a real database: who sees what, the limits and the races. */

const BLOCKED = "I shot products for three stores. Call me on 01012345678 today.";
const jobInput = (change: Partial<TalentJobInput> = {}): TalentJobInput => ({
  title: "Product photos for a store",
  category: "product_photos",
  description: "Ten products on a white background, delivered as files ready for the store.",
  skills: [],
  budgetType: "fixed",
  budgetMin: "1500",
  budgetMax: null,
  currency: "EGP",
  durationDays: 7,
  experience: "any",
  workPlace: "remote",
  city: "",
  applyUntil: addDays(talentToday(), 10),
  whatsapp: null,
  storeId: null,
  ...change,
});
const offer = (change: Partial<TalentProposalInput> = {}): TalentProposalInput => ({ letter: "I shot products for three stores and can start this week.", price: "1400", currency: "EGP", deliveryDays: 5, milestones: [], validUntil: null, ...change });

async function newClient(): Promise<string> {
  const id = await newPerson();
  await saveTalentClient(id, { displayName: "Nour" });
  return id;
}
async function openJob(client: string, change: Partial<TalentJobInput> = {}): Promise<{ id: string; slug: string }> {
  const id = randomUUID();
  const saved = await saveTalentJob(client, id, jobInput(change), true);
  if (!saved.success) throw new Error(saved.error);
  return { id, slug: `x-${saved.shortId}` };
}
async function sent(freelancer: string, jobId: string, change: Partial<TalentProposalInput> = {}): Promise<string> {
  const result = await sendTalentProposal(freelancer, jobId, offer(change));
  if (!result.success) throw new Error(result.error);
  return result.proposalId;
}
const statusOf = async (id: string) => (await db.select({ status: talentProposals.status }).from(talentProposals).where(eq(talentProposals.id, id)))[0]?.status;
const jobStatus = async (id: string) => (await db.select({ status: talentJobs.status }).from(talentJobs).where(eq(talentJobs.id, id)))[0]?.status;
const settings = (set: Partial<typeof talentSettings.$inferInsert>) => db.update(talentSettings).set(set);

describe.skipIf(!process.env.TEST_DATABASE_URL)("jobs and proposals", () => {
  let client: string;
  let mona: string;
  beforeAll(async () => {
    [client, mona] = await Promise.all([newClient(), newFreelancer({ name: "Mona" })]);
  });
  afterEach(() => settings({ maxProposalsPerDay: 10, maxOpenJobs: 5, maxBlockedPerDay: 5 }));

  describe("posting a job", () => {
    it("goes live at once, and a draft stays private", async () => {
      const id = randomUUID();
      const draft = await saveTalentJob(client, id, jobInput(), false);
      expect(draft).toMatchObject({ success: true, status: "draft" });
      const slug = `anything-${(draft as { shortId: string }).shortId}`;
      expect(await getPublicJob(slug)).toBeNull();
      expect(await saveTalentJob(client, id, jobInput(), true)).toMatchObject({ success: true, status: "open" });
      expect(await getPublicJob(slug)).toMatchObject({ id, client: "Nour", proposals: 0 });
      expect((await listPublicJobPages()).some(({ shortId }) => slug.endsWith(shortId))).toBe(true);
      await setTalentJobStatus(client, id, "closed");
      expect(await getPublicJob(slug)).toBeNull();
    });

    it("never says how to reach the client", async () => {
      const job = await openJob(client, { whatsapp: "01098765432" });
      expect(JSON.stringify([await getPublicJob(job.slug), await listOpenJobs({ q: "", category: null, sort: "new", page: 1 }), await getJobViewer(mona, job.id)])).not.toContain("1098765432");
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("belongs to its client: others can't read, edit, move or take it over", async () => {
      const [job, other] = [await openJob(client), await newClient()];
      expect(await getOwnJob(other, job.id)).toBeNull();
      expect(await saveTalentJob(other, job.id, jobInput(), true)).toMatchObject({ error: "not_found" });
      expect(await setTalentJobStatus(other, job.id, "closed")).toMatchObject({ error: "not_found" });
      expect(await inviteFreelancer(other, job.id, mona)).toMatchObject({ error: "not_found" });
      expect(await listJobProposals(other, job.id)).toEqual([]);
      expect(await jobStatus(job.id)).toBe("open");
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("needs a client account and takes only the client's own store", async () => {
      expect(await saveTalentJob(await newPerson(), randomUUID(), jobInput(), true)).toMatchObject({ error: "not_found" });
      const [mine, theirs] = [await newSeller(), await newSeller()];
      await saveTalentClient(mine.id, { displayName: "Seller" });
      expect(await saveTalentJob(mine.id, randomUUID(), jobInput({ storeId: theirs.storeId }), true)).toMatchObject({ error: "invalid_input" });
      const job = await openJob(mine.id, { storeId: mine.storeId });
      // The database refuses it too.
      await expect(db.update(talentJobs).set({ storeId: theirs.storeId }).where(eq(talentJobs.id, job.id))).rejects.toThrow();
    });

    it("keeps a refused text, and holds an edit of a live job back", async () => {
      const person = await newClient();
      const id = randomUUID();
      const phone = { description: "Ten products on a white background. Call 01012345678 for the details." };
      expect(await saveTalentJob(person, id, jobInput(phone), true)).toMatchObject({ error: "text_blocked", problem: { field: "description", kind: "phone", match: "01012345678" } });
      expect(await getOwnJob(person, id)).toMatchObject({ status: "needs_changes", description: phone.description });
      expect(await saveTalentJob(person, id, jobInput(), true)).toMatchObject({ status: "open" });
      expect(await lastBlocked({ jobId: id })).toBeNull();
      expect(await saveTalentJob(person, id, jobInput(phone), true)).toMatchObject({ error: "text_blocked" });
      expect(await getOwnJob(person, id)).toMatchObject({ status: "open", description: jobInput().description });
    });

    it("holds the open jobs limit under parallel saves", async () => {
      await settings({ maxOpenJobs: 2 });
      const person = await newClient();
      const results = await Promise.all([1, 2, 3, 4].map(() => saveTalentJob(person, randomUUID(), jobInput(), true)));
      expect(results.filter(({ success }) => success)).toHaveLength(2);
      const [open] = await listOwnJobs(person);
      // One that is open already can still be edited.
      expect(await saveTalentJob(person, open!.id, jobInput({ title: "A better title" }), true)).toMatchObject({ success: true });
    });

    it("leaves the site after its last day, and can't open again without a new one", async () => {
      const job = await openJob(client);
      await setTalentJobStatus(client, job.id, "paused");
      await db.update(talentJobs).set({ applyUntil: addDays(talentToday(), -1) }).where(eq(talentJobs.id, job.id));
      expect(await setTalentJobStatus(client, job.id, "open")).toMatchObject({ error: "job_date_passed" });
      await db.update(talentJobs).set({ status: "open" }).where(eq(talentJobs.id, job.id));
      expect(await getPublicJob(job.slug)).toBeNull();
      expect(await sendTalentProposal(mona, job.id, offer())).toMatchObject({ error: "not_found" });
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("disappears with a suspended client", async () => {
      const person = await newClient();
      const job = await openJob(person);
      await db.update(users).set({ isSuspended: true }).where(eq(users.id, person));
      expect(await getPublicJob(job.slug)).toBeNull();
    });

    it("is found by word, category, place and level", async () => {
      const word = `zq${randomUUID().slice(0, 6)}`;
      const job = await openJob(client, { title: `Photos ${word}`, workPlace: "on_site", city: "Cairo", experience: "expert" });
      const find = async (change: object) => (await listOpenJobs({ q: word, category: null, sort: "ending", page: 1, ...change })).jobs.map(({ id }) => id);
      expect(await find({})).toEqual([job.id]);
      expect(await find({ category: "product_photos", place: "on_site", level: "expert" })).toEqual([job.id]);
      expect(await find({ category: "design" })).toEqual([]);
      expect(await find({ place: "remote" })).toEqual([]);
      expect(await find({ level: "beginner" })).toEqual([]);
      await setTalentJobStatus(client, job.id, "closed");
    });
  });

  describe("sending a proposal", () => {
    it("reaches the client at once when it passes", async () => {
      const job = await openJob(client);
      const id = await sent(mona, job.id, { milestones: [{ title: "Photos", amount: "1000" }, { title: "Edits", amount: "400" }] });
      expect(await listJobProposals(client, job.id)).toMatchObject([{ id, status: "submitted", price: "1400.00", freelancer: { name: "Mona" } }]);
      expect(await sendTalentProposal(mona, job.id, offer())).toMatchObject({ error: "already_sent" });
      await setTalentJobStatus(client, job.id, "closed");
      expect(await statusOf(id)).toBe("expired");
    });

    it("is kept from the client when it doesn't pass, until it is fixed", async () => {
      const job = await openJob(client);
      expect(await sendTalentProposal(mona, job.id, offer({ letter: BLOCKED }))).toMatchObject({ error: "text_blocked", problem: { field: "letter", kind: "phone" } });
      expect(await listJobProposals(client, job.id)).toEqual([]);
      expect((await getPublicJob(job.slug))?.proposals).toBe(0);
      const kept = await getOwnProposal(mona, job.id);
      expect(kept).toMatchObject({ status: "needs_changes", letter: BLOCKED });
      expect(await sent(mona, job.id)).toBe(kept!.id);
      expect(await listJobProposals(client, job.id)).toHaveLength(1);
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("checks the steps too, and a number split over them", async () => {
      const job = await openJob(client);
      expect(await sendTalentProposal(mona, job.id, offer({ price: "2", milestones: [{ title: "0101234", amount: "1" }, { title: "5678", amount: "1" }] }))).toMatchObject({ error: "text_blocked", problem: { field: "milestones" } });
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("leaves one when sent twice at once", async () => {
      const job = await openJob(client);
      const results = await Promise.all([1, 2, 3].map(() => sendTalentProposal(mona, job.id, offer())));
      expect(results.filter(({ success }) => success)).toHaveLength(1);
      expect(await listJobProposals(client, job.id)).toHaveLength(1);
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("isn't for your own job, without a photo, or while paused", async () => {
      await saveTalentClient(mona, { displayName: "Mona" });
      const own = await openJob(mona);
      expect(await sendTalentProposal(mona, own.id, offer())).toMatchObject({ error: "own_job" });
      await expect(db.insert(talentProposals).values({ jobId: own.id, clientId: mona, freelancerId: mona, letter: offer().letter, price: "1", deliveryDays: 1, status: "submitted" })).rejects.toThrow();
      const job = await openJob(client);
      expect(await sendTalentProposal(await newFreelancer({ photo: false }), job.id, offer())).toMatchObject({ error: "profile_incomplete" });
      const paused = await newFreelancer();
      await db.update(freelancers).set({ status: "paused", pausedBy: "admin" }).where(eq(freelancers.userId, paused));
      expect(await sendTalentProposal(paused, job.id, offer())).toMatchObject({ error: "paused_by_admin" });
      expect(await sendTalentProposal(await newPerson(), job.id, offer())).toMatchObject({ error: "not_found" });
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("holds the daily limit, withdrawn ones included", async () => {
      await settings({ maxProposalsPerDay: 2 });
      const person = await newFreelancer();
      const jobs = [await openJob(client), await openJob(client), await openJob(client)];
      const first = await sent(person, jobs[0]!.id);
      expect(await withdrawTalentProposal(person, first)).toMatchObject({ success: true });
      const results = await Promise.all([sendTalentProposal(person, jobs[1]!.id, offer()), sendTalentProposal(person, jobs[2]!.id, offer())]);
      expect(results.map((result) => (result.success ? "sent" : result.error)).sort()).toEqual(["daily_limit", "sent"]);
      for (const { id } of jobs) await setTalentJobStatus(client, id, "closed");
    });
  });

  describe("answering", () => {
    it("accepts one of two at once, ends the others and starts the work", async () => {
      const job = await openJob(client);
      const karim = await newFreelancer({ name: "Karim" });
      const late = await newFreelancer({ name: "Late" });
      const offers = [await sent(mona, job.id), await sent(karim, job.id)];
      await sendTalentProposal(late, job.id, offer({ letter: BLOCKED }));
      const results = await Promise.all(offers.map((id) => decideTalentProposal(client, id, true)));
      expect(results.filter(({ success }) => success)).toHaveLength(1);
      expect((await Promise.all(offers.map(statusOf))).sort()).toEqual(["accepted", "expired"]);
      expect((await getOwnProposal(late, job.id))?.status).toBe("expired");
      expect(await jobStatus(job.id)).toBe("in_progress");
      expect(await getPublicJob(job.slug)).toBeNull();
      // Its project ends it, not the job's own buttons.
      expect(await setTalentJobStatus(client, job.id, "cancelled")).toMatchObject({ success: false });
    });

    it("is only the client's to do", async () => {
      const job = await openJob(client);
      const id = await sent(mona, job.id);
      const other = await newClient();
      for (const who of [other, mona]) {
        expect(await decideTalentProposal(who, id, true)).toMatchObject({ error: "not_found" });
        expect(await shortlistTalentProposal(who, id, true)).toMatchObject({ error: "not_found" });
      }
      expect(await withdrawTalentProposal(other, id)).toMatchObject({ error: "not_found" });
      expect(await shortlistTalentProposal(client, id, true)).toMatchObject({ success: true });
      expect(await statusOf(id)).toBe("shortlisted");
      expect(await decideTalentProposal(client, id, false)).toMatchObject({ success: true });
      // A refused offer is an answer.
      expect(await sendTalentProposal(mona, job.id, offer())).toMatchObject({ error: "already_sent" });
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("refuses an offer past its last day or from someone who left", async () => {
      const job = await openJob(client);
      const gone = await newFreelancer();
      const [old, left] = [await sent(mona, job.id), await sent(gone, job.id)];
      await db.update(talentProposals).set({ validUntil: addDays(talentToday(), -1) }).where(eq(talentProposals.id, old));
      expect(await decideTalentProposal(client, old, true)).toMatchObject({ error: "offer_ended" });
      await deleteOwnFreelancer(gone);
      expect(await statusOf(left)).toBe("withdrawn");
      expect((await listJobProposals(client, job.id)).map(({ id }) => id)).toEqual([old]);
      await setTalentJobStatus(client, job.id, "closed");
    });
  });

  describe("WhatsApp", () => {
    it("opens for an active freelancer only while the client keeps it on", async () => {
      const job = await openJob(client, { whatsapp: "01098765432" });
      expect(await getJobViewer(mona, job.id)).toMatchObject({ whatsapp: true, owner: false });
      expect(await openJobWhatsapp(mona, job.id, "Hello")).toMatchObject({ url: "https://wa.me/201098765432?text=Hello" });
      const nobody = await newPerson();
      expect(await getJobViewer(nobody, job.id)).toMatchObject({ whatsapp: false });
      expect(await openJobWhatsapp(nobody, job.id, "")).toMatchObject({ error: "not_found" });
      await saveTalentJob(client, job.id, jobInput(), true);
      expect(await openJobWhatsapp(mona, job.id, "")).toMatchObject({ error: "not_found" });
      expect((await getOwnJob(client, job.id))?.whatsappOpens).toBe(1);
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("opens between the two sides after an offer is accepted, and for nobody else", async () => {
      const job = await openJob(client);
      const id = await sent(mona, job.id);
      expect(await openDealWhatsapp(client, id, "")).toMatchObject({ error: "not_found" });
      await decideTalentProposal(client, id, true);
      expect(await openDealWhatsapp(client, id, "")).toMatchObject({ url: "https://wa.me/201012345678" });
      // This client gave no number.
      expect(await openDealWhatsapp(mona, id, "")).toMatchObject({ error: "not_found" });
      expect(await openDealWhatsapp(await newClient(), id, "")).toMatchObject({ error: "not_found" });
    });
  });

  it("invites once, and an answer clears the invitation", async () => {
    const job = await openJob(client);
    const [first, second] = [await inviteFreelancer(client, job.id, mona), await inviteFreelancer(client, job.id, mona)];
    expect(first).toMatchObject({ success: true, invitationId: expect.any(String) });
    expect(second).toEqual({ success: true, invitationId: null });
    expect(await db.$count(talentInvitations, eq(talentInvitations.jobId, job.id))).toBe(1);
    expect((await listJobsToInvite(client, mona)).find(({ id }) => id === job.id)?.invited).toBe(true);
    expect(await getJobViewer(mona, job.id)).toMatchObject({ owner: false, invited: true });
    expect((await listInvitedJobs(mona)).map(({ id }) => id)).toContain(job.id);
    await sent(mona, job.id);
    expect((await listInvitedJobs(mona)).map(({ id }) => id)).not.toContain(job.id);
    // The client's list counts only this job's offers.
    expect((await getOwnJob(client, job.id))?.proposals).toBe(1);
    expect((await listOwnJobs(client)).find(({ id }) => id === job.id)?.proposals).toBe(1);
    await setTalentJobStatus(client, job.id, "closed");
  });

  it("closes a client's jobs and forgets the number when they leave the hiring side", async () => {
    const person = await newClient();
    const job = await openJob(person, { whatsapp: "01098765432" });
    const id = await sent(mona, job.id);
    await deleteTalentClient(person);
    expect(await statusOf(id)).toBe("expired");
    expect((await db.select({ status: talentJobs.status, whatsapp: talentJobs.whatsapp }).from(talentJobs).where(eq(talentJobs.id, job.id)))[0]).toEqual({ status: "closed", whatsapp: null });
    expect(await db.$count(sellers, eq(sellers.id, person))).toBe(0);
  });

  describe("refused texts", () => {
    const bells = async (type: string, name: string) => [...(await db.execute(sql`SELECT data FROM admin_notifications WHERE type = ${type} AND data ->> 'name' = ${name}`))].length;

    it("pause sending at the daily limit, tell Admin once, and Admin can end it", async () => {
      await settings({ maxBlockedPerDay: 2 });
      const name = `P${randomUUID().slice(0, 8)}`;
      const [person, admin, job] = [await newFreelancer({ name }), await newAdmin(), await openJob(client)];
      for (let i = 0; i < 2; i++) expect(await sendTalentProposal(person, job.id, offer({ letter: BLOCKED }))).toMatchObject({ error: "text_blocked" });
      expect(Date.parse((await talentPausedUntil(person))!)).toBeGreaterThan(Date.now() + 23 * 3_600_000);
      expect(await sendTalentProposal(person, job.id, offer())).toMatchObject({ error: "sending_paused" });
      expect(await bells("talent_sending_paused", name)).toBe(1);
      expect((await listTalentPauses()).find(({ userId }) => userId === person)).toMatchObject({ name, matches: ["01012345678", "01012345678"] });
      expect(await liftTalentPause(client, person)).toMatchObject({ error: "not_admin" });
      expect(await liftTalentPause(admin, person)).toEqual({ success: true });
      // The count starts again.
      expect(await sendTalentProposal(person, job.id, offer({ letter: BLOCKED }))).toMatchObject({ error: "text_blocked" });
      expect(await talentPausedUntil(person)).toBeNull();
      await sent(person, job.id);
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("go to Admin when the author asks, and reach the client when allowed", async () => {
      const name = `R${randomUUID().slice(0, 8)}`;
      const [person, admin, job] = [await newFreelancer({ name }), await newAdmin(), await openJob(client)];
      await sendTalentProposal(person, job.id, offer({ letter: BLOCKED }));
      const { id } = (await getOwnProposal(person, job.id))!;
      expect(await askTalentReview(mona, { proposalId: id })).toMatchObject({ error: "not_found" });
      expect(await askTalentReview(person, { proposalId: id })).toEqual({ success: true });
      expect(await bells("talent_review_requested", name)).toBe(1);
      const review = (await listTalentReviews()).find((one) => one.name === name)!;
      expect(review).toMatchObject({ about: "proposal", kind: "phone", text: BLOCKED });
      expect(await listJobProposals(client, job.id)).toEqual([]);
      expect(await decideTalentReview(person, { reviewId: review.id, allow: true })).toMatchObject({ error: "not_admin" });
      expect(await decideTalentReview(admin, { reviewId: review.id, allow: false, reason: " " })).toMatchObject({ error: "reason_required" });
      expect(await decideTalentReview(admin, { reviewId: review.id, allow: true })).toEqual({ success: true, sentProposalId: id });
      expect(await listJobProposals(client, job.id)).toMatchObject([{ id, status: "submitted" }]);
      expect(await decideTalentReview(admin, { reviewId: review.id, allow: true })).toMatchObject({ error: "changed" });
      await setTalentJobStatus(client, job.id, "closed");
    });

    it("never let a text through that changed after Admin opened it", async () => {
      const [person, admin] = [await newClient(), await newAdmin()];
      const id = randomUUID();
      const phone = (number: string) => jobInput({ description: `Ten products on a white background. Call ${number} for the details.` });
      await saveTalentJob(person, id, phone("01012345678"), true);
      await askTalentReview(person, { jobId: id });
      const [row] = await db.select({ id: talentBlockedTexts.id }).from(talentBlockedTexts).where(and(eq(talentBlockedTexts.jobId, id), sql`decision IS NULL`));
      await saveTalentJob(person, id, phone("01112345678"), true);
      expect(await decideTalentReview(admin, { reviewId: row!.id, allow: true })).toMatchObject({ error: "changed" });
      expect(await jobStatus(id)).toBe("needs_changes");
      await askTalentReview(person, { jobId: id });
      const [next] = await db.select({ id: talentBlockedTexts.id }).from(talentBlockedTexts).where(and(eq(talentBlockedTexts.jobId, id), sql`decision IS NULL`));
      expect(await decideTalentReview(admin, { reviewId: next!.id, allow: false, reason: "Leave the number out." })).toMatchObject({ success: true });
      expect(await getOwnJob(person, id)).toMatchObject({ status: "needs_changes", adminReason: "Leave the number out." });
      // The same text again would wait with nothing in the queue. It needs a change first.
      expect(await askTalentReview(person, { jobId: id })).toMatchObject({ error: "not_found" });
      expect(await jobStatus(id)).toBe("needs_changes");
    });
  });

  it("lets Admin remove a live job, which ends its offers", async () => {
    const [job, admin] = [await openJob(client), await newAdmin()];
    const id = await sent(mona, job.id);
    expect((await listTalentJobsAdmin({ q: "Nour", view: "open", page: 1 })).rows.map((row) => row.id)).toContain(job.id);
    expect(await removeTalentJob(client, job.id, "Not a real job")).toMatchObject({ error: "not_admin" });
    expect(await removeTalentJob(admin, job.id, "Not a real job")).toEqual({ success: true });
    expect(await getPublicJob(job.slug)).toBeNull();
    expect(await statusOf(id)).toBe("expired");
    expect((await listOwnProposals(mona)).find((one) => one.id === id)?.status).toBe("expired");
    expect(await setTalentJobStatus(client, job.id, "open")).toMatchObject({ error: "not_found" });
  });
});
