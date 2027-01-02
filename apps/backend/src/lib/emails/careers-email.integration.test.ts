import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { db, emailDeliveries, eq, hrApplications, hrCandidates, hrEmails, hrFormVersions, hrInterviewers, hrInterviews, hrJobs, hrJobStages, hrMembers, hrMessages, inArray, sql, users } from "@workspace/db";
import { createCandidateCode } from "@workspace/lib/careers/server";

// Only the provider is faked.
type Mail = { to: string; subject: string; idempotencyKey: string; content: { props: Record<string, unknown> }; attachments?: { filename: string; content: string; contentType: string }[] };
const box = vi.hoisted(() => ({ mails: [] as unknown[], fail: false }));
vi.mock("../resend", () => ({
  defaultSender: () => ({ name: "Tallaby", email: "sender@example.test" }),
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
    expect(mine()[0]).toMatchObject({ subject: "We received your application for Designer", idempotencyKey: `careers_application_received:${mailId}` });
    expect(mine()[0]!.content.props.url).toContain(`/en/my-applications/${applicationId}`);
  });

  describe("written by the team", () => {
    const [author, authorEmail] = [randomUUID(), `qa-${randomUUID()}@example.test`];
    beforeAll(async () => {
      await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${author}, ${authorEmail})`);
      await db.insert(users).values({ id: author, isGuest: false, email: authorEmail }).onConflictDoNothing();
      await db.insert(hrMembers).values({ userId: author, name: "QA", roles: ["recruiter"] });
    });
    afterAll(() => db.execute(sql`DELETE FROM auth.users WHERE id = ${author}`));
    const write = async () => {
      const id = randomUUID();
      await db.insert(hrMessages).values({ id, applicationId, channel: "email", locale: "ar", subject: "S", body: "B", sentBy: author, sentByName: "QA" });
      await db.insert(hrEmails).values({ kind: "message", applicationId, messageId: id });
    };

    it("goes to the applicant once, in the language it was written in, and answers go to its author", async () => {
      await write();
      await sendCareersEmails();
      await sendCareersEmails();
      expect(mine()).toHaveLength(1);
      expect(mine()[0]).toMatchObject({ subject: "S", replyTo: authorEmail, content: { props: { locale: "ar", body: "B" } } });
    });

    it("gives no address of someone who left the team", async () => {
      await db.delete(hrMembers).where(eq(hrMembers.userId, author));
      await write();
      await sendCareersEmails();
      expect(mine()).toHaveLength(1);
      expect(mine()[0]).not.toHaveProperty("replyTo");
    });
  });

  describe("about an interview", () => {
    const [memberId, teamEmail] = [randomUUID(), `qa-${randomUUID()}@example.test`];
    const team = () => (box.mails as Mail[]).filter(({ to }) => to === teamEmail);
    let interviewId: string;
    const queue = (kind: string, to: string | null = null, over: object = {}) => db.insert(hrEmails).values({ kind, applicationId, interviewId, memberId: to, ...over });
    beforeAll(async () => {
      await db.execute(sql`INSERT INTO auth.users (id, email) VALUES (${memberId}, ${teamEmail})`);
      await db.insert(users).values({ id: memberId, isGuest: false, email: teamEmail, preferredLanguage: "ar" }).onConflictDoUpdate({ target: users.id, set: { preferredLanguage: "ar" } });
      await db.insert(hrMembers).values({ userId: memberId, name: "QA", roles: ["interviewer"] });
      [{ id: interviewId }] = (await db.insert(hrInterviews).values({ applicationId, kind: "hr", mode: "online", startsAt: "2030-01-05T12:30:00Z", minutes: 45, timezone: "Asia/Dubai", place: "https://meet.example/a", instructions: "Smile" }).returning({ id: hrInterviews.id })) as [{ id: string }];
      await db.insert(hrInterviewers).values({ interviewId, userId: memberId });
    });
    beforeEach(() => db.delete(hrEmails).where(eq(hrEmails.interviewId, interviewId)));
    afterAll(async () => {
      await db.delete(emailDeliveries).where(eq(emailDeliveries.recipient, teamEmail));
      await db.execute(sql`DELETE FROM auth.users WHERE id = ${memberId}`);
    });

    it("tells each their own time, with a file for their calendar and no name", async () => {
      await queue("interview_scheduled");
      await queue("interview_scheduled", memberId);
      await sendCareersEmails();
      await sendCareersEmails();
      expect([mine().length, team().length]).toEqual([1, 1]);
      expect(mine()[0]).toMatchObject({ subject: "Your interview for Designer", content: { props: { time: "4:30 pm", city: "Dubai", place: "https://meet.example/a" } } });
      expect(team()[0]).toMatchObject({ subject: "لديك مقابلة لوظيفة مصمم", content: { props: { city: "القاهرة" } } });
      expect(team()[0]!.content.props.url).toContain(`/team/applications/${applicationId}`);
      const [file] = mine()[0]!.attachments!;
      expect(file).toMatchObject({ filename: "interview.ics", contentType: "text/calendar; charset=utf-8; method=REQUEST" });
      expect(file!.content).toContain("DTSTART:20300105T123000Z");
      expect(file!.content.replace(/\r\n /g, "")).toContain(`mailto:${email}`);
      expect(JSON.stringify([...mine(), ...team()])).not.toContain("01012345678");
    });

    it("takes it out of the calendar when it is off, and a reminder brings no file", async () => {
      await queue("interview_cancelled");
      await queue("interview_reminder", memberId);
      await sendCareersEmails();
      expect(mine()[0]!.attachments![0]!.contentType).toContain("method=CANCEL");
      expect(team()[0]!.attachments).toBeUndefined();
    });

    it("waits for its time, and says nothing too late or to someone who left hiring", async () => {
      const ago = (hours: number) => new Date(Date.now() - hours * 3_600_000).toISOString();
      await queue("interview_reminder", null, { nextAttemptAt: "2030-01-04T12:30:00Z", dueAt: "2030-01-04T12:30:00Z" });
      await queue("interview_changed", null, { nextAttemptAt: ago(30), dueAt: ago(30) });
      await db.update(hrMembers).set({ roles: ["admin"] }).where(eq(hrMembers.userId, memberId));
      await queue("interview_changed", memberId);
      await sendCareersEmails();
      expect([...mine(), ...team()]).toEqual([]);
      // No role of their own: only a Tallaby admin's account opens the team to them.
      await db.update(hrMembers).set({ roles: [] }).where(eq(hrMembers.userId, memberId));
      await sendCareersEmails();
      expect(team()).toEqual([]);
      await db.update(users).set({ role: "admin", isVerified: true }).where(eq(users.id, memberId));
      await sendCareersEmails();
      expect(team()).toHaveLength(1);
      await db.update(users).set({ role: "customer" }).where(eq(users.id, memberId));
      box.mails.length = 0;
      await db.update(hrMembers).set({ roles: ["interviewer"] }).where(eq(hrMembers.userId, memberId));
      await db.update(hrInterviews).set({ startsAt: ago(1) }).where(eq(hrInterviews.id, interviewId));
      await sendCareersEmails();
      expect([...mine(), ...team()]).toEqual([]);
    });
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
