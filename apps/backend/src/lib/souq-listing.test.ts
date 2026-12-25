import { readFileSync } from "node:fs";
import path from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ refresh: vi.fn(), broadcast: vi.fn(), log: vi.fn() }));
vi.mock("@workspace/lib/souq/snapshot/server", () => ({ refreshSouqListing: mocks.refresh }));
vi.mock("@workspace/cache/broadcast", () => ({ broadcastInvalidation: mocks.broadcast }));
vi.mock("@workspace/db/log", () => ({ logServerError: mocks.log }));

const { runSouqListingRefresh } = await import("./souq-listing");

beforeEach(() => vi.clearAllMocks());

describe("souq listing refresh", () => {
  it("clears the cached Souq pages only when the list changed", async () => {
    mocks.refresh.mockResolvedValueOnce({ ready: true, changed: false });
    await runSouqListingRefresh();
    mocks.refresh.mockResolvedValueOnce({ ready: false });
    await runSouqListingRefresh();
    expect(mocks.broadcast).not.toHaveBeenCalled();
    mocks.refresh.mockResolvedValueOnce({ ready: true, changed: true });
    await runSouqListingRefresh();
    expect(mocks.broadcast).toHaveBeenCalledWith({ tags: ["souq:catalog"], paths: [] }, "backend");
  });

  it("runs once at a time, and goes on after a failure", async () => {
    mocks.refresh.mockRejectedValueOnce(new Error("db down"));
    await Promise.all([runSouqListingRefresh(), runSouqListingRefresh()]);
    expect(mocks.refresh).toHaveBeenCalledOnce();
    expect(mocks.log).toHaveBeenCalledOnce();
    mocks.refresh.mockResolvedValueOnce({ ready: false });
    await runSouqListingRefresh();
    expect(mocks.refresh).toHaveBeenCalledTimes(2);
  });

  it("runs whatever workers are on", () => {
    const loops = readFileSync(path.resolve(__dirname, "../worker/loops.ts"), "utf8").split("\n");
    // At the function's top level, not inside an `if (process.env.…)`.
    expect(loops.find((line) => line.includes(", runSouqListingRefresh,"))).toMatch(/^ {2}every\(/);
  });
});
