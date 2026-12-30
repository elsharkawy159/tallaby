import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emailDeliveries, eq, hrApplications, hrCandidates, hrEmails, hrFormVersions, hrJobs, hrJobStages, inArray, sql } from "@workspace/db";
import { createCandidateCode } from "@workspace/lib/careers/server";

// Only the provider is faked.
type Mail = { to: string; subject: string; idempotencyKey: string; content: { props: Record<string, unknown> } };
const box = vi.hoisted(() => ({ mails: [] as unknown[], fail: false }));
vi.mock("../resend", () => ({
  sendEmail: async (mail: Mail) => {
    if (box.fail) throw new Error("mail service down");
    box.mails.push(mail);
    return { id: `qa-${randomUUID()}` };
  },
}));

import { app } from "../../api/hono-app";
import { sendCareersEmails, sendCareersSignInCode } from "./careers-email";

describe.skipIf(!process.env.TEST_DATABASE_URL)("careers emails (database)", { timeout: 60_000 }, () => {
  const email = `qa-${randomUUID()}@example.test`;
  const mine = () => (box.mails as Mail[]).filter(({ to }) => to === email);
  let jobId: string, candidateId: string, mailId: string, applicationId: string;

  beforeAll(async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    [{ id: jobId }] = (await db.insert(hrJobs).values({ slug: `qa-${randomUUID()}`, titleAr: "مصمم", titleEn: "Designer", form: {} as never, scorecard: [] }).returning({ id: hrJobs.id })) as [{ id: string }];
    const [stage] = await db.insert(hrJobStages).values({ jobId, kind: "applied", nameAr: "أ", nameEn: "a", position: 0 }).returning({ id: hrJobStages.id });
    const [form] = await db.insert(hrFormVersions).values({ jobId, version: 1, definition: {} as never }).returning({ id: hrFormVersions.id });
    [{ id: candidateId }] = (await db.insert(hrCandidates).values({ email, fullName: "QA", phone: "01012345678", locale: "en" }).returning({ id: hrCandidates.id })) as [{ id: string }];
    [{ id: applicationId }] = (await db.insert(hrApplications).values({ jobId, candidateId, formVersionId: form!.id, stageId: stage!.id, fullName: "QA", phone: "01012345678", locale: "en", source: "direct", privacyVersion: "x" }).returning({ id: hrApplications.id })) as [{ id: string }];
    [{ id: mailId }] = (await db.insert(hrEmails).values({ kind: "application_received", applicationId }).returning({ id: hrEmails.id })) as [{ id: string }];
  });
  beforeEach(() => Object.assign(box, { mails: [], fail: false }));
  afterAll(async () => {
    await db.delete(emailDeliveries).where(eq(emailDeliveries.recipient, email));
    await db.delete(hrApplications).where(eq(hrApplications.jobId, jobId));
    await db.delete(hrJobs).where(inArray(hrJobs.id, [jobId]));
    await db.delete(hrCandidates).where(eq(hrCandidates.id, candidateId));
  });

  it("tries again after a failure, then sends once", async () => {
    box.fail = true;
    await sendCareersEmails();
    box.fail = false;
    await sendCareersEmails();
    expect(mine()).toHaveLength(0);
    await db.update(hrEmails).set({ nextAttemptAt: sql`now()` as unknown as string }).where(eq(hrEmails.id, mailId));
    await sendCareersEmails();
    await db.update(hrEmails).set({ nextAttemptAt: sql`now()` as unknown as string }).where(eq(hrEmails.id, mailId));
    await sendCareersEmails();
    expect(mine()).toHaveLength(1);
    expect(mine()[0]).toMatchObject({ subject: "We got your application for Designer", idempotencyKey: `careers_application_received:${mailId}` });
    expect(mine()[0]!.content.props.url).toContain(`/en/my-applications/${applicationId}`);
  });

  it("mails a code to the candidate's own address, once, and only while it is open", async () => {
    const { id, code } = (await createCandidateCode(email, "secret"))!;
    expect(await sendCareersSignInCode({ codeId: id, code, locale: "ar" })).toMatchObject({ status: "sent" });
    expect(await sendCareersSignInCode({ codeId: id, code })).toMatchObject({ status: "duplicate" });
    expect(await sendCareersSignInCode({ codeId: randomUUID(), code })).toMatchObject({ status: "skipped" });
    expect(mine().map(({ content }) => content.props.code)).toEqual([code]);
  });

  it("is a route only the apps can call", async () => {
    const answer = await app.request("/api/emails/careers-sign-in-code", { method: "POST", body: JSON.stringify({ codeId: randomUUID(), code: "123456" }), headers: { "Content-Type": "application/json" } });
    expect(answer.status).toBeGreaterThanOrEqual(401);
    expect(answer.status).not.toBe(404);
  });
});
