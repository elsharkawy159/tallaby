import { randomUUID } from "node:crypto";
import { adminAuditLog, and, count, db, eq, freelancers, inArray, sql, talentBlockedTexts, talentChatReports, talentConversationMembers, talentConversations, talentFiles, talentMessages, talentPreferences, talentProposals, talentSettings, users } from "@workspace/db";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { listTalentChatReports, readReportedChat, resolveTalentChatReport } from "../admin/talent-chats-admin.server";
import { countTalentNotifications, listTalentNotifications, readTalentNotifications, setMessageEmails, wantsMessageEmails } from "./bell.server";
import { CHAT_MAX_NEW_PER_DAY, CHAT_PAGE_SIZE, type ChatAbout, type TalentMessageInput } from "./chat.lib";
import { countUnreadChats, getNewChat, getTalentChat, listTalentChats, readTalentChat, reportTalentChat, returnUnreadChatMail, sendTalentMessage, setChatBlocked, takeUnreadChatMail } from "./chat.server";
import { checkTalentFile, openTalentFile, signTalentFile, sweepTalentFiles } from "./files.server";
import { liveService, newAdmin, newFreelancer, newPerson } from "./freelancers.fixtures";
import { saveTalentClient } from "./hiring.server";
import { addDays, talentToday } from "./jobs.lib";
import { inviteFreelancer, saveTalentJob, setTalentJobStatus } from "./jobs.server";
import { decideTalentProposal, listJobProposals, sendTalentProposal, shortlistTalentProposal } from "./proposals.server";

/** Chat, files, the bell and reports (0230, F-189e) against a real database. Storage is a stand-in: path to bytes. */

const stored = vi.hoisted(() => new Map<string, Uint8Array>());
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: () => ({
        createSignedUploadUrl: async (path: string) => ({ data: { path, token: "token" }, error: null }),
        createSignedUrl: async (path: string) => (stored.has(path) ? { data: { signedUrl: `https://files.test/${path}` }, error: null } : { data: null, error: new Error("missing") }),
        remove: async (paths: string[]) => (paths.forEach((path) => stored.delete(path)), { error: null }),
      }),
    },
  }),
}));

const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);

async function newClient(name = "Nour"): Promise<string> {
  const id = await newPerson();
  await saveTalentClient(id, { displayName: name });
  return id;
}
const message = (change: Partial<TalentMessageInput>): TalentMessageInput => ({ id: randomUUID(), conversationId: null, about: null, body: "Hello, can you start this week?", fileIds: [], ...change });
const about = (kind: ChatAbout["kind"], id: string): ChatAbout => ({ kind, id });
async function started(client: string, freelancer: string, change: Partial<TalentMessageInput> = {}): Promise<string> {
  const result = await sendTalentMessage(client, message({ about: about("freelancer", freelancer), ...change }));
  if (!result.success) throw new Error(result.error);
  return result.conversationId;
}
async function openJob(client: string, fileIds: string[] = []): Promise<string> {
  const id = randomUUID();
  const saved = await saveTalentJob(client, id, { title: "Product photos for a store", category: "product_photos", description: "Ten products on a white background, delivered as files ready for the store.", skills: [], budgetType: "open", budgetMin: null, budgetMax: null, currency: "EGP", durationDays: null, experience: "any", workPlace: "remote", city: "", applyUntil: addDays(talentToday(), 10), whatsapp: null, storeId: null, fileIds }, true);
  if (!saved.success) throw new Error(saved.error);
  return id;
}
async function proposed(freelancer: string, jobId: string, fileIds: string[] = []): Promise<string> {
  const sent = await sendTalentProposal(freelancer, jobId, { letter: "I shot products for three stores and can start this week.", price: "1400", currency: "EGP", deliveryDays: 5, milestones: [], validUntil: null, fileIds });
  if (!sent.success) throw new Error(sent.error);
  return sent.proposalId;
}
async function fileOf(owner: string, name = "photo.png"): Promise<string> {
  const signed = await signTalentFile(owner, { name, type: "image/png", size: PNG.length });
  if (!signed.success) throw new Error(signed.error);
  stored.set(signed.path, PNG);
  const checked = await checkTalentFile(owner, signed.id);
  if (!checked.success) throw new Error(checked.error);
  return signed.id;
}
const messagesIn = async (id: string) => (await db.select({ count: count() }).from(talentMessages).where(eq(talentMessages.conversationId, id)))[0]!.count;
const old = (id: string, minutes: number) => db.update(talentMessages).set({ createdAt: sql`now() - make_interval(mins => ${minutes}::int)` }).where(eq(talentMessages.conversationId, id));

