import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { salesFixtures } from "../../../packages/lib/src/sales/testing";

/**
 * Asking for a merchant on the partner site, against a real Postgres (F-202d): what the action
 * answers, and to whom. Only the session, the Next cache and the switch are stubbed. Skipped
 * without TEST_DATABASE_URL.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ user: null as string | null }));
const refresh = vi.hoisted(() => vi.fn());
vi.mock("server-only", () => ({}));
vi.mock("@/lib/auth/session.server", () => ({ freshUserId: async () => session.user }));
vi.mock("next/cache", () => ({ refresh, revalidatePath: () => {}, revalidateTag: () => {}, updateTag: () => {}, unstable_cache: (fn: unknown) => fn }));
vi.mock("../../../packages/lib/src/stores/platform-switches.server", async (original) => {
  const real = await original<typeof import("../../../packages/lib/src/stores/platform-switches.server")>();
  return { ...real, isSwitchOn: async (...args: Parameters<typeof real.isSwitchOn>) => args[0] === "sales_team_open" || real.isSwitchOn(...args) };
});

describe.skipIf(!TEST_DATABASE_URL)("asking for a merchant (integration)", { timeout: 60_000 }, () => {
  let d: typeof import("@workspace/db");
  let actions: typeof import("../actions/requests");
  const { makeLogin, makeEmployee, loadSignUp, makeMerchant, cleanUp } = salesFixtures(() => d);
  const printed: unknown[][] = [];

  async function person(values: Parameters<typeof makeEmployee>[0] = {}) {
    const login = await makeLogin();
    return { id: (await makeEmployee({ userId: login.id, linkedAt: "2026-01-01", email: login.email, ...values })).id, userId: login.id };
  }

  beforeAll(async () => {
    d = await import("@workspace/db");
    await loadSignUp();
    actions = await import("../actions/requests");
    for (const method of ["log", "info", "warn", "error", "debug"] as const) vi.spyOn(console, method).mockImplementation((...args) => void printed.push(args));
  }, 120_000);
  beforeEach(() => void refresh.mockClear());
  afterAll(async () => {
    vi.restoreAllMocks();
    await cleanUp();
  }, 120_000);

  it("answers the same for every merchant, and prints nothing of them", async () => {
    const [mona, ali] = [await person(), await person()];
    const email = `shop-${randomUUID()}@example.test`;
    await makeMerchant({ email });
    session.user = ali.userId;
    expect(await actions.requestMerchant({ merchant: email, reason: "I visited them" })).toEqual({ error: null });
    session.user = mona.userId;
    for (const merchant of [email, `nobody-${randomUUID()}@example.test`, "01012345678"]) {
      expect(await actions.requestMerchant({ merchant, reason: "I visited them" })).toEqual({ error: null });
    }
    expect(refresh).toHaveBeenCalledTimes(4);
    const rows = await d.db.select({ merchant: d.salesMerchantRequests.merchant }).from(d.salesMerchantRequests).where(d.eq(d.salesMerchantRequests.memberId, mona.id));
    expect(rows).toHaveLength(3);
    expect(await actions.requestMerchant({ merchant: "", reason: "" })).toEqual({ error: "invalid", fields: ["merchant", "reason"] });
    for (const merchant of ["A shop in Tanta", "🌸🌸"]) expect(await actions.requestMerchant({ merchant, reason: "I visited them" })).toEqual({ error: "invalid", fields: ["merchant"] });
    expect(JSON.stringify(printed)).not.toContain(email);
  });

  it("is only for who works here", async () => {
    const input = { merchant: "hoda@example.test", reason: "I visited them" };
    session.user = null;
    expect(await actions.requestMerchant(input)).toEqual({ error: "signed_out" });
    session.user = (await makeLogin()).id;
    expect(await actions.requestMerchant(input)).toEqual({ error: "team_closed" });
    session.user = (await person({ status: "paused" })).userId;
    expect(await actions.requestMerchant(input)).toEqual({ error: "team_paused" });
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
