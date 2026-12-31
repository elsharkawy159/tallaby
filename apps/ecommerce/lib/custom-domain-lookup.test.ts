import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const query = vi.hoisted(() => vi.fn<() => Promise<string[]>>());
const findHost = vi.hoisted(() => vi.fn<(host: string) => Promise<{ subdomain: string } | null>>());
vi.mock("@workspace/lib/storefront/server", () => ({ findStoreHostByCustomDomain: findHost, findStoreHostBySubdomain: vi.fn(), findRenamedStoreHost: vi.fn() }));
vi.mock("@workspace/lib/i18n/storefront-ui/server", () => ({ queryReadyStorefrontUiLanguages: query }));

describe("readyStoreLanguages (F-144a)", () => {
  beforeEach(() => {
    vi.resetModules();
    query.mockReset();
  });

  it("returns the ready languages and keeps them in memory for a minute", async () => {
    query.mockResolvedValue(["de", "fr"]);
    const { readyStoreLanguages } = await import("./custom-domain-lookup");
    expect([...(await readyStoreLanguages())]).toEqual(["de", "fr"]);
    await readyStoreLanguages();
    expect(query).toHaveBeenCalledTimes(1);
  });

  it("reads a failed lookup as nothing ready, never an error", async () => {
    query.mockRejectedValue(new Error("db down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const { readyStoreLanguages } = await import("./custom-domain-lookup");
    expect((await readyStoreLanguages()).size).toBe(0);
  });
});

describe("store host lookups", () => {
  const MAX_ENTRIES = 5_000;
  const calls = (host: string) => findHost.mock.calls.filter(([asked]) => asked === host).length;
  /** "real…" hosts are stores, anything else is made up. */
  const answer = async (host: string) => (host.startsWith("real") ? { subdomain: host } : null);

  async function load() {
    vi.resetModules();
    return (await import("./custom-domain-lookup")).storeHostForCustomDomain;
  }

  beforeEach(() => {
    findHost.mockReset();
    findHost.mockImplementation(answer);
    vi.useFakeTimers({ now: 1_000_000 });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("keeps a store for 60 s and a miss for 30 s", async () => {
    const lookup = await load();
    await Promise.all([lookup("real"), lookup("fake")]);
    vi.advanceTimersByTime(29_999);
    await Promise.all([lookup("real"), lookup("fake")]);
    expect([calls("real"), calls("fake")]).toEqual([1, 1]);
    vi.advanceTimersByTime(1);
    await Promise.all([lookup("real"), lookup("fake")]);
    expect([calls("real"), calls("fake")]).toEqual([1, 2]);
    vi.advanceTimersByTime(30_000);
    await lookup("real");
    expect(calls("real")).toBe(2);
  });

  it("keeps real stores through a flood of made-up hosts", async () => {
    const lookup = await load();
    await lookup("real");
    for (let i = 0; i < MAX_ENTRIES + 500; i++) await lookup(`fake${i}`);
    expect(await lookup("real")).toEqual({ subdomain: "real" });
    expect(calls("real")).toBe(1);
    // The oldest made-up hosts made the room.
    await lookup(`fake${MAX_ENTRIES + 499}`);
    await lookup("fake0");
    expect([calls(`fake${MAX_ENTRIES + 499}`), calls("fake0")]).toEqual([1, 2]);
  });

  it("when full of live stores, a miss is not kept and a new store replaces the oldest", async () => {
    const lookup = await load();
    for (let i = 0; i < MAX_ENTRIES; i++) await lookup(`real${i}`);
    await lookup("fake");
    await lookup("fake");
    await lookup("real0");
    expect([calls("fake"), calls("real0")]).toEqual([2, 1]);
    await lookup("real-new");
    await lookup("real-new");
    await lookup("real1");
    await lookup("real0");
    expect([calls("real-new"), calls("real1"), calls("real0")]).toEqual([1, 1, 2]);
  });

  it("shares one query between requests for the same host at the same time", async () => {
    const lookup = await load();
    const results = await Promise.all([lookup("real"), lookup("real"), lookup("real")]);
    expect(results).toEqual(Array(3).fill({ subdomain: "real" }));
    expect(calls("real")).toBe(1);
  });

  it("serves the known store when the query fails, and asks again next time", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const lookup = await load();
    await lookup("real");
    vi.advanceTimersByTime(60_000);
    findHost.mockRejectedValue(new Error("db down"));
    expect(await Promise.all([lookup("real"), lookup("real")])).toEqual([{ subdomain: "real" }, { subdomain: "real" }]);
    expect(await lookup("unknown")).toBeNull();
    findHost.mockImplementation(answer);
    await lookup("real");
    expect(calls("real")).toBe(3);
  });
});
