import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => ({ activity: vi.fn(), secrets: vi.fn(), counters: vi.fn(), log: vi.fn() }));
vi.mock("@workspace/lib/agents/server", () => ({ purgeOldAgentActivity: jobs.activity, purgeExpiredAgentSecrets: jobs.secrets }));
vi.mock("@workspace/lib/products/image-imports/server", () => ({ purgeImageImportCounters: jobs.counters }));
vi.mock("@workspace/db/log", () => ({ logServerError: jobs.log }));

const { runHousekeeping } = await import("./housekeeping");

describe("housekeeping", () => {
  it("runs every job, one failing or not, and once at a time", async () => {
    jobs.activity.mockRejectedValueOnce(new Error("db down"));
    await Promise.all([runHousekeeping(), runHousekeeping()]);
    for (const job of [jobs.activity, jobs.secrets, jobs.counters]) expect(job).toHaveBeenCalledOnce();
    expect(jobs.log).toHaveBeenCalledOnce();
    await runHousekeeping();
    expect(jobs.secrets).toHaveBeenCalledTimes(2);
  });

  it("is started by the server whatever workers are on", () => {
    const server = readFileSync(path.resolve(__dirname, "../server.ts"), "utf8");
    const line = server.split(/\r?\n/).find((text) => text.includes("setInterval(() => void runHousekeeping()"));
    // At the top level, not inside an `if (process.env.…)`.
    expect(line).toMatch(/^const /);
  });
});
