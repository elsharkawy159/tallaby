import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { Access, CareersRole } from "./access.lib";
import { wallTime, type InterviewInput } from "./interviews.lib";

/** Interviews against a Postgres with 0245. Skipped when TEST_DATABASE_URL is unset. Everyone here is made up. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({ storage: { from: () => ({ remove: async () => ({ error: null }) }) } }) }));

describe.skipIf(!TEST_DATABASE_URL)("interviews (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let c: typeof import("./server");
  let hr: Access, interviewer: Access, second: Access, admin: Access;
  let jobId: string, formId: string;
  const stages: Record<string, string> = {};
  const candidates: string[] = [];
  let day = 0;

  async function member(roles: CareersRole[]): Promise<Access> {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false, email: `iv-${id}@example.test` });
    await d.db.insert(d.hrMembers).values({ userId: id, name: `QA ${roles[0]}`, roles });
    return (await c.getAccess(id))!;
  }
  /** Someone new who applied. */
  async function applicant() {
    const [person] = await d.db.insert(d.hrCandidates).values({ email: `iv-${randomUUID()}@example.test`, fullName: "QA Person", phone: "01012345678", locale: "en" }).returning({ id: d.hrCandidates.id });
    candidates.push(person!.id);
    const [application] = await d.db.insert(d.hrApplications).values({ jobId, candidateId: person!.id, formVersionId: formId, stageId: stages.applied!, fullName: "QA Person", phone: "01012345678", locale: "en", source: "direct", privacyVersion: "x" }).returning({ id: d.hrApplications.id });
    return { candidateId: person!.id, id: application!.id };
  }
  /** Each on a day of its own, so tests don't clash. */
  const plan = (over: Partial<InterviewInput> = {}): InterviewInput => ({ kind: "hr", mode: "online", at: wallTime(Date.now() + (3 + day++) * 86_400_000, "Africa/Cairo"), minutes: 45, timezone: "Africa/Cairo", place: "https://meet.example/a", instructions: "Bring nothing", interviewers: [interviewer.userId], ...over });
  const mails = async (interviewId: string) => (await d.db.select().from(d.hrEmails).where(d.eq(d.hrEmails.interviewId, interviewId))).map(({ kind, memberId, sentAt }) => `${kind.replace("interview_", "")}:${memberId === null ? "applicant" : memberId === interviewer.userId ? "first" : memberId === second.userId ? "second" : "hr"}${sentAt ? ":sent" : ""}`).sort();
  const markSent = (interviewId: string) => d.db.execute(d.sql`UPDATE hr_emails SET sent_at = now(), attempts = 1 WHERE interview_id = ${interviewId} AND kind <> 'interview_reminder'`);
  async function arranged(over: Partial<InterviewInput> = {}) {
    const person = await applicant();
    const input = plan(over);
    expect(await c.scheduleInterview(hr, person.id, input)).toEqual({ ok: true });
    const [view] = await c.interviewsOf(hr, person.id);
    return { person, input, view: view! };
  }
  /** As if its time had come. */
  const begin = (id: string) => d.db.execute(d.sql`UPDATE hr_interviews SET starts_at = now() - interval '5 minutes' WHERE id = ${id}`);

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    c = await import("./server");
    [hr, interviewer, second, admin] = [await member(["hr_manager"]), await member(["interviewer"]), await member(["interviewer"]), await member(["admin"])];
    [{ id: jobId }] = (await d.db.insert(d.hrJobs).values({ slug: `iv-${randomUUID()}`, titleAr: "مصمم", titleEn: "Designer", form: { steps: false, sections: [] } as never, scorecard: [] }).returning({ id: d.hrJobs.id })) as [{ id: string }];
    for (const [position, kind] of ["applied", "interview", "rejected", "withdrawn"].entries()) stages[kind] = (await d.db.insert(d.hrJobStages).values({ jobId, kind, nameAr: kind, nameEn: kind, position }).returning({ id: d.hrJobStages.id }))[0]!.id;
    formId = (await d.db.insert(d.hrFormVersions).values({ jobId, version: 1, definition: { steps: false, sections: [] } as never }).returning({ id: d.hrFormVersions.id }))[0]!.id;
  }, 120_000);
  afterAll(async () => {
    if (!jobId) return;
    await d.db.delete(d.hrApplications).where(d.eq(d.hrApplications.jobId, jobId));
    await d.db.delete(d.hrJobs).where(d.eq(d.hrJobs.id, jobId));
    await d.db.delete(d.hrCandidates).where(d.inArray(d.hrCandidates.id, candidates));
  }, 120_000);

  it("tells the applicant and the interviewer, and opens the application to them", async () => {
    const { person, view } = await arranged();
    expect(await mails(view.id)).toEqual(["reminder:applicant", "reminder:first", "scheduled:applicant", "scheduled:first"]);
    expect((await c.getApplication(interviewer, person.id))?.rights).toMatchObject({ see: true, contact: false, notes: false });
    expect(await c.getApplication(second, person.id)).toBeNull();
    expect((await c.interviewsOf(interviewer, person.id))[0]).toMatchObject({ mine: true, manage: false, name: "QA Person" });
    expect(await c.interviewsOf(second, person.id)).toEqual([]);
    expect(await c.interviewsOf(admin, person.id)).toEqual([]);
    expect(await c.getInterview(second, view.id)).toBeNull();
  });

  it("is arranged only by who manages the application, for people who can interview, in the future", async () => {
    const { id } = await applicant();
    expect(await c.scheduleInterview(interviewer, id, plan())).toEqual({ ok: false, error: "not_found" });
    expect(await c.scheduleInterview(admin, id, plan())).toEqual({ ok: false, error: "not_found" });
    expect(await c.scheduleInterview(hr, id, plan({ interviewers: [admin.userId] }))).toEqual({ ok: false, error: "invalid" });
    expect(await c.scheduleInterview(hr, id, plan({ place: "javascript:alert(1)" }))).toEqual({ ok: false, error: "invalid" });
    expect(await c.scheduleInterview(hr, id, plan({ at: "2026-01-05T10:00" }))).toEqual({ ok: false, error: "time_past" });
    expect(await c.interviewsOf(hr, id)).toEqual([]);
  });

  it("never puts someone in two places, also when both are asked at once", async () => {
    const [one, two] = [await applicant(), await applicant()];
    const input = plan();
    const results = await Promise.all([c.scheduleInterview(hr, one.id, input), c.scheduleInterview(hr, two.id, input)]);
    expect(results.filter(({ ok }) => ok)).toHaveLength(1);
    expect(results.find(({ ok }) => !ok)).toEqual({ ok: false, error: "busy" });
    const taken = results[0]!.ok ? one : two;
    expect(await c.scheduleInterview(hr, taken.id, { ...input, interviewers: [second.userId] })).toEqual({ ok: false, error: "busy" });
  });

  it("a change before anyone was told is the first news; after that it says so", async () => {
    const { person, input, view } = await arranged();
    const moved = { ...input, at: wallTime(Date.parse(view.startsAt) + 3_600_000, "Africa/Cairo") };
    expect(await c.changeInterview(hr, view.id, view.sequence, moved)).toEqual({ ok: true });
    expect(await mails(view.id)).toEqual(["reminder:applicant", "reminder:first", "scheduled:applicant", "scheduled:first"]);
    await markSent(view.id);
    expect(await c.changeInterview(hr, view.id, view.sequence, input)).toEqual({ ok: false, error: "stale" });
    expect(await c.changeInterview(interviewer, view.id, view.sequence + 1, input)).toEqual({ ok: false, error: "not_found" });
    // Another interviewer is news to the two of them only.
    expect(await c.changeInterview(hr, view.id, view.sequence + 1, { ...moved, interviewers: [second.userId] })).toEqual({ ok: true });
    expect((await mails(view.id)).filter((mail) => !mail.endsWith(":sent"))).toEqual(["cancelled:first", "reminder:applicant", "reminder:second", "scheduled:second"]);
    expect(await c.changeInterview(hr, view.id, view.sequence + 2, { ...moved, interviewers: [second.userId], place: "https://meet.example/b" })).toEqual({ ok: true });
    expect((await mails(view.id)).filter((mail) => !mail.endsWith(":sent"))).toEqual(["cancelled:first", "changed:applicant", "reminder:applicant", "reminder:second", "scheduled:second"]);
    expect((await c.interviewsOf(hr, person.id))[0]).toMatchObject({ sequence: 3, place: "https://meet.example/b" });
  });

  it("the applicant confirms or asks for another time, for their own interview only", async () => {
    const { person, input, view } = await arranged();
    const other = await applicant();
    expect(await c.answerInterview(other.candidateId, view.id, { reply: "confirmed", sequence: 0 })).toEqual({ ok: false, error: "not_found" });
    expect(await c.getOwnInterview(other.candidateId, view.id)).toBeNull();
    expect(await c.listOwnInterviews(other.candidateId, person.id)).toEqual([]);
    expect(await c.answerInterview(person.candidateId, view.id, { reply: "confirmed", sequence: 4 })).toEqual({ ok: false, error: "stale" });
    expect(await c.answerInterview(person.candidateId, view.id, { reply: "confirmed", sequence: 0 })).toEqual({ ok: true });
    expect(await c.answerInterview(person.candidateId, view.id, { reply: "change", note: "After 5, please", sequence: 0 })).toEqual({ ok: true });
    expect(await c.answerInterview(person.candidateId, view.id, { reply: "change", note: "After 6, please", sequence: 0 })).toEqual({ ok: true });
    expect((await mails(view.id)).filter((mail) => mail.startsWith("change_asked"))).toEqual(["change_asked:hr"]);
    expect((await c.interviewsOf(hr, person.id))[0]).toMatchObject({ reply: "change", replyNote: "After 6, please", status: "scheduled" });
    expect((await c.interviewsOf(interviewer, person.id))[0]!.replyNote).toBe("");
    const own = await c.listOwnInterviews(person.candidateId, person.id);
    expect(own).toHaveLength(1);
    expect(JSON.stringify(own)).not.toMatch(/interviewers|QA |replyNote/);
    // A new time needs a new answer.
    expect(await c.changeInterview(hr, view.id, 0, { ...input, at: wallTime(Date.parse(view.startsAt) + 7_200_000, "Africa/Cairo") })).toEqual({ ok: true });
    expect((await c.interviewsOf(hr, person.id))[0]).toMatchObject({ reply: null, replyNote: "" });
  });

  it("must be called off before the applicant is turned down, and is called off when they leave", async () => {
    const { person, view } = await arranged();
    expect(await c.moveApplications(hr, [person.id], stages.rejected!)).toEqual({ ok: false, error: "interview_open" });
    expect(await c.setReviewers(hr, person.id, [])).toEqual({ ok: false, error: "interview_open" });
    await markSent(view.id);
    expect(await c.cancelInterview(hr, view.id, 0)).toEqual({ ok: true });
    expect(await mails(view.id)).toEqual(["cancelled:applicant", "cancelled:first", "scheduled:applicant:sent", "scheduled:first:sent"]);
    expect(await c.moveApplications(hr, [person.id], stages.rejected!)).toMatchObject({ ok: true });
    expect(await c.scheduleInterview(hr, person.id, plan())).toEqual({ ok: false, error: "ended" });

    const leaver = await arranged();
    // Nobody was told yet, so nobody hears of it.
    expect(await c.withdrawApplication(leaver.person.candidateId, leaver.person.id)).toEqual({ ok: true });
    expect(await mails(leaver.view.id)).toEqual([]);
    expect((await c.interviewsOf(hr, leaver.person.id))[0]!.status).toBe("cancelled");
  });

  it("says how it went only once it began, and the applicant doesn't see that", async () => {
    const { person, view } = await arranged();
    expect(await c.finishInterview(interviewer, view.id, "done")).toEqual({ ok: false, error: "not_yet" });
    await begin(view.id);
    expect(await c.finishInterview(second, view.id, "done")).toEqual({ ok: false, error: "not_found" });
    expect(await c.finishInterview(interviewer, view.id, "no_show")).toEqual({ ok: true });
    expect(await c.finishInterview(hr, view.id, "done")).toEqual({ ok: true });
    expect(await c.finishInterview(hr, view.id, "cancelled")).toEqual({ ok: false, error: "invalid" });
    expect((await c.listOwnInterviews(person.candidateId, person.id))[0]!.status).toBe("scheduled");
    expect(await c.changeInterview(hr, view.id, 0, plan())).toEqual({ ok: false, error: "stale" });
  });

  it("lists a week, all of it or only theirs", async () => {
    const { view } = await arranged({ interviewers: [second.userId] });
    const at = Date.parse(view.startsAt);
    const ids = async (access: Access, mine: boolean, from = at, to = at + 1) => (await c.listInterviews(access, { from, to, mine })).map(({ id }) => id);
    expect(await ids(hr, false)).toEqual([view.id]);
    expect([await ids(hr, true), await ids(second, true), await ids(interviewer, false), await ids(admin, false)]).toEqual([[], [view.id], [], []]);
    expect(await ids(hr, false, at + 1, at + 2)).toEqual([]);
    expect((await c.getOverview(admin)).interviews).toBe(0);
  });

  it("erasing someone leaves nothing they or others wrote about them", async () => {
    const { person, view } = await arranged();
    await c.answerInterview(person.candidateId, view.id, { reply: "change", note: "I have a doctor visit", sequence: 0 });
    await markSent(view.id);
    const [{ email }] = (await d.db.select({ email: d.hrCandidates.email }).from(d.hrCandidates).where(d.eq(d.hrCandidates.id, person.candidateId))) as [{ email: string }];
    const [log] = await d.db.insert(d.emailDeliveries).values({ emailType: "careers_interview_scheduled", referenceId: randomUUID(), recipient: email }).returning({ id: d.emailDeliveries.id });
    expect(await c.eraseCandidate(hr, person.candidateId)).toEqual({ ok: true });
    expect(await d.db.delete(d.emailDeliveries).where(d.eq(d.emailDeliveries.id, log!.id)).returning({ recipient: d.emailDeliveries.recipient })).toEqual([{ recipient: "erased" }]);
    expect(await c.scheduleInterview(hr, person.id, plan())).toEqual({ ok: false, error: "not_found" });
    const [left] = await d.db.select().from(d.hrInterviews).where(d.eq(d.hrInterviews.id, view.id));
    expect(left).toMatchObject({ status: "cancelled", place: "", instructions: "", replyNote: "" });
    expect(await mails(view.id)).toEqual(["cancelled:first"]);
    expect(await c.interviewsOf(hr, person.id)).toEqual([]);
  });
});
