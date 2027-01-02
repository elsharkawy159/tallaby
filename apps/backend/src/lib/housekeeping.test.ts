import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => ({ activity: vi.fn(), secrets: vi.fn(), counters: vi.fn(), files: vi.fn(), careers: vi.fn(), ids: vi.fn(), outbox: vi.fn(), log: vi.fn() }));
vi.mock("@workspace/lib/agents/server", () => ({ purgeOldAgentActivity: jobs.activity, purgeExpiredAgentSecrets: jobs.secrets }));
vi.mock("@workspace/lib/products/image-imports/server", () => ({ purgeImageImportCounters: jobs.counters }));
vi.mock("@workspace/lib/freelancers/server", () => ({ sweepTalentFiles: jobs.files }));
vi.mock("@workspace/lib/careers/server", () => ({ sweepCareersFiles: jobs.careers }));
vi.mock("@workspace/lib/identity/server", () => ({ sweepIdentityPhotos: jobs.ids }));
vi.mock("@workspace/db", () => ({ db: {} }));
vi.mock("@workspace/db/outbox", () => ({ purgeFinishedOutbox: jobs.outbox }));
vi.mock("@workspace/db/log", () => ({ logServerError: jobs.log }));

const { runHousekeeping } = await import("./housekeeping");

describe("housekeeping", () => {
  it("runs every job, one failing or not, and once at a time", async () => {
    jobs.activity.mockRejectedValueOnce(new Error("db down"));
    await Promise.all([runHousekeeping(), runHousekeeping()]);
    for (const job of [jobs.activity, jobs.secrets, jobs.counters, jobs.files, jobs.careers, jobs.ids, jobs.outbox]) expect(job).toHaveBeenCalledOnce();
    expect(jobs.log).toHaveBeenCalledOnce();
    await runHousekeeping();
    expect(jobs.secrets).toHaveBeenCalledTimes(2);
  });

  it("runs whatever workers are on", () => {
    const loops = readFileSync(path.resolve(__dirname, "../worker/loops.ts"), "utf8").split("\n");
    // At the function's top level, not inside an `if (process.env.…)`.
    expect(loops.find((line) => line.includes(", runHousekeeping,"))).toMatch(/^ {2}every\(/);
  });
});