describe.skipIf(!process.env.TEST_DATABASE_URL)("chat", () => {
  let client: string;
  let mona: string;
  beforeAll(async () => {
    [client, mona] = await Promise.all([newClient(), newFreelancer({ name: "Mona" })]);
  });
  beforeEach(() => {
    vi.stubGlobal("fetch", async (url: string) => {
      const bytes = stored.get(url.replace("https://files.test/", ""))!;
      return new Response(bytes.slice(0, 16), { status: 206, headers: { "content-range": `bytes 0-15/${bytes.length}` } });
    });
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    await db.update(talentSettings).set({ maxBlockedPerDay: 5 });
  });

  describe("starting", () => {
    it("makes one conversation for a pair, from wherever it starts, and only with a message", async () => {
      const service = await liveService(mona);
      expect(await getNewChat(client, about("service", service))).toMatchObject({ conversationId: null, needsClient: false, title: "Meta ads for your store", person: { name: "Mona" } });
      expect(await listTalentChats(client)).toEqual([]);
      const id = await started(client, mona);
      expect(await started(client, mona, { about: about("service", service) })).toBe(id);
      expect(await getNewChat(client, about("service", service))).toMatchObject({ conversationId: id });
      const chat = await getTalentChat(mona, id);
      expect(chat).toMatchObject({ person: { name: "Nour", username: null }, deal: false, stopped: null });
      expect(chat!.messages.map(({ mine, seq, about }) => [mine, seq, about?.kind])).toEqual([[false, 1, undefined], [false, 2, "service"]]);
    });

    it("is one conversation when both write first at the same moment, and one message for a double tap", async () => {
      const [a, b] = await Promise.all([newFreelancer({ name: "Aya" }), newFreelancer({ name: "Basma" })]);
      await Promise.all([saveTalentClient(a, { displayName: "Aya" }), saveTalentClient(b, { displayName: "Basma" })]);
      const first = message({ about: about("freelancer", b) });
      const results = await Promise.all([sendTalentMessage(a, first), sendTalentMessage(a, first), sendTalentMessage(b, message({ about: about("freelancer", a) }))]);
      expect(results.every((result) => result.success)).toBe(true);
      const ids = new Set(results.map((result) => (result.success ? result.conversationId : "")));
      expect(ids.size).toBe(1);
      expect(await messagesIn([...ids][0]!)).toBe(2);
      expect((await db.select().from(talentConversationMembers).where(eq(talentConversationMembers.conversationId, [...ids][0]!))).length).toBe(2);
    });

    it("needs a client name, a freelancer whose page is open, and someone else", async () => {
      const visitor = await newPerson();
      expect(await getNewChat(visitor, about("freelancer", mona))).toMatchObject({ needsClient: true });
      expect(await sendTalentMessage(visitor, message({ about: about("freelancer", mona) }))).toMatchObject({ error: "client_needed" });
      const hidden = await newFreelancer({ photo: false });
      await db.update(freelancers).set({ status: "paused", pausedBy: "freelancer" }).where(eq(freelancers.userId, hidden));
      for (const id of [hidden, client, randomUUID(), "x"]) expect(await getNewChat(client, about("freelancer", id))).toBeNull();
      expect(await sendTalentMessage(client, message({ about: about("freelancer", hidden) }))).toMatchObject({ error: "not_found" });
    });

    it("lets a freelancer write first only to a client who picked them", async () => {
      const [omar, buyer] = [await newFreelancer({ name: "Omar" }), await newClient("Sara")];
      const job = await openJob(buyer);
      expect(await sendTalentMessage(omar, message({ about: about("job", job) }))).toMatchObject({ error: "not_found" });
      const proposal = await proposed(omar, job);
      expect(await sendTalentMessage(omar, message({ about: about("proposal", proposal) }))).toMatchObject({ error: "not_found" });
      await shortlistTalentProposal(buyer, proposal, true);
      expect(await getNewChat(omar, about("proposal", proposal))).toMatchObject({ person: { name: "Sara" }, needsClient: false });
      expect(await sendTalentMessage(omar, message({ about: about("proposal", proposal) }))).toMatchObject({ success: true });

      const lina = await newFreelancer({ name: "Lina" });
      await inviteFreelancer(buyer, job, lina);
      expect(await sendTalentMessage(lina, message({ about: about("job", job) }))).toMatchObject({ success: true });
      // The other people of the same job still can't.
      expect(await getNewChat(mona, about("proposal", proposal))).toBeNull();
      await setTalentJobStatus(buyer, job, "closed");
    });

    it("stops at the daily number of new people", async () => {
      const busy = await newClient();
      const people = await Promise.all(Array.from({ length: CHAT_MAX_NEW_PER_DAY }, () => newPerson()));
      const pairs = await db
        .insert(talentConversations)
        .values(people.map((person) => (person < busy ? { userLow: person, userHigh: busy, lastSeq: 1 } : { userLow: busy, userHigh: person, lastSeq: 1 })))
        .returning({ id: talentConversations.id });
      await db.insert(talentMessages).values(pairs.map(({ id }) => ({ id: randomUUID(), conversationId: id, senderId: busy, seq: 1, body: "Hi" })));
      expect(await sendTalentMessage(busy, message({ about: about("freelancer", mona) }))).toMatchObject({ error: "chat_limit" });
    }, 30_000);
  });

  describe("who may read and write", () => {
    it("shows a stranger nothing and changes nothing for them", async () => {
      const [id, stranger] = [await started(client, mona), await newClient("Stranger")];
      expect(await getTalentChat(stranger, id)).toBeNull();
      expect(await sendTalentMessage(stranger, message({ conversationId: id }))).toMatchObject({ error: "not_found" });
      expect(await readTalentChat(stranger, id, 1)).toBeNull();
      expect(await setChatBlocked(stranger, id, true)).toMatchObject({ error: "not_found" });
      expect(await reportTalentChat(stranger, id, "Rude messages")).toMatchObject({ error: "not_found" });
      expect(await listTalentChats(stranger)).toEqual([]);
      expect((await getTalentChat(client, id))!.stopped).toBeNull();
    });

    it("never takes over someone else's message id", async () => {
      const [id, stranger] = [await started(client, mona), await newClient("Stranger")];
      const mine = message({ conversationId: id });
      await sendTalentMessage(client, mine);
      expect(await sendTalentMessage(stranger, message({ id: mine.id, about: about("freelancer", mona) }))).toMatchObject({ error: "invalid_input" });
    });

    it("stops for both when one blocks, also for proposals and invitations, until they unblock", async () => {
      const [buyer, omar] = [await newClient(), await newFreelancer()];
      const id = await started(buyer, omar);
      const job = await openJob(buyer);
      await setChatBlocked(omar, id, true);
      expect(await sendTalentMessage(buyer, message({ conversationId: id }))).toMatchObject({ error: "chat_blocked" });
      expect(await sendTalentMessage(buyer, message({ about: about("freelancer", omar) }))).toMatchObject({ error: "chat_blocked" });
      expect(await sendTalentMessage(omar, message({ conversationId: id }))).toMatchObject({ error: "person_blocked" });
      expect(await inviteFreelancer(buyer, job, omar)).toMatchObject({ error: "chat_blocked" });
      expect(await sendTalentProposal(omar, job, { letter: "I shot products for three stores and can start this week.", price: "1400", currency: "EGP", deliveryDays: 5, milestones: [], validUntil: null })).toMatchObject({ error: "chat_blocked" });
      expect([(await getTalentChat(buyer, id))!.stopped, (await getTalentChat(omar, id))!.stopped]).toEqual(["blocked", "blocked_by_me"]);
      // The blocked one can't lift it.
      await setChatBlocked(buyer, id, false);
      expect(await sendTalentMessage(buyer, message({ conversationId: id }))).toMatchObject({ error: "chat_blocked" });
      await setChatBlocked(omar, id, false);
      expect(await sendTalentMessage(buyer, message({ conversationId: id }))).toMatchObject({ success: true });
    });

    it("lets a paused freelancer answer, but not a suspended person or one Admin paused", async () => {
      const [buyer, omar] = [await newClient(), await newFreelancer()];
      const id = await started(buyer, omar);
      await db.update(freelancers).set({ status: "paused", pausedBy: "freelancer" }).where(eq(freelancers.userId, omar));
      expect(await sendTalentMessage(omar, message({ conversationId: id }))).toMatchObject({ success: true });
      await db.update(freelancers).set({ pausedBy: "admin", pauseReason: "Spam" }).where(eq(freelancers.userId, omar));
      expect(await sendTalentMessage(omar, message({ conversationId: id }))).toMatchObject({ error: "paused_by_admin" });
      await db.update(users).set({ isSuspended: true }).where(eq(users.id, buyer));
      expect(await sendTalentMessage(buyer, message({ conversationId: id }))).toMatchObject({ error: "not_found" });
    });
  });

  describe("the check", () => {
    it("refuses a number, keeps nothing of it, and counts it", async () => {
      const buyer = await newClient();
      const id = await started(buyer, mona);
      expect(await sendTalentMessage(buyer, message({ conversationId: id, body: "Call me on 01012345678" }))).toMatchObject({ error: "text_blocked", problem: { field: "message", kind: "phone", match: "01012345678" } });
      expect(await messagesIn(id)).toBe(1);
      expect((await db.select().from(talentBlockedTexts).where(eq(talentBlockedTexts.userId, buyer))).length).toBe(1);
    });

    it("finds a number split over messages, but only recent ones of the same sender", async () => {
      const buyer = await newClient();
      const id = await started(buyer, mona, { body: "0101" });
      expect(await sendTalentMessage(buyer, message({ conversationId: id, body: "234" }))).toMatchObject({ success: true });
      expect(await sendTalentMessage(mona, message({ conversationId: id, body: "5678" }))).toMatchObject({ success: true });
      expect(await sendTalentMessage(buyer, message({ conversationId: id, body: "5678" }))).toMatchObject({ error: "text_blocked", problem: { kind: "phone" } });
      await old(id, 11);
      expect(await sendTalentMessage(buyer, message({ conversationId: id, body: "5678" }))).toMatchObject({ success: true });
    });

    it("allows contact details after an accepted proposal, only for that pair, and never bad words", async () => {
      const [buyer, omar] = [await newClient(), await newFreelancer()];
      const [job, other] = [await openJob(buyer), await started(buyer, mona)];
      const proposal = await proposed(omar, job);
      const id = await started(buyer, omar, { about: about("proposal", proposal) });
      const number = (conversationId: string) => message({ conversationId, body: "InstaPay on 01012345678 please" });
      expect(await sendTalentMessage(omar, number(id))).toMatchObject({ error: "text_blocked" });
      await decideTalentProposal(buyer, proposal, true);
      expect((await getTalentChat(omar, id))!.deal).toBe(true);
      expect(await sendTalentMessage(omar, number(id))).toMatchObject({ success: true });
      expect(await sendTalentMessage(omar, message({ conversationId: id, body: "fuck you" }))).toMatchObject({ error: "text_blocked", problem: { kind: "word" } });
      expect(await sendTalentMessage(buyer, number(other))).toMatchObject({ error: "text_blocked" });
    });

    it("pauses sending after too many refusals", async () => {
      await db.update(talentSettings).set({ maxBlockedPerDay: 2 });
      const buyer = await newClient();
      const id = await started(buyer, mona);
      for (let i = 0; i < 2; i++) expect(await sendTalentMessage(buyer, message({ conversationId: id, body: "mail me: nour@gmail.com" }))).toMatchObject({ error: "text_blocked" });
      expect(await sendTalentMessage(buyer, message({ conversationId: id }))).toMatchObject({ error: "sending_paused" });
    });
  });

  describe("reading", () => {
    it("counts what is new, says what was read, and never moves back or past the end", async () => {
      const [buyer, omar] = [await newClient("Hana"), await newFreelancer({ name: "Omar" })];
      const id = await started(buyer, omar);
      await sendTalentMessage(buyer, message({ conversationId: id, body: "Are you there?" }));
      expect(await countUnreadChats(omar)).toBe(1);
      expect(await countUnreadChats(buyer)).toBe(0);
      expect((await listTalentChats(omar))[0]).toMatchObject({ unread: 2, person: { name: "Hana" }, last: { body: "Are you there?", mine: false, files: 0 } });
      expect(await readTalentChat(omar, id, 999)).toBe(buyer);
      expect(await readTalentChat(omar, id, 1)).toBeNull();
      expect((await getTalentChat(buyer, id))!.otherRead).toBe(2);
      expect(await countUnreadChats(omar)).toBe(0);
    });

    it("gives long conversations in pages, both ways", async () => {
      const [buyer, omar] = [await newClient(), await newFreelancer()];
      const id = await started(buyer, omar);
      const total = CHAT_PAGE_SIZE + 5;
      await db.insert(talentMessages).values(Array.from({ length: total - 1 }, (_, i) => ({ id: randomUUID(), conversationId: id, senderId: omar, seq: i + 2, body: `m${i + 2}` })));
      await db.update(talentConversations).set({ lastSeq: total }).where(eq(talentConversations.id, id));
      const last = (await getTalentChat(buyer, id))!;
      expect([last.messages.length, last.messages[0]!.seq, last.messages.at(-1)!.seq, last.more]).toEqual([CHAT_PAGE_SIZE, 6, total, true]);
      const older = (await getTalentChat(buyer, id, { before: 6 }))!;
      expect([older.messages.map(({ seq }) => seq), older.more]).toEqual([[1, 2, 3, 4, 5], false]);
      expect((await getTalentChat(buyer, id, { after: total - 2 }))!.messages.map(({ seq }) => seq)).toEqual([total - 1, total]);
    });

    it("searches names and messages, and takes % as a letter", async () => {
      const [buyer, omar] = [await newClient(), await newFreelancer({ name: "Zeinab Studio" })];
      await started(buyer, omar, { body: "Ten photos of the blue dress" });
      expect((await listTalentChats(buyer, "zeinab")).length).toBe(1);
      expect((await listTalentChats(buyer, "blue DRESS")).length).toBe(1);
      expect(await listTalentChats(buyer, "%")).toEqual([]);
      expect(await listTalentChats(buyer, "red shoes")).toEqual([]);
    });

    it("mails once about an unread message, not again within the hour, and only who wants it", async () => {
      const [buyer, omar] = [await newClient(), await newFreelancer()];
      const id = await started(buyer, omar);
      const mail = async () => (await takeUnreadChatMail()).filter((row) => row.conversationId === id);
      expect(await mail()).toEqual([]);
      await old(id, 11);
      expect(await wantsMessageEmails(omar)).toBe(true);
      await setMessageEmails(omar, false);
      expect(await mail()).toEqual([]);
      await setMessageEmails(omar, true);
      const both = await Promise.all([mail(), mail()]);
      expect(both.flat()).toEqual([{ conversationId: id, userId: omar, seq: 1 }]);
      await sendTalentMessage(buyer, message({ conversationId: id }));
      await old(id, 11);
      expect(await mail()).toEqual([]);
      await db.update(talentConversationMembers).set({ emailedAt: sql`now() - interval '2 hours'` }).where(eq(talentConversationMembers.conversationId, id));
      // One that failed is due again after the hour, and only while it is the last one taken.
      expect(await mail()).toEqual([{ conversationId: id, userId: omar, seq: 2 }]);
      await returnUnreadChatMail({ conversationId: id, userId: omar, seq: 1 });
      await db.update(talentConversationMembers).set({ emailedAt: sql`now() - interval '2 hours'` }).where(eq(talentConversationMembers.conversationId, id));
      expect(await mail()).toEqual([]);
      await returnUnreadChatMail({ conversationId: id, userId: omar, seq: 2 });
      expect(await mail()).toEqual([{ conversationId: id, userId: omar, seq: 2 }]);
      await returnUnreadChatMail({ conversationId: id, userId: omar, seq: 2 });
      await db.update(talentConversationMembers).set({ emailedAt: sql`now() - interval '2 hours'` }).where(eq(talentConversationMembers.conversationId, id));
      await readTalentChat(omar, id, 2);
      expect(await mail()).toEqual([]);
      await db.delete(talentPreferences).where(eq(talentPreferences.userId, omar));
    });
  });

  describe("files", () => {
    it("takes only a checked, unused file of the sender, and opens it for the two people", async () => {
      const [buyer, omar, stranger] = [await newClient(), await newFreelancer(), await newClient()];
      const unread = await signTalentFile(buyer, { name: "a.png", type: "image/png", size: 10 });
      const id = await started(buyer, omar);
      expect(await sendTalentMessage(buyer, message({ conversationId: id, fileIds: [(unread as { id: string }).id] }))).toMatchObject({ error: "file_missing" });
      const [mine, theirs] = [await fileOf(buyer, "call 01012345678.png"), await fileOf(stranger)];
      expect(await sendTalentMessage(buyer, message({ conversationId: id, fileIds: [mine, theirs] }))).toMatchObject({ error: "file_missing" });
      expect(await openTalentFile(omar, mine)).toBeNull();
      expect(await sendTalentMessage(buyer, message({ conversationId: id, body: "", fileIds: [mine] }))).toMatchObject({ success: true });
      expect((await getTalentChat(omar, id))!.messages.at(-1)!.files).toMatchObject([{ id: mine, name: "file.png", size: PNG.length }]);
      expect(await openTalentFile(omar, mine)).toContain("https://files.test/");
      expect(await openTalentFile(buyer, mine)).not.toBeNull();
      expect(await openTalentFile(stranger, mine)).toBeNull();
      expect(await sendTalentMessage(buyer, message({ conversationId: id, fileIds: [mine] }))).toMatchObject({ error: "file_missing" });
    });

    it("drops a file that isn't what it says", async () => {
      const buyer = await newClient();
      const signed = await signTalentFile(buyer, { name: "photo.png", type: "image/png", size: 20 });
      if (!signed.success) throw new Error(signed.error);
      expect(await checkTalentFile(buyer, signed.id)).toMatchObject({ error: "upload_failed" });
      stored.set(signed.path, new TextEncoder().encode("<html><script>alert(1)</script>"));
      expect(await checkTalentFile(await newClient(), signed.id)).toMatchObject({ error: "not_found" });
      expect(await checkTalentFile(buyer, signed.id)).toMatchObject({ error: "invalid_file" });
      expect(stored.has(signed.path)).toBe(false);
      expect(await signTalentFile(await newPerson(), { name: "a.png", type: "image/png", size: 20 })).toMatchObject({ error: "not_found" });
    });

    it("shows a job's files while it is open, and a proposal's only to its client", async () => {
      const [buyer, omar, visitor] = [await newClient(), await newFreelancer(), await newPerson()];
      const brief = await fileOf(buyer);
      const job = await openJob(buyer, [brief]);
      const sample = await fileOf(omar);
      const proposal = await proposed(omar, job, [sample]);
      expect((await listJobProposals(buyer, job))[0]!.files).toMatchObject([{ id: sample }]);
      expect(await openTalentFile(visitor, brief)).not.toBeNull();
      expect(await openTalentFile(buyer, sample)).not.toBeNull();
      expect(await openTalentFile(visitor, sample)).toBeNull();
      expect(await openTalentFile(mona, sample)).toBeNull();
      await setTalentJobStatus(buyer, job, "paused");
      expect(await openTalentFile(visitor, brief)).toBeNull();
      expect(await openTalentFile(omar, brief)).not.toBeNull();
      // One that never reached the client stays the freelancer's own.
      await db.update(talentProposals).set({ status: "needs_changes", submittedAt: null }).where(eq(talentProposals.id, proposal));
      expect(await openTalentFile(buyer, sample)).toBeNull();
      expect(await openTalentFile(omar, brief)).toBeNull();
    });

    it("sweeps what nobody used within a day", async () => {
      const buyer = await newClient();
      const [fresh, forgotten] = [await fileOf(buyer), await fileOf(buyer)];
      await db.update(talentFiles).set({ createdAt: sql`now() - interval '25 hours'` }).where(eq(talentFiles.id, forgotten));
      await sweepTalentFiles();
      const left = await db.select({ id: talentFiles.id }).from(talentFiles).where(inArray(talentFiles.id, [fresh, forgotten]));
      expect(left).toEqual([{ id: fresh }]);
    });
  });

  it("rings the bell once for each step of a proposal, for its own person", async () => {
    const [buyer, omar] = [await newClient("Hana"), await newFreelancer({ name: "Omar" })];
    const job = await openJob(buyer);
    await inviteFreelancer(buyer, job, omar);
    await inviteFreelancer(buyer, job, omar);
    const proposal = await proposed(omar, job);
    await decideTalentProposal(buyer, proposal, true);
    expect((await listTalentNotifications(omar)).map(({ type, data }) => [type, data.name])).toEqual([["proposal_accepted", "Hana"], ["job_invitation", "Hana"]]);
    expect((await listTalentNotifications(buyer)).map(({ type, data }) => [type, data.name, data.ref])).toEqual([["proposal_received", "Omar", job]]);
    await readTalentNotifications(omar);
    expect([await countTalentNotifications(omar), await countTalentNotifications(buyer)]).toEqual([0, 1]);
  });

  describe("a report", () => {
    it("lets an admin read the conversation while it is open, logs it, and can stop the chat", async () => {
      const [buyer, omar, admin] = [await newClient("Hana"), await newFreelancer({ name: "Omar" }), await newAdmin()];
      const id = await started(buyer, omar, { body: "Hello Omar" });
      expect(await reportTalentChat(buyer, id, "  ")).toMatchObject({ error: "invalid_input" });
      await reportTalentChat(buyer, id, "Asks for money first");
      await reportTalentChat(buyer, id, "Asks for money first");
      const open = (await listTalentChatReports("open")).filter((row) => row.reporter === "Hana" && row.about === "Omar");
      expect(open).toMatchObject([{ reason: "Asks for money first", freelancer: true, messages: 1, stopped: false }]);
      expect(JSON.stringify(open)).not.toContain("Hello Omar");
      const report = open[0]!.id;

      expect(await readReportedChat(buyer, report)).toMatchObject({ error: "not_admin" });
      expect(await readReportedChat(admin, randomUUID())).toMatchObject({ error: "changed" });
      expect(await readReportedChat(admin, report)).toMatchObject({ success: true, more: false, messages: [{ from: "Hana", reporter: true, body: "Hello Omar" }] });
      const logged = await db.select({ action: adminAuditLog.action }).from(adminAuditLog).where(and(eq(adminAuditLog.actorId, admin), eq(adminAuditLog.targetId, id)));
      expect(logged).toEqual([{ action: "open_talent_chat" }]);

      expect(await resolveTalentChatReport(buyer, report, true)).toMatchObject({ error: "not_admin" });
      expect(await resolveTalentChatReport(admin, report, true)).toEqual({ success: true });
      expect(await resolveTalentChatReport(admin, report, true)).toMatchObject({ error: "changed" });
      expect(await readReportedChat(admin, report)).toMatchObject({ error: "changed" });
      expect(await sendTalentMessage(buyer, message({ conversationId: id }))).toMatchObject({ error: "chat_closed" });
      expect((await getTalentChat(omar, id))!.stopped).toBe("closed");
      expect((await db.select().from(talentChatReports).where(eq(talentChatReports.conversationId, id))).length).toBe(1);
    });
  });
});
