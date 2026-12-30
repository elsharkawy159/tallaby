import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { Access, CareersRole } from "./access.lib";
import type { MessageInput, TemplateInput } from "./messages.lib";

/** Templates and messages against a Postgres with 0246. Skipped when TEST_DATABASE_URL is unset. Everyone here is made up. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
vi.mock("@workspace/db/supabase/service", () => ({ getServiceClient: () => ({ storage: { from: () => ({ remove: async () => ({ error: null }) }) } }) }));

describe.skipIf(!TEST_DATABASE_URL)("messages (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let c: typeof import("./server");
  let hr: Access, recruiter: Access, other: Access, manager: Access, interviewer: Access, admin: Access;
  let jobId: string, otherJob: string, department: string, parent: string, formId: string, stageId: string;
  const candidates: string[] = [];
  const mark = `QA ${randomUUID().slice(0, 8)}`;

  async function member(roles: CareersRole[], job?: { jobId: string; role: "recruiter" | "hiring_manager" }): Promise<Access> {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false, email: `ms-${id}@example.test` });
    await d.db.insert(d.hrMembers).values({ userId: id, name: `QA ${roles[0]}`, roles });
    if (job) await d.db.insert(d.hrJobMembers).values({ userId: id, ...job });
    return (await c.getAccess(id))!;
  }
  async function applicant(name = "Sara Ahmed") {
    const email = `ms-${randomUUID()}@example.test`;
    const [person] = await d.db.insert(d.hrCandidates).values({ email, fullName: name, phone: "01012345678", locale: "en" }).returning({ id: d.hrCandidates.id });
    candidates.push(person!.id);
    const [application] = await d.db.insert(d.hrApplications).values({ jobId, candidateId: person!.id, formVersionId: formId, stageId, fullName: name, phone: "01012345678", locale: "en", source: "direct", privacyVersion: "x" }).returning({ id: d.hrApplications.id });
    return { candidateId: person!.id, id: application!.id, email };
  }
  const template = (over: Partial<TemplateInput> = {}): TemplateInput => ({ channel: "email", category: "other", name: mark, departmentId: null, jobId: null, subject: { ar: "", en: "About {job}" }, body: { ar: "", en: "Hi {first_name}" }, ...over });
  const message = (over: Partial<MessageInput> = {}): MessageInput => ({ id: randomUUID(), channel: "email", locale: "en", subject: "Hi", body: "Hello Sara", template: null, ...over });
  const mine = async (access: Access) => (await c.listTemplates(access)).filter(({ name }) => name.startsWith(mark));
  const queued = (applicationId: string) => d.db.select().from(d.hrEmails).where(d.eq(d.hrEmails.applicationId, applicationId));

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    c = await import("./server");
    [{ id: parent }] = (await d.db.insert(d.hrDepartments).values({ nameAr: mark, nameEn: mark }).returning({ id: d.hrDepartments.id })) as [{ id: string }];
    [{ id: department }] = (await d.db.insert(d.hrDepartments).values({ nameAr: mark, nameEn: mark, parentId: parent }).returning({ id: d.hrDepartments.id })) as [{ id: string }];
    const job = async (departmentId: string | null) => (await d.db.insert(d.hrJobs).values({ slug: `ms-${randomUUID()}`, titleAr: "مصمم", titleEn: "Designer", departmentId, form: { steps: false, sections: [] } as never, scorecard: [] }).returning({ id: d.hrJobs.id }))[0]!.id;
    [jobId, otherJob] = [await job(department), await job(null)];
    stageId = (await d.db.insert(d.hrJobStages).values({ jobId, kind: "applied", nameAr: "a", nameEn: "a", position: 0 }).returning({ id: d.hrJobStages.id }))[0]!.id;
    formId = (await d.db.insert(d.hrFormVersions).values({ jobId, version: 1, definition: { steps: false, sections: [] } as never }).returning({ id: d.hrFormVersions.id }))[0]!.id;
    [hr, recruiter, other, manager, interviewer, admin] = [
      await member(["hr_manager"]),
      await member(["recruiter"], { jobId, role: "recruiter" }),
      await member(["recruiter"], { jobId: otherJob, role: "recruiter" }),
      await member(["hiring_manager"], { jobId, role: "hiring_manager" }),
      await member(["interviewer"]),
      await member(["admin"]),
    ];
  }, 120_000);
  afterAll(async () => {
    if (!jobId) return;
    await d.db.delete(d.hrMessageTemplates).where(d.sql`${d.hrMessageTemplates.name} LIKE ${`${mark}%`}`);
    await d.db.delete(d.hrApplications).where(d.eq(d.hrApplications.jobId, jobId));
    for (const id of [jobId, otherJob]) await d.db.delete(d.hrJobs).where(d.eq(d.hrJobs.id, id));
    for (const id of candidates) await d.db.delete(d.hrCandidates).where(d.eq(d.hrCandidates.id, id));
    for (const id of [department, parent]) await d.db.delete(d.hrDepartments).where(d.eq(d.hrDepartments.id, id));
    for (const { userId } of [hr, recruiter, other, manager, interviewer, admin]) await d.db.execute(d.sql`DELETE FROM auth.users WHERE id = ${userId}`);
  }, 60_000);

  it("lets HR change every template and a recruiter only those of their jobs", async () => {
    expect(await c.saveTemplate(recruiter, null, template())).toEqual({ ok: false, error: "not_allowed" });
    expect(await c.saveTemplate(recruiter, null, template({ jobId: otherJob }))).toEqual({ ok: false, error: "not_allowed" });
    for (const nobody of [manager, interviewer, admin]) {
      expect(await c.saveTemplate(nobody, null, template({ jobId }))).toEqual({ ok: false, error: "not_allowed" });
      expect(await c.listTemplates(nobody)).toEqual([]);
    }
    expect(await c.saveTemplate(recruiter, null, template({ jobId, name: `${mark} job` }))).toEqual({ ok: true });
    expect(await c.saveTemplate(hr, null, template({ name: `${mark} all` }))).toEqual({ ok: true });
    expect((await mine(hr)).map(({ mayChange }) => mayChange)).toEqual([true, true]);
    expect((await mine(recruiter)).map(({ name, mayChange }) => [name.slice(mark.length + 1), mayChange]).sort()).toEqual([["all", false], ["job", true]]);
    expect((await mine(other)).map(({ name }) => name.slice(mark.length + 1))).toEqual(["all"]);
    const all = (await mine(hr)).find(({ jobId: job }) => !job)!;
    expect(await c.saveTemplate(recruiter, all, template({ jobId }))).toEqual({ ok: false, error: "not_allowed" });
    expect(await c.archiveTemplate(recruiter, all.id)).toEqual({ ok: false, error: "not_allowed" });
    const own = (await mine(hr)).find(({ jobId: job }) => job)!;
    expect(await c.listTemplateVersions(other, own.id)).toEqual({ ok: false, error: "not_found" });
  });

  it("keeps every text a template had, and refuses a change to one that moved on", async () => {
    await c.saveTemplate(hr, null, template({ name: `${mark} versions` }));
    const find = async () => (await mine(hr)).find(({ name }) => name.startsWith(`${mark} versions`))!;
    const first = await find();
    expect(await c.saveTemplate(hr, first, template({ name: `${mark} versions`, body: { ar: "", en: "New {first_name}" } }))).toEqual({ ok: true });
    expect(await c.saveTemplate(hr, first, template({ name: `${mark} versions` }))).toEqual({ ok: false, error: "stale" });
    // A new name is not a new text.
    expect(await c.saveTemplate(hr, await find(), template({ name: `${mark} versions 2`, body: { ar: "", en: "New {first_name}" } }))).toEqual({ ok: true });
    expect(await find()).toMatchObject({ version: 2, name: `${mark} versions 2` });
    const history = await c.listTemplateVersions(hr, first.id);
    expect(history.ok && history.versions.map(({ version, body }) => [version, body.en])).toEqual([[2, "New {first_name}"], [1, "Hi {first_name}"]]);
    await expect(d.db.update(d.hrMessageTemplateVersions).set({ bodyEn: "x" }).where(d.eq(d.hrMessageTemplateVersions.templateId, first.id))).rejects.toThrow();
    expect(await c.archiveTemplate(hr, first.id)).toEqual({ ok: true });
    expect(await find()).toBeUndefined();
  });

  it("still changes a template of a department that was put away, but makes no new one for it", async () => {
    const [gone] = await d.db.insert(d.hrDepartments).values({ nameAr: mark, nameEn: mark }).returning({ id: d.hrDepartments.id });
    const input = template({ name: `${mark} gone`, departmentId: gone!.id });
    expect(await c.saveTemplate(hr, null, input)).toEqual({ ok: true });
    await d.db.update(d.hrDepartments).set({ archivedAt: new Date().toISOString() }).where(d.eq(d.hrDepartments.id, gone!.id));
    const kept = (await mine(hr)).find(({ name }) => name === input.name)!;
    expect(await c.saveTemplate(hr, kept, { ...input, body: { ar: "", en: "Fixed" } })).toEqual({ ok: true });
    expect(await c.saveTemplate(hr, null, input)).toEqual({ ok: false, error: "invalid" });
    await d.db.delete(d.hrMessageTemplates).where(d.eq(d.hrMessageTemplates.id, kept.id));
    await d.db.delete(d.hrDepartments).where(d.eq(d.hrDepartments.id, gone!.id));
  });

  it("offers the templates that fit the job, nearest first, and fills them from the application", async () => {
    await c.saveTemplate(hr, null, template({ name: `${mark} fit all` }));
    await c.saveTemplate(hr, null, template({ name: `${mark} fit parent`, departmentId: parent }));
    await c.saveTemplate(hr, null, template({ name: `${mark} fit job`, jobId }));
    await c.saveTemplate(hr, null, template({ name: `${mark} fit other`, jobId: otherJob }));
    const person = await applicant();
    const composer = (await c.getComposer(recruiter, person.id))!;
    expect(composer.templates.filter(({ name }) => name.startsWith(`${mark} fit`)).map(({ name }) => name.slice(mark.length + 5))).toEqual(["job", "parent", "all"]);
    expect(composer.values.en).toMatchObject({ first_name: "Sara", full_name: "Sara Ahmed", job: "Designer", company: "Tallaby", recruiter: "QA recruiter", interview_day: null, interview_time: null, interview_link: null });
    expect(composer.values.en.application_link).toMatch(new RegExp(`/en/my-applications/${person.id}$`));
    expect(composer.values.ar.job).toBe("مصمم");
    expect(composer.locale).toBe("en");
    expect(composer.replyTo).toBe(`ms-${recruiter.userId}@example.test`);
    await d.db.insert(d.hrInterviews).values({ applicationId: person.id, kind: "hr", mode: "online", startsAt: "2090-01-05T12:30:00Z", minutes: 45, timezone: "Asia/Dubai", place: "https://meet.example/a" });
    expect((await c.getComposer(recruiter, person.id))!.values.en).toMatchObject({ interview_time: expect.stringContaining("Dubai"), interview_link: "https://meet.example/a" });
  });

  it("queues an email once, however often it is pressed", async () => {
    const person = await applicant();
    const input = message();
    expect(await Promise.all([c.sendMessage(recruiter, person.id, input), c.sendMessage(recruiter, person.id, input)])).toEqual([{ ok: true }, { ok: true }]);
    expect((await queued(person.id)).map(({ kind, messageId }) => [kind, messageId])).toEqual([["message", input.id]]);
    // The same id can't be used for someone else.
    expect(await c.sendMessage(recruiter, (await applicant()).id, input)).toEqual({ ok: false, error: "invalid" });
    expect(await c.messagesOf(recruiter, person.id)).toMatchObject([{ body: "Hello Sara", by: "QA recruiter", status: "waiting" }]);
  });

  it("shows what the provider said, and never more", async () => {
    const person = await applicant();
    await c.sendMessage(hr, person.id, message());
    await c.sendMessage(hr, person.id, message({ channel: "whatsapp", subject: "" }));
    const [mail] = await queued(person.id);
    const status = async () => (await c.messagesOf(hr, person.id)).map(({ channel, status: is }) => `${channel}:${is}`).sort();
    expect(await status()).toEqual(["email:waiting", "whatsapp:opened"]);
    await d.db.insert(d.emailDeliveries).values({ emailType: "careers_message", referenceId: mail!.id, recipient: person.email, status: "bounced" });
    expect(await status()).toEqual(["email:bounced", "whatsapp:opened"]);
  });

  it("lets only people who manage the application write, or read what was written", async () => {
    const person = await applicant();
    await d.db.insert(d.hrReviewers).values({ applicationId: person.id, userId: interviewer.userId });
    await c.sendMessage(hr, person.id, message());
    for (const nobody of [other, manager, interviewer, admin]) {
      expect(await c.getComposer(nobody, person.id)).toBeNull();
      expect(await c.sendMessage(nobody, person.id, message())).toEqual({ ok: false, error: "not_found" });
      expect(await c.messagesOf(nobody, person.id)).toEqual([]);
    }
    expect(await queued(person.id)).toHaveLength(1);
  });

  it("forgets the messages with the person, and nobody can write to them again", async () => {
    const person = await applicant();
    await c.sendMessage(hr, person.id, message());
    const [mail] = await queued(person.id);
    const [log] = await d.db.insert(d.emailDeliveries).values({ emailType: "careers_message", referenceId: mail!.id, recipient: person.email }).returning({ id: d.emailDeliveries.id });
    expect(await c.eraseCandidate(hr, person.candidateId)).toEqual({ ok: true });
    expect(await d.db.select().from(d.hrMessages).where(d.eq(d.hrMessages.applicationId, person.id))).toEqual([]);
    expect(await queued(person.id)).toEqual([]);
    expect(await d.db.delete(d.emailDeliveries).where(d.eq(d.emailDeliveries.id, log!.id)).returning({ recipient: d.emailDeliveries.recipient })).toEqual([{ recipient: "erased" }]);
    expect(await c.sendMessage(hr, person.id, message())).toEqual({ ok: false, error: "not_found" });
  });

  it("stops at 200 emails a day from one person", async () => {
    const person = await applicant();
    await d.db.insert(d.hrMessages).values(Array.from({ length: 200 }, () => ({ id: randomUUID(), applicationId: person.id, channel: "email", locale: "en", subject: "S", body: "B", sentBy: other.userId, sentByName: "QA" })));
    await d.db.update(d.hrMessages).set({ sentBy: recruiter.userId }).where(d.eq(d.hrMessages.applicationId, person.id));
    expect(await c.sendMessage(recruiter, person.id, message())).toEqual({ ok: false, error: "too_many" });
    expect(await c.sendMessage(hr, person.id, message())).toEqual({ ok: true });
  });
});
