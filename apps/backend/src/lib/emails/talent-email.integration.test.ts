import { randomUUID } from "node:crypto";
import { db, eq, freelancers, sql, talentBlockedTexts, talentClients, talentInvitations, talentJobs, talentProposals, users } from "@workspace/db";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Only the last step leaves our database: it records what would be sent.
type Mail = { emailType: string; referenceId: string; recipient: string; subject: string; content: { props: Record<string, unknown> } };
const outbox = vi.hoisted(() => [] as unknown[]) as Mail[];
vi.mock("./send-once", () => ({
  sendOnce: async (mail: Mail) => {
    outbox.push(mail);
    return { status: "sent", emailId: null };
  },
}));

import { sendTalentEmail } from "./talent-email";

describe.skipIf(!process.env.TEST_DATABASE_URL)("talent emails (database)", { timeout: 60_000 }, () => {
  const [client, person, job, proposal] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  const login = (id: string) => `qa-${id}@example.test`;
  const setProposal = (set: Partial<typeof talentProposals.$inferInsert>) => db.update(talentProposals).set(set).where(eq(talentProposals.id, proposal));
  const skipped = { status: "skipped", reason: "not_found" };

  beforeAll(async () => {
    for (const id of [client, person]) {
      await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${id}, ${login(id)})`);
      await db.insert(users).values({ id, isGuest: false }).onConflictDoNothing();
    }
    await db.insert(talentClients).values({ userId: client, displayName: "Nour" });
    await db.insert(freelancers).values({ userId: person, displayName: "Mona", contactEmail: "shown-to-sellers@example.test" });
    await db.insert(talentJobs).values({ id: job, clientId: client, title: "Shoot 20 products", category: "product_photos", budgetType: "open", description: "Twenty products on a white background, two pictures each.", status: "open", applyUntil: "2099-01-01", openedAt: new Date().toISOString(), whatsapp: "+201012345678" });
    await db.insert(talentProposals).values({ id: proposal, jobId: job, clientId: client, freelancerId: person, letter: "I shoot products every week and can start tomorrow.", price: "500", deliveryDays: 5, status: "submitted", submittedAt: new Date().toISOString() });
  });
  beforeEach(() => void (outbox.length = 0));
  afterAll(async () => {
    // Everything these people have goes with the accounts.
    await db.execute(sql`DELETE FROM auth.users WHERE id IN (${client}, ${person})`);
  });

  it("tells the client about a proposal that reached them, and about no other", async () => {
    await sendTalentEmail({ event: "proposal_received", id: proposal });
    expect(outbox).toMatchObject([{ emailType: "talent_proposal_received", referenceId: proposal, recipient: login(client), content: { props: { kind: "proposal_received", name: "Mona", title: "Shoot 20 products" } } }]);
    expect(JSON.stringify(outbox[0]!.content.props)).not.toContain("1012345678");
    await setProposal({ status: "needs_changes" });
    expect(await sendTalentEmail({ event: "proposal_received", id: proposal })).toEqual(skipped);
    expect(await sendTalentEmail({ event: "proposal_received", id: randomUUID() })).toEqual(skipped);
  });

  it("tells the freelancer the answer, at the login email", async () => {
    await setProposal({ status: "submitted" });
    expect(await sendTalentEmail({ event: "proposal_decided", id: proposal })).toEqual(skipped);
    await setProposal({ status: "rejected" });
    await sendTalentEmail({ event: "proposal_decided", id: proposal });
    await setProposal({ status: "accepted" });
    await sendTalentEmail({ event: "proposal_decided", id: proposal });
    expect(outbox.map(({ recipient, content }) => [recipient, content.props.kind])).toEqual([
      [login(person), "proposal_rejected"],
      [login(person), "proposal_accepted"],
    ]);
  });

  it("invites, tells what our team decided, and that a job was removed", async () => {
    const [invitation, blocked] = [randomUUID(), randomUUID()];
    await db.insert(talentInvitations).values({ id: invitation, jobId: job, clientId: client, freelancerId: person });
    await sendTalentEmail({ event: "job_invitation", id: invitation });
    await db.insert(talentBlockedTexts).values({ id: blocked, userId: person, proposalId: proposal, field: "letter", kind: "phone", match: "01012345678" });
    expect(await sendTalentEmail({ event: "text_reviewed", id: blocked })).toEqual(skipped);
    await setProposal({ status: "needs_changes", adminReason: "Leave the number out." });
    await db.update(talentBlockedTexts).set({ decision: "refused", reviewRequestedAt: new Date().toISOString(), decidedAt: new Date().toISOString() }).where(eq(talentBlockedTexts.id, blocked));
    await sendTalentEmail({ event: "text_reviewed", id: blocked });
    expect(await sendTalentEmail({ event: "job_removed", id: job })).toEqual(skipped);
    await db.update(talentJobs).set({ status: "removed", adminReason: "Not a real job" }).where(eq(talentJobs.id, job));
    await sendTalentEmail({ event: "job_removed", id: job });
    expect(outbox.map(({ recipient, content }) => [recipient, content.props.kind, content.props.reason])).toEqual([
      [login(person), "job_invitation", null],
      [login(person), "text_refused", "Leave the number out."],
      [login(client), "job_removed", "Not a real job"],
    ]);
  });
});
