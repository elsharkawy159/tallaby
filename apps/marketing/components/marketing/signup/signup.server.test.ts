import { beforeEach, describe, expect, it, vi } from "vitest";

/** The phone of a new seller, from any country, as the dashboard's own signup takes it. */
const mocks = vi.hoisted(() => ({ setIntent: vi.fn(async (_intent: { subdomain: string; phone: string }) => {}) }));

vi.mock("next/headers", () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined }) }));
vi.mock("@workspace/redis", () => ({ createSharedRateLimiter: () => ({ consume: async () => ({ ok: true }) }) }));
vi.mock("@workspace/lib/stores/server", () => ({ checkStoreSubdomain: async (_seller: string, subdomain: string) => ({ status: "available", subdomain }) }));
vi.mock("@workspace/lib/store-builds/server", () => ({ isStoreBuildIntakeOpen: async () => true }));
vi.mock("@/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("./signup-complete.server", () => ({ builderUrlFor: vi.fn(), completeSignup: vi.fn() }));
vi.mock("./signup-intent.server", () => ({ clearSignupIntentCookie: vi.fn(), setSignupHintCookie: vi.fn(), setSignupIntentCookie: mocks.setIntent }));

const { startGoogleSignup } = await import("./signup.server");
const intake = { intakeId: "11111111-1111-4111-8111-111111111111", token: "t" };
const kept = async (phone: string) => {
  const result = await startGoogleSignup({ subdomain: "noor-store", phone }, intake);
  return result.status === "ok" ? mocks.setIntent.mock.calls.at(-1)?.[0].phone : result;
};

describe("the phone at sign-up", () => {
  beforeEach(() => void mocks.setIntent.mockClear());

  it("takes an Egyptian mobile however it is typed", async () => {
    for (const typed of ["01012345678", "+20 101 234 5678", "0101-234-5678", "٠١٠١٢٣٤٥٦٧٨"]) expect(await kept(typed)).toBe("01012345678");
  });

  it("takes a mobile from another country", async () => {
    expect(await kept("+967 730 102 337")).toBe("+967730102337");
    expect(await kept("00966512345678")).toBe("+966512345678");
  });

  it("refuses what isn't a phone number", async () => {
    for (const typed of ["", "123", "0221234567", "my number"]) expect(await kept(typed)).toEqual({ status: "error", error: "phoneInvalid" });
  });
});
