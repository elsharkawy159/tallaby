import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { applicationRights, jobRights, mayReadScores, type Access, type CareersRole } from "./access.lib";
import { DEFAULT_STAGES, jobState, slugFrom, stagesSchema } from "./careers.lib";
import { cleanFileName, fileProblem, fileTypeOf } from "./files.lib";
import { readApplicationsQuery, writeApplicationsQuery } from "./filters.lib";
import { reviewScore, unratedCriteria, type Criterion } from "./scores.lib";

const JOB = randomUUID();
const person = (roles: CareersRole[], over: Partial<Access> = {}): Access => ({ userId: randomUUID(), name: "QA", roles, recruits: [], manages: [], ...over });

describe("who may do what", () => {
  it("shows an administrator no applicant and no pay", () => {
    expect(applicationRights(person(["admin"], { recruits: [JOB], manages: [JOB] }), JOB, true).see).toBe(false);
    expect(jobRights(person(["admin"]), JOB)).toEqual({ see: false, edit: false, publish: false, payRange: false });
  });
  it("keeps a recruiter on the jobs they were put on", () => {
    const recruiter = person(["recruiter"], { recruits: [JOB] });
    expect(applicationRights(recruiter, JOB, false)).toMatchObject({ see: true, contact: true, manage: true });
    expect(applicationRights(recruiter, randomUUID(), false).see).toBe(false);
    expect(jobRights(recruiter, JOB)).toMatchObject({ edit: true, publish: false, payRange: false });
    // Being on a job without the role gives nothing.
    expect(applicationRights(person(["interviewer"], { recruits: [JOB] }), JOB, false).see).toBe(false);
  });
  it("hides contact details from a hiring manager, and nearly everything from an interviewer", () => {
    expect(applicationRights(person(["hiring_manager"], { manages: [JOB] }), JOB, false)).toMatchObject({ see: true, contact: false, salary: true, notes: true, manage: false });
    expect(applicationRights(person(["interviewer"]), JOB, true)).toEqual({ see: true, contact: false, salary: false, notes: false, manage: false, review: true, scores: false });
  });
  it("shows other reviews only after one's own", () => {
    const manager = person(["hiring_manager"], { manages: [JOB] });
    const rights = applicationRights(manager, JOB, true);
    expect(mayReadScores(manager, rights, { asked: true, begun: false, sent: false })).toBe(false);
    expect(mayReadScores(manager, rights, { asked: true, begun: true, sent: true })).toBe(true);
    expect(mayReadScores(manager, rights, { asked: false, begun: false, sent: false })).toBe(true);
    const interviewer = person(["interviewer"]);
    expect(mayReadScores(interviewer, applicationRights(interviewer, JOB, true), { asked: true, begun: true, sent: true })).toBe(false);
  });
});

describe("jobs", () => {
  it("is open only between its start and its deadline", () => {
    const now = Date.parse("2027-01-10T10:00:00Z");
    const at = (publishAt: string | null, deadline: string | null = null) => jobState({ status: "published", publishAt, deadline }, now);
    expect(at("2027-01-10T10:00:00Z")).toBe("published");
    expect(at("2027-01-11T00:00:00Z")).toBe("scheduled");
    expect(at("2027-01-01T00:00:00Z", "2027-01-10T10:00:00Z")).toBe("expired");
    expect(jobState({ status: "paused", publishAt: null, deadline: null }, now)).toBe("paused");
  });
  it("makes an address from an English title", () => {
    expect(slugFrom("  Senior  Back-end Engineer (Node.js) ")).toBe("senior-back-end-engineer-node-js");
    expect(slugFrom("مهندس")).toBe("");
  });
  it("keeps the stages every pipeline needs", () => {
    const stages = DEFAULT_STAGES.map((stage) => ({ ...stage, id: randomUUID() }));
    expect(stagesSchema.safeParse(stages).success).toBe(true);
    expect(stagesSchema.safeParse(stages.filter(({ kind }) => kind !== "rejected")).success).toBe(false);
    expect(stagesSchema.safeParse([...stages].reverse()).success).toBe(false);
  });
});

describe("scores", () => {
  const criterion = (weight: number, explain = false): Criterion => ({ id: randomUUID(), name: "x", description: "", weight, explain });
  it("is weight × rating ÷ 5, and nothing until all are rated", () => {
    const [a, b] = [criterion(60), criterion(40, true)];
    const rated = { [a.id]: { rating: 5, note: "" }, [b.id]: { rating: 2, note: "why" } };
    expect(reviewScore([a, b], rated)).toBe(76);
    expect(reviewScore([a, b], { [a.id]: rated[a.id]! })).toBeNull();
    expect(unratedCriteria([a, b], { ...rated, [b.id]: { rating: 2, note: " " } })).toEqual([b.id]);
    expect(reviewScore([a], rated)).toBeNull();
  });
});

describe("the list's address", () => {
  it("comes back as it was written", () => {
    const field = randomUUID();
    const text = `job=${JOB}&q=sara&filters=${encodeURIComponent(JSON.stringify([{ field, op: "between", value: [3500, 5000] }, { field: "expected_salary", op: "answered" }]))}&match=any&sort=-score,${field}&page=2`;
    const query = readApplicationsQuery(new URLSearchParams(text));
    expect(query).toMatchObject({ jobId: JOB, search: "sara", match: "any", page: 2, sorts: [{ by: "score", down: true }, { by: field, down: false }] });
    expect(readApplicationsQuery(writeApplicationsQuery(query))).toEqual(query);
  });
  it("ignores what it can't read", () => {
    expect(readApplicationsQuery(new URLSearchParams("job=1&filters=[{]&sort=password,-score,score&page=-4&size=9999&stage=x,y&recruiter=1"))).toMatchObject({ jobId: null, filters: [], sorts: [{ by: "score", down: true }], page: 1, size: 25, stages: [], recruiterId: null });
  });
});

describe("files", () => {
  const bytes = (...parts: (string | number[])[]) => Buffer.concat(parts.map((part) => (typeof part === "string" ? Buffer.from(part, "latin1") : Buffer.from(part))));
  const docx = bytes([0x50, 0x4b, 3, 4], "....word/document.xml");
  it("goes by the bytes", () => {
    expect(fileTypeOf(bytes("%PDF-1.7"))).toBe("pdf");
    expect(fileTypeOf(docx)).toBe("docx");
    expect(fileTypeOf(bytes([0x50, 0x4b, 3, 4], "word/document.xml word/vbaProject.bin"))).toBeNull();
    expect(fileTypeOf(bytes("<html>%PDF-"))).toBeNull();
    expect(fileTypeOf(bytes("MZ"))).toBeNull();
  });
  it("follows the question", () => {
    expect(fileProblem({ fileKinds: ["pdf"], maxMb: 1 }, docx)).toBe("wrong_type");
    expect(fileProblem({ fileKinds: ["pdf"], maxMb: 1 }, bytes("%PDF-", new Array<number>(1024 * 1024).fill(0)))).toBe("too_big");
    expect(fileProblem({ fileKinds: ["pdf"], maxMb: 1 }, new Uint8Array())).toBe("empty");
  });
  it("gives a name that is safe to show and download", () => {
    expect(cleanFileName('../../a"<b>\r\n.exe.pdf', "pdf")).toBe("....ab.exe.pdf");
    expect(cleanFileName("سيرة ذاتية.doc", "docx")).toBe("سيرة ذاتية.docx");
  });
});
