import { randomUUID } from "node:crypto";
import { eq, inArray, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";
import type { Access, CareersRole } from "./access.lib";
import type { Answer, FormDefinition, Question } from "./form.lib";
import { newQuestion, standardQuestion } from "./form.lib";
import type { JobInput } from "./jobs.server";
import { readApplicationsQuery, type Filter } from "./filters.lib";

/** Hiring from a draft to a review, against a Postgres with 0244. Skipped when TEST_DATABASE_URL is unset. Everyone here is made up. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

const stored = vi.hoisted(() => new Set<string>());
vi.mock("@workspace/db/supabase/service", () => ({
  getServiceClient: () => ({
    storage: {
      from: () => ({
        upload: async (path: string) => (stored.add(path), { error: null }),
        remove: async (paths: string[]) => (paths.forEach((path) => stored.delete(path)), { error: null }),
        createSignedUrl: async (path: string) => ({ data: { signedUrl: `https://files.test/${path}` }, error: null }),
      }),
    },
  }),
}));

describe.skipIf(!TEST_DATABASE_URL)("careers (integration)", { timeout: 60_000 }, () => {
  const tag = randomUUID().slice(0, 8);
  const jobs: string[] = [];
  const newId = () => randomUUID();
  let d: typeof import("@workspace/db");
  let c: typeof import("./server");
  let hr: Access, recruiter: Access, manager: Access, interviewer: Access, admin: Access, outsider: Access;

  async function member(roles: CareersRole[]): Promise<Access> {
    const id = randomUUID();
    await createAuthUsers(id);
    await d.db.insert(d.users).values({ id, isGuest: false, email: `careers-${id}@example.test` });
    await d.db.insert(d.hrMembers).values({ userId: id, name: `QA ${roles[0]}`, roles });
    return (await c.getAccess(id))!;
  }
  const again = async (access: Access) => (await c.getAccess(access.userId))!;

  /* One job with a question of each filterable kind. */
  const words = (en: string) => ({ ar: `${en} ع`, en });
  const yesNo = newQuestion("yes_no", newId, { label: words("B2B before?"), required: true, preferred: { op: "equals", value: true } });
  const years = newQuestion("number", newId, { label: words("Years?"), min: 0 });
  const channels = newQuestion("multiple_choice", newId, { label: words("Channels?"), allowOther: true, options: ["WhatsApp", "Phone", "Visits"].map((en) => ({ id: newId(), label: words(en) })) });
  const why = newQuestion("long_text", newId, { label: words("Why us?") });
  const start = newQuestion("date", newId, { label: words("Start?") });
  const salary = { ...standardQuestion("expected_salary", newId), preferred: { op: "lte" as const, value: 5000 } };
  const cv = standardQuestion("cv", newId);
  const [whatsapp, phoneOption, visits] = channels.options.map(({ id }) => id) as [string, string, string];
  const form: FormDefinition = { steps: false, sections: [{ id: newId(), title: { ar: "", en: "" }, questions: [cv, yesNo, years, channels, why, start, salary] }] };
  const criteria = [{ id: newId(), name: "Talks well", description: "", weight: 60, explain: false }, { id: newId(), name: "Sells well", description: "", weight: 40, explain: true }];

  async function openJob(over: Partial<JobInput> = {}): Promise<string> {
    const made = await c.createJob(hr, { ar: "", en: `QA Job ${tag} ${jobs.length}` });
    if (!made.ok) throw new Error(made.error);
    jobs.push(made.id);
    const draft = (await c.getJob(hr, made.id))!;
    const { id: _id, status: _s, revision, applications: _a, formLive: _f, ...input } = draft;
    const saved = await c.saveJob(hr, made.id, revision, { ...input, description: { ar: "", en: "<p>Sell things.</p>" }, location: "Cairo", form, scorecard: criteria, recruiters: [recruiter.userId], managers: [manager.userId], ...over });
    if (!saved.ok) throw new Error(saved.error);
    const live = await c.moveJob(hr, made.id, saved.revision, "published");
    if (!live.ok) throw new Error(live.error);
    [recruiter, manager] = [await again(recruiter), await again(manager)];
    return made.id;
  }
  const slugOf = async (id: string) => (await d.db.select({ slug: d.hrJobs.slug }).from(d.hrJobs).where(eq(d.hrJobs.id, id)))[0]!.slug;

  async function apply(jobId: string, who: string, answers: Record<string, object>, over: object = {}) {
    const slug = await slugOf(jobId);
    const file = await c.uploadFile(slug, cv.id, { name: `${who}.pdf`, bytes: Buffer.from("%PDF-1.7 QA") });
    if ("problem" in file) throw new Error(file.problem);
    const result = await c.submitApplication({
      slug, versionId: (await c.getPublicForm(jobId))!.versionId, name: `QA ${who}`, email: `${who}-${tag}@example.test`, phone: "01012345678", phoneCountry: "EG", agreed: true, source: "direct", locale: "en",
      answers: { [cv.id]: { file: { id: file.id, secret: file.secret } }, ...answers }, ...over,
    });
    return { result, file };
  }
  const applicationOf = async (jobId: string, who: string) =>
    (await d.db.select({ id: d.hrApplications.id, candidateId: d.hrApplications.candidateId }).from(d.hrApplications).innerJoin(d.hrCandidates, eq(d.hrCandidates.id, d.hrApplications.candidateId)).where(sql`${d.hrApplications.jobId} = ${jobId} AND ${d.hrCandidates.email} = ${`${who}-${tag}@example.test`}`))[0]!;

  let main: string;
  const people = {
    amal: { [yesNo.id]: { yes: true }, [years.id]: { text: "3" }, [channels.id]: { options: [whatsapp, phoneOption] }, [why.id]: { text: "I love selling" }, [start.id]: { text: "2027-02-01" }, [salary.id]: { text: "4,000" } },
    basma: { [yesNo.id]: { yes: false }, [years.id]: { text: "1" }, [channels.id]: { options: [visits] }, [salary.id]: { text: "9000" } },
    dina: { [yesNo.id]: { yes: true }, [channels.id]: { options: [whatsapp] }, [why.id]: { text: "100% sure_thing" } },
  };

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    c = await import("./server");
    [hr, recruiter, manager, interviewer, admin, outsider] = [await member(["hr_manager"]), await member(["recruiter"]), await member(["hiring_manager"]), await member(["interviewer"]), await member(["admin"]), await member(["recruiter"])];
    main = await openJob();
    for (const [who, answers] of Object.entries(people)) expect((await apply(main, who, answers)).result).toEqual({ ok: true });
  }, 120_000);

  afterAll(async () => {
    if (!d || jobs.length === 0) return;
    await d.db.delete(d.hrApplications).where(inArray(d.hrApplications.jobId, jobs));
    await d.db.delete(d.hrJobs).where(inArray(d.hrJobs.id, jobs));
    await d.db.delete(d.hrCandidates).where(sql`${d.hrCandidates.email} LIKE ${`%${tag}@example.test`} OR ${d.hrCandidates.erasedAt} IS NOT NULL`);
  }, 120_000);

  const names = async (access: Access, over: Partial<ReturnType<typeof readApplicationsQuery>> = {}) =>
    (await c.listApplications(access, { ...readApplicationsQuery(new URLSearchParams()), jobId: main, sorts: [{ by: "name", down: false }], ...over })).rows.map(({ name }) => name.replace("QA ", ""));

  describe("filters", () => {
    const cases: [string, Filter[], string[]][] = [
      ["yes", [{ field: yesNo.id, op: "equals", value: true }], ["amal", "dina"]],
      ["more than one year", [{ field: years.id, op: "gt", value: 1 }], ["amal"]],
      ["not three years leaves out who didn't say", [{ field: years.id, op: "not_equals", value: 3 }], ["basma"]],
      ["salary between", [{ field: salary.id, op: "between", value: [3500, 5000] }], ["amal"]],
      ["salary as a standard field", [{ field: "expected_salary", op: "gte", value: 5000 }], ["basma"]],
      ["includes any", [{ field: channels.id, op: "any", value: [whatsapp, visits] }], ["amal", "basma", "dina"]],
      ["includes all", [{ field: channels.id, op: "all", value: [whatsapp, phoneOption] }], ["amal"]],
      ["includes none", [{ field: channels.id, op: "not_contains", value: [whatsapp] }], ["basma"]],
      ["contains, any case", [{ field: why.id, op: "contains", value: "LOVE" }], ["amal"]],
      ["% and _ are plain letters", [{ field: why.id, op: "contains", value: "0% sure_t" }], ["dina"]],
      ["a lone % finds only itself", [{ field: why.id, op: "contains", value: "%" }], ["dina"]],
      ["date", [{ field: start.id, op: "lte", value: "2027-02-01" }], ["amal"]],
      ["answered", [{ field: start.id, op: "answered" }], ["amal"]],
      ["unanswered", [{ field: start.id, op: "unanswered" }], ["basma", "dina"]],
      ["two at once", [{ field: yesNo.id, op: "equals", value: true }, { field: years.id, op: "unanswered" }], ["dina"]],
    ];
    it.each(cases)("%s", async (_name, filters, expected) => {
      expect(await names(hr, { filters })).toEqual(expected);
    });
    it("says in SQL what compareAnswer says", async () => {
      const { compareAnswer } = await import("./form.lib");
      const { rows } = await c.listApplications(hr, { ...readApplicationsQuery(new URLSearchParams()), jobId: main });
      for (const [, filters, expected] of cases) {
        if (filters.length > 1 || filters[0]!.field === "expected_salary") continue;
        const own = rows.filter(({ answers }) => compareAnswer(answers[filters[0]!.field] as Answer | undefined, filters[0]!) === true).map(({ name }) => name.replace("QA ", ""));
        expect(own.sort()).toEqual(expected);
      }
    });
    it("takes either of two", async () => {
      expect(await names(hr, { match: "any", filters: [{ field: years.id, op: "equals", value: 1 }, { field: start.id, op: "answered" }] })).toEqual(["amal", "basma"]);
    });
    it("sorts by an answer, the unanswered last", async () => {
      expect(await names(hr, { sorts: [{ by: salary.id, down: true }] })).toEqual(["basma", "amal", "dina"]);
      expect(await names(hr, { sorts: [{ by: yesNo.id, down: true }, { by: "name", down: true }] })).toEqual(["dina", "amal", "basma"]);
    });
    it("counts all and shows a page", async () => {
      const page = await c.listApplications(hr, { ...readApplicationsQuery(new URLSearchParams()), jobId: main, size: 2 as 25 });
      expect([page.total, page.rows.length]).toEqual([3, 2]);
    });
    it("matches what the job prefers, and never moves anyone for it", async () => {
      const { rows } = await c.listApplications(hr, { ...readApplicationsQuery(new URLSearchParams()), jobId: main, sorts: [{ by: "name", down: false }] });
      expect(rows.map(({ matches }) => matches.map(({ result }) => result))).toEqual([["yes", "yes"], ["no", "no"], ["yes", "unknown"]]);
      expect(rows.every(({ stage }) => stage.kind === "applied")).toBe(true);
    });
  });

  describe("who sees what", () => {
    it("shows each role its own", async () => {
      expect(await names(recruiter)).toHaveLength(3);
      expect(await names(manager)).toHaveLength(3);
      expect(await names(interviewer)).toEqual([]);
      expect(await names(outsider)).toEqual([]);
      expect(await names(admin)).toEqual([]);
      expect(await c.getJob(outsider, main)).toBeNull();
      expect(await c.getJob(admin, main)).toBeNull();
    });

    it("never gives contact details or the pay range to who may not have them", async () => {
      const { id } = await applicationOf(main, "amal");
      const seen = (await c.getApplication(manager, id))!;
      expect(JSON.stringify(seen)).not.toMatch(/@example\.test|01012345678/);
      expect(seen.answers[salary.id]).toEqual({ number: 4000 });
      expect(await names(manager, { search: `amal-${tag}@` })).toEqual([]);
      expect(await names(manager, { search: "012345678" })).toEqual([]);
      expect(await names(recruiter, { search: "0101234" })).toHaveLength(3);
      expect((await c.getJob(recruiter, main))!.pay).toBeUndefined();
    });

    it("lets an interviewer in only to what they review, without pay, notes or anyone's score", async () => {
      const { id } = await applicationOf(main, "amal");
      expect(await c.getApplication(interviewer, id)).toBeNull();
      expect(await c.setReviewers(manager, id, [interviewer.userId])).toMatchObject({ ok: false });
      expect(await c.setReviewers(recruiter, id, [interviewer.userId])).toEqual({ ok: true });
      await c.addNote(recruiter, id, "Secret note");
      const seen = (await c.getApplication(interviewer, id))!;
      expect(JSON.stringify(seen)).not.toMatch(/@example\.test|01012345678|Secret note|4000/);
      expect(seen.matches.map(({ questionId }) => questionId)).toEqual([yesNo.id]);
      expect(await names(interviewer)).toEqual(["amal"]);
      // Neither by filtering nor by sorting.
      expect(await names(interviewer, { filters: [{ field: "expected_salary", op: "lt", value: 5000 }] })).toEqual([]);
      expect(await c.addNote(interviewer, id, "x")).toMatchObject({ ok: false });
      expect(await c.moveApplications(interviewer, [id], seen.stage.id)).toMatchObject({ ok: false });
      expect((await c.getOwnReview(interviewer, id))!.criteria).toHaveLength(2);
    });

    it("opens a file only to them, and writes it down", async () => {
      const { id, candidateId } = await applicationOf(main, "basma");
      const [file] = await d.db.select({ id: d.hrFiles.id }).from(d.hrFiles).where(eq(d.hrFiles.applicationId, id));
      expect(await c.openFile(interviewer, file!.id)).toBeNull();
      expect(await c.openFile(admin, file!.id)).toBeNull();
      expect(await c.openFile(manager, file!.id)).toContain("https://files.test/");
      expect(await c.openOwnFile(candidateId, file!.id)).toContain("https://files.test/");
      expect(await c.openOwnFile((await applicationOf(main, "amal")).candidateId, file!.id)).toBeNull();
      const opened = await d.db.select({ actorId: d.hrEvents.actorId }).from(d.hrEvents).where(sql`${d.hrEvents.applicationId} = ${id} AND ${d.hrEvents.type} = 'file_opened'`);
      expect(opened).toEqual([{ actorId: manager.userId }]);
    });

    it("exports for HR managers only", async () => {
      const query = { ...readApplicationsQuery(new URLSearchParams()), jobId: main };
      expect(await c.exportApplications(recruiter, query)).toBeNull();
      expect((await c.exportApplications(hr, query))!.rows).toHaveLength(3);
    });
  });

  describe("reviews", () => {
    const ratings = (a: number, b: number) => ({ [criteria[0]!.id]: { rating: a, note: "" }, [criteria[1]!.id]: { rating: b, note: "Saw it" } });
    it("keeps each one hidden until one's own is sent, in the list too", async () => {
      const { id } = await applicationOf(main, "dina");
      await c.setReviewers(recruiter, id, [manager.userId, interviewer.userId]);
      expect(await c.saveReview(interviewer, id, { ratings: { [criteria[0]!.id]: { rating: 5, note: "" } }, notes: "", send: true })).toEqual({ ok: false, error: "unrated" });
      expect(await c.saveReview(interviewer, id, { ratings: ratings(5, 2), notes: "Good", send: true })).toEqual({ ok: true });
      expect(await c.saveReview(interviewer, id, { ratings: ratings(1, 1), notes: "", send: false })).toEqual({ ok: false, error: "already_sent" });

      const score = async (access: Access) => (await c.listApplications(access, { ...readApplicationsQuery(new URLSearchParams()), jobId: main, search: "dina" })).rows[0]!.score;
      expect(await score(manager)).toBeNull();
      expect(await c.getApplication(manager, id)).toMatchObject({ reviews: [], reviewsHidden: 1, score: null });
      expect(await score(recruiter)).toBe(76);
      expect(await score(hr)).toBe(76);
      await c.saveReview(manager, id, { ratings: ratings(3, 3), notes: "", send: false });
      expect(await score(manager)).toBeNull();
      expect(await c.saveReview(manager, id, { ratings: ratings(3, 3), notes: "", send: true })).toEqual({ ok: true });
      expect(await score(manager)).toBe(68);
      expect((await c.getApplication(manager, id))!.reviews).toHaveLength(2);
      const own = (await c.getApplication(interviewer, id))!;
      expect([own.reviews.length, own.score, own.reviewsHidden]).toEqual([1, null, 0]);
    });
    it("keeps the scorecard a review began with", async () => {
      const { id } = await applicationOf(main, "dina");
      const { id: _i, status: _s, revision, applications: _a, formLive: _f, ...input } = (await c.getJob(hr, main))!;
      const saved = await c.saveJob(hr, main, revision, { ...input, scorecard: [{ ...criteria[0]!, name: "New", weight: 100 }] });
      expect(saved.ok).toBe(true);
      expect((await c.getApplication(hr, id))!.reviews.every((review) => review.criteria.length === 2)).toBe(true);
      expect((await c.getOwnReview(hr, id))!.criteria).toHaveLength(1);
    });
  });

  describe("moving people", () => {
    it("moves, writes history, and refuses another job's stage or a mixed list", async () => {
      const other = await openJob();
      const { id } = await applicationOf(main, "amal");
      const stages = await c.listStages(main);
      const shortlisted = stages.find(({ kind }) => kind === "shortlisted")!.id;
      expect(await c.moveApplications(manager, [id], shortlisted)).toMatchObject({ ok: false });
      expect(await c.moveApplications(outsider, [id], shortlisted)).toMatchObject({ ok: false });
      expect(await c.moveApplications(recruiter, [id], (await c.listStages(other))[1]!.id)).toEqual({ ok: false, error: "invalid" });
      expect(await c.moveApplications(recruiter, [id, randomUUID()], shortlisted)).toEqual({ ok: false, error: "not_found" });
      expect(await c.moveApplications(recruiter, [id], shortlisted)).toEqual({ ok: true, moved: 1 });
      expect(await c.moveApplications(recruiter, [id], shortlisted)).toEqual({ ok: true, moved: 0 });
      const { events, stage } = (await c.getApplication(hr, id))!;
      expect([stage.kind, events.filter(({ type }) => type === "stage").length]).toEqual(["shortlisted", 1]);
      const board = (await c.getBoard(recruiter, { ...readApplicationsQuery(new URLSearchParams()), jobId: main }))!;
      expect(board.map(({ total }) => total).reduce((a, b) => a + b)).toBe(3);
      expect(await c.getBoard(interviewer, { ...readApplicationsQuery(new URLSearchParams()), jobId: main })).toBeNull();
      expect(await names(hr, { stages: [shortlisted] })).toEqual(["amal"]);
    });
    it("tags, assigns, and walks the same list", async () => {
      const [amal, basma, dina] = await Promise.all(["amal", "basma", "dina"].map((who) => applicationOf(main, who)));
      expect(await c.tagApplications(recruiter, [amal!.id, basma!.id], " strong  one ", true)).toEqual({ ok: true });
      expect(await names(hr, { tag: "strong one" })).toEqual(["amal", "basma"]);
      expect(await c.assignRecruiter(hr, [amal!.id], outsider.userId)).toEqual({ ok: false, error: "invalid" });
      expect(await c.assignRecruiter(hr, [amal!.id], recruiter.userId)).toEqual({ ok: true });
      expect(await names(hr, { recruiterId: recruiter.userId })).toEqual(["amal"]);
      const query = { ...readApplicationsQuery(new URLSearchParams("sort=name")), jobId: main };
      expect(await c.neighbours(hr, query, basma!.id)).toEqual({ previous: amal!.id, next: dina!.id });
      const compared = (await c.compareApplications(manager, [dina!.id, amal!.id]))!;
      expect(compared.rows.map(({ id }) => id)).toEqual([dina!.id, amal!.id]);
      expect(JSON.stringify(compared.rows)).not.toContain("@example.test");
      expect(await c.compareApplications(interviewer, [amal!.id, basma!.id])).toBeNull();
      expect(await c.getOverview(hr)).toMatchObject({ toReview: 0 });
    });
  });

  describe("applying", () => {
    it("keeps one person and one application a job", async () => {
      const other = await openJob();
      await apply(other, "amal", people.basma, { name: "Someone Else", phone: "01199999999" });
      expect((await applicationOf(other, "amal")).candidateId).toBe((await applicationOf(main, "amal")).candidateId);
      const [saved] = await d.db.select({ name: d.hrCandidates.fullName, phone: d.hrCandidates.phone }).from(d.hrCandidates).where(eq(d.hrCandidates.email, `amal-${tag}@example.test`));
      expect(saved).toEqual({ name: "QA amal", phone: "01012345678" });
      // Twice says the same as once, and changes nothing.
      expect((await apply(other, "amal", people.dina)).result).toEqual({ ok: true });
      const { id } = await applicationOf(other, "amal");
      expect((await c.getApplication(hr, id))!.answers[years.id]).toEqual({ number: 1 });
      const mails = await d.db.select({ id: d.hrEmails.id }).from(d.hrEmails).where(eq(d.hrEmails.applicationId, id));
      expect(mails).toHaveLength(1);
    });
    it("checks everything again on the server", async () => {
      expect((await apply(main, "eman", {})).result).toMatchObject({ ok: false, error: "fields", answers: { [yesNo.id]: "required" } });
      expect((await apply(main, "eman", people.dina, { phone: "123" })).result).toMatchObject({ ok: false, error: "fields", fields: ["phone"] });
      expect((await apply(main, "eman", people.dina, { agreed: false })).result).toMatchObject({ ok: false, error: "fields", fields: ["agreed"] });
      expect((await apply(main, "eman", people.dina, { versionId: randomUUID() })).result).toEqual({ ok: false, error: "form_changed" });
      expect((await apply(main, "eman", { ...people.dina, [cv.id]: { file: { id: randomUUID(), secret: "x" } } })).result).toEqual({ ok: false, error: "files_gone" });
      const { file } = await apply(main, "eman", {});
      expect((await apply(main, "eman", { ...people.dina, [cv.id]: { file: { id: file.id, secret: "guess" } } })).result).toEqual({ ok: false, error: "files_gone" });
      expect(await applicationOf(main, "eman")).toBeUndefined();
    });
    it("keeps the words of the form it was sent with", async () => {
      const { id: _i, status: _s, revision, applications: _a, formLive: _f, ...input } = (await c.getJob(hr, main))!;
      const change = (change: (question: Question) => Question) => ({ ...form, sections: [{ ...form.sections[0]!, questions: form.sections[0]!.questions.map(change) }] });
      expect(await c.saveJob(hr, main, revision, { ...input, form: change((question) => (question.id === years.id ? { ...question, type: "date" } : question)) })).toEqual({ ok: false, error: "form_incomplete" });
      const saved = await c.saveJob(hr, main, revision, { ...input, form: change((question) => (question.id === years.id ? { ...question, label: words("Reworded") } : question)) });
      expect(saved.ok).toBe(true);
      expect(await c.saveJob(hr, main, revision, input)).toEqual({ ok: false, error: "stale" });
      const page = (await c.getApplication(hr, (await applicationOf(main, "amal")).id))!;
      expect(page.form.sections[0]!.questions.find(({ id }) => id === years.id)!.label.en).toBe("Years?");
      expect((await c.filterableQuestions(hr, main)).find(({ id }) => id === years.id)!.label.en).toBe("Reworded");
      await expect(d.db.update(d.hrFormVersions).set({ version: 99 }).where(eq(d.hrFormVersions.jobId, main))).rejects.toThrow();
    });
    it("closes at once", async () => {
      const job = await openJob();
      const before = (await c.getJob(hr, job))!;
      await c.moveJob(hr, job, before.revision, "closed");
      expect(await c.uploadFile(before.slug, cv.id, { name: "a.pdf", bytes: Buffer.from("%PDF-") })).toEqual({ problem: "closed" });
      expect(await c.submitApplication({ slug: before.slug, versionId: (await c.getPublicForm(job))!.versionId, name: "QA late", email: `late-${tag}@example.test`, phone: "01012345678", phoneCountry: "EG", agreed: true, answers: {} })).toEqual({ ok: false, error: "closed" });
      expect(await c.getPublicJob(before.slug)).toMatchObject({ open: false });
    });
  });

  describe("jobs", () => {
    const listed = async (id: string) => (await c.listOpenJobs()).some((job) => job.id === id);
    it("shows only what is open, listed and allowed", async () => {
      const future = await openJob({ publishAt: new Date(Date.now() + 86_400_000).toISOString() });
      expect([await listed(future), await c.getPublicJob(await slugOf(future))]).toEqual([false, null]);
      const secret = await openJob({ unlisted: true, pay: { min: 7777, max: 8888, currency: "EGP", period: "month", public: false } });
      const page = (await c.getPublicJob(await slugOf(secret)))!;
      expect([await listed(secret), page.unlisted, page.pay]).toEqual([false, true, null]);
      expect(JSON.stringify(page)).not.toMatch(/7777|8888/);
      expect(JSON.stringify((await c.getPublicForm(main))!.form)).not.toMatch(/"preferred":\{/);
      const shown = await openJob({ pay: { min: 7000, max: null, currency: "EGP", period: "month", public: true } });
      expect((await c.getPublicJob(await slugOf(shown)))!.pay).toMatchObject({ min: 7000 });
    });
    it("offers other open jobs, with a department or without", async () => {
      const alone = (await c.getPublicJob(await slugOf(main)))!;
      expect(alone.department).toBeNull();
      const others = await c.relatedJobs(alone, 50);
      expect(others.length).toBeGreaterThan(0);
      expect(others.map(({ id }) => id)).not.toContain(main);
      expect((await c.relatedJobs({ id: main, department: { id: newId(), name: words("Sales") } }, 50)).length).toBe(others.length);
    });
    it("needs an HR manager to publish, and everything filled in", async () => {
      const made = await c.createJob(recruiter, { ar: "مندوب", en: "" });
      if (!made.ok) throw new Error();
      jobs.push(made.id);
      recruiter = await again(recruiter);
      expect(await c.createJob(manager, { ar: "x", en: "" })).toMatchObject({ ok: false });
      const { id: _i, status: _s, applications: _a, formLive: _f, revision, ...input } = (await c.getJob(recruiter, made.id))!;
      expect(await c.moveJob(recruiter, made.id, revision, "published")).toEqual({ ok: false, error: "not_allowed" });
      expect(await c.moveJob(recruiter, made.id, revision, "pending_approval")).toEqual({ ok: false, error: "description_missing" });
      const saved = await c.saveJob(recruiter, made.id, revision, { ...input, workplaceType: "remote", description: { ar: '<p onclick="x()">نص<script>1</script></p><table><tbody><tr><td>خانة</td></tr></tbody></table>', en: "" }, recruiters: [outsider.userId] });
      if (!saved.ok) throw new Error(saved.error);
      const draft = (await c.getJob(recruiter, made.id))!;
      expect(draft.description.ar).toBe("<p>نص</p><table><tbody><tr><td>خانة</td></tr></tbody></table>");
      expect(draft.recruiters).toEqual([recruiter.userId]);
      const asked = await c.moveJob(recruiter, made.id, saved.revision, "pending_approval");
      if (!asked.ok) throw new Error(asked.error);
      expect(await c.saveJob(recruiter, made.id, asked.revision, input)).toEqual({ ok: false, error: "not_allowed" });
      expect(await c.moveJob(hr, made.id, asked.revision, "published")).toMatchObject({ ok: true });
    });
    it("starts a remote draft from a ready-made job, ready to publish", async () => {
      const stages = [{ kind: "applied", name: words("Applied") }, { kind: "assessment", name: words("Practice demo") }, { kind: "hired", name: words("Hired") }, { kind: "rejected", name: words("Rejected") }, { kind: "withdrawn", name: words("Withdrawn") }] as const;
      const title = { ar: "مبيعات", en: `QA Ready ${tag}` };
      const made = await c.createJob(hr, title, { title, department: "commercial", description: { ar: "<p>نص</p>", en: "<p>Text</p>" }, workplaceType: "remote", form, scorecard: criteria, stages });
      if (!made.ok) throw new Error(made.error);
      jobs.push(made.id);
      const draft = (await c.getJob(hr, made.id))!;
      expect(draft).toMatchObject({ status: "draft", title, workplaceType: "remote", description: { ar: "<p>نص</p>", en: "<p>Text</p>" }, form, scorecard: criteria, pay: { min: null, max: null, public: false } });
      expect(draft.stages.map(({ name }) => name.en)).toEqual(stages.map(({ name }) => name.en));
      const [department] = await d.db.select({ key: d.hrDepartments.key }).from(d.hrDepartments).where(eq(d.hrDepartments.id, draft.departmentId!));
      expect(department).toEqual({ key: "commercial" });
      expect(await c.moveJob(hr, made.id, draft.revision, "published")).toMatchObject({ ok: true });
    });
    it("copies a job without its people or its private pay", async () => {
      const copy = await c.duplicateJob(recruiter, main);
      if (!copy.ok) throw new Error();
      jobs.push(copy.id);
      const made = (await c.getJob(hr, copy.id))!;
      expect([made.status, made.applications, made.pay!.min]).toEqual(["draft", 0, null]);
      expect(made.form.sections[0]!.questions.map(({ id }) => id)).not.toContain(cv.id);
    });
    it("keeps a stage with people in it, and an address of its own", async () => {
      const { id: _i, status: _s, applications: _a, formLive: _f, revision, ...input } = (await c.getJob(hr, main))!;
      expect(await c.saveJob(hr, main, revision, { ...input, stages: input.stages.filter(({ kind }) => kind !== "shortlisted") })).toEqual({ ok: false, error: "stage_in_use" });
      expect((await c.listStages(main)).some(({ kind }) => kind === "shortlisted")).toBe(true);
      expect(await c.saveJob(hr, main, revision, { ...input, slug: await slugOf(jobs[1]!) })).toEqual({ ok: false, error: "slug_taken" });
      const renamed = await c.saveJob(hr, main, revision, { ...input, stages: input.stages.filter(({ kind }) => kind !== "assessment").concat().map((stage) => (stage.kind === "review" ? { ...stage, name: words("Read") } : stage)) });
      expect(renamed.ok).toBe(true);
      expect((await c.listStages(main)).map(({ name }) => name.en)).toContain("Read");
    });
  });

  describe("the team", () => {
    it("is managed by administrators, and a lost role stops at once", async () => {
      const [person] = await d.db.select({ email: d.users.email }).from(d.users).where(eq(d.users.id, outsider.userId));
      expect(await c.saveMember(hr, { email: person!.email, name: "x", roles: ["hr_manager"] })).toEqual({ ok: false, error: "not_allowed" });
      expect(await c.saveMember(admin, { email: `nobody-${tag}@example.test`, name: "x", roles: ["recruiter"] })).toEqual({ ok: false, error: "no_account" });
      expect(await c.saveMember(admin, { email: person!.email!.toUpperCase(), name: "QA", roles: ["interviewer"] })).toEqual({ ok: true });
      expect((await again(outsider)).roles).toEqual(["interviewer"]);
      expect(await c.removeMember(admin, outsider.userId)).toEqual({ ok: true });
      expect(await c.getAccess(outsider.userId)).toBeNull();
    });
    it("lets a Tallaby admin do everything without being added, until the account loses it", async () => {
      const id = randomUUID();
      await createAuthUsers(id);
      await d.db.insert(d.users).values({ id, isGuest: false, email: `boss-${id}@example.test`, role: "admin", isVerified: true });
      const boss = (await c.getAccess(id))!;
      expect(boss.roles).toEqual(["admin", "hr_manager"]);
      expect(await names(boss)).toEqual(await names(hr));
      expect((await c.getJob(boss, main))!.pay).toBeDefined();
      // What needs a row on the team works too.
      expect(await c.saveView(boss, "Mine", `job=${main}`)).toEqual({ ok: true });
      const { id: application } = await applicationOf(main, "dina");
      const before = (await c.getApplication(boss, application))!.reviewers.map(({ userId }) => userId);
      expect(await c.setReviewers(boss, application, [...before, id])).toEqual({ ok: true });
      expect(await c.setReviewers(boss, application, before)).toEqual({ ok: true });
      expect(await c.assignRecruiter(boss, [application], id)).toEqual({ ok: true });
      expect(await c.assignRecruiter(boss, [application], null)).toEqual({ ok: true });
      // Editing them saves no role that would outlive the account's.
      expect(await c.saveMember(boss, { email: `boss-${id}@example.test`, name: "QA boss", roles: ["admin", "hr_manager"] })).toEqual({ ok: true });
      expect((await c.listMembers(boss)).find(({ userId }) => userId === id)).toMatchObject({ name: "QA boss", roles: ["admin", "hr_manager"], always: true });
      await d.db.update(d.users).set({ isSuspended: true }).where(eq(d.users.id, id));
      expect(await c.getAccess(id)).toBeNull();
      await d.db.update(d.users).set({ isSuspended: false, role: "customer" }).where(eq(d.users.id, id));
      expect(await c.getAccess(id)).toBeNull();
      expect((await c.listMembers(admin)).some(({ userId }) => userId === id)).toBe(false);
    });
    it("keeps departments a tree", async () => {
      const find = async (en: string) => (await c.listDepartments()).find(({ name }) => name.en === en)!;
      expect(await c.saveDepartment(hr, { id: null, parentId: (await find("Commercial")).id, name: words(`QA ${tag}`) })).toEqual({ ok: true });
      const child = await find(`QA ${tag}`);
      expect(child.jobs).toBe(0);
      const inside = await openJob({ departmentId: child.id });
      expect((await find(`QA ${tag}`)).jobs).toBe(1);
      expect(await c.archiveDepartment(hr, child.id)).toEqual({ ok: false, error: "in_use" });
      await d.db.update(d.hrJobs).set({ departmentId: null }).where(eq(d.hrJobs.id, inside));
      expect(await c.saveDepartment(hr, { id: child.parentId, parentId: child.id, name: { ar: "المبيعات", en: "Commercial" } })).toEqual({ ok: false, error: "invalid" });
      expect(await c.saveDepartment(recruiter, { id: null, parentId: null, name: words("x") })).toEqual({ ok: false, error: "not_allowed" });
      expect(await c.archiveDepartment(hr, child.id)).toEqual({ ok: true });
      await d.db.delete(d.hrDepartments).where(eq(d.hrDepartments.id, child.id));
    });
  });

  describe("the candidate", () => {
    const secret = "test-secret";
    const email = () => `basma-${tag}@example.test`;
    it("gets in with the emailed code only", async () => {
      expect(await c.createCandidateCode(`nobody-${tag}@example.test`, secret)).toBeNull();
      const first = (await c.createCandidateCode(email(), secret))!;
      const wrong = first.code === "000000" ? "111111" : "000000";
      for (let i = 0; i < c.CAREERS_CODE_TRIES; i++) expect(await c.signInCandidate(email(), wrong, secret)).toBeNull();
      expect(await c.signInCandidate(email(), first.code, secret)).toBeNull();
      const { code } = (await c.createCandidateCode(email(), secret))!;
      const session = (await c.signInCandidate(email(), code, secret))!;
      expect(await c.signInCandidate(email(), code, secret)).toBeNull();
      expect(await c.candidateFromSession(session.token)).toMatchObject({ email: email() });
      await c.endCandidateSession(session.token);
      expect(await c.candidateFromSession(session.token)).toBeNull();
      for (let i = 0; i < 3; i++) expect(await c.createCandidateCode(email(), secret)).not.toBeNull();
      expect(await c.createCandidateCode(email(), secret)).toBeNull();
    });
    it("sees what they sent, never how it is going", async () => {
      const { id, candidateId } = await applicationOf(main, "basma");
      const rejected = (await c.listStages(main)).find(({ kind }) => kind === "rejected")!.id;
      await c.moveApplications(recruiter, [id], rejected);
      const page = (await c.getOwnApplication(candidateId, id))!;
      expect(page).toMatchObject({ withdrawn: false, mayWithdraw: true });
      expect(JSON.stringify(page)).not.toMatch(/reject|strong one|"preferred":\{/i);
      expect(await c.getOwnApplication((await applicationOf(main, "amal")).candidateId, id)).toBeNull();
      expect(await c.withdrawApplication((await applicationOf(main, "amal")).candidateId, id)).toMatchObject({ ok: false });
      expect(await c.withdrawApplication(candidateId, id)).toEqual({ ok: true });
      expect((await c.listOwnApplications(candidateId))[0]).toMatchObject({ withdrawn: true });
    });
    it("can be erased, files and all, but not once hired", async () => {
      const { id, candidateId } = await applicationOf(main, "basma");
      const [file] = await d.db.select({ path: d.hrFiles.path }).from(d.hrFiles).where(eq(d.hrFiles.applicationId, id));
      expect(stored.has(file!.path)).toBe(true);
      const waiting = (await c.getOverview(hr)).waiting;
      expect(await names(hr)).toContain("basma");
      expect(await c.eraseCandidate(recruiter, candidateId)).toEqual({ ok: false, error: "not_allowed" });
      expect(await c.eraseCandidate(hr, candidateId)).toEqual({ ok: true });
      expect(stored.has(file!.path)).toBe(false);
      expect(await names(hr)).not.toContain("—");
      expect(await c.compareApplications(hr, [id, (await applicationOf(main, "amal")).id])).toBeNull();
      expect((await c.getOverview(hr)).waiting).toBeLessThanOrEqual(waiting);
      expect(await d.db.select().from(d.hrReviewers).where(eq(d.hrReviewers.applicationId, id))).toEqual([]);
      const page = (await c.getApplication(hr, id))!;
      expect(page).toMatchObject({ name: "—", email: "", phone: "", answers: {}, notes: [], reviews: [], files: {} });
      expect(JSON.stringify(page)).not.toMatch(/basma|strong one/);
      expect((await apply(main, "basma", people.basma)).result).toEqual({ ok: true });

      const dina = await applicationOf(main, "dina");
      await c.moveApplications(hr, [dina.id], (await c.listStages(main)).find(({ kind }) => kind === "hired")!.id);
      expect(await c.eraseOwnData(dina.candidateId)).toEqual({ ok: false, error: "hired" });
      expect(await c.withdrawApplication(dina.candidateId, dina.id)).toEqual({ ok: false, error: "hired" });
    });
  });

  it("sweeps files nobody used", async () => {
    const slug = await slugOf(main);
    const file = await c.uploadFile(slug, cv.id, { name: "x.pdf", bytes: Buffer.from("%PDF-") });
    if ("problem" in file) throw new Error();
    await d.db.update(d.hrFiles).set({ createdAt: new Date(Date.now() - 2 * 86_400_000).toISOString() }).where(eq(d.hrFiles.id, file.id));
    await c.sweepCareersFiles();
    expect(await d.db.select().from(d.hrFiles).where(eq(d.hrFiles.id, file.id))).toEqual([]);
  });

  it("keeps a person's saved filters to themselves", async () => {
    expect(await c.saveView(hr, "Strong", `job=${main}&page=3&bad=1`)).toEqual({ ok: true });
    const [view] = await c.listViews(hr);
    expect(view).toMatchObject({ name: "Strong", query: `job=${main}` });
    await c.deleteView(recruiter, view!.id);
    expect(await c.listViews(hr)).toHaveLength(1);
    expect(await c.listViews(recruiter)).toEqual([]);
  });
});
