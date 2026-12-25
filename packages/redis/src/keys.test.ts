import { afterEach, describe, expect, it, vi } from "vitest";
import { hashIdentity, redisKey, storeKey } from "./keys";

const SELLER_A = "11111111-1111-4111-8111-111111111111";
const SELLER_B = "22222222-2222-4222-8222-222222222222";
const STORE = "33333333-3333-4333-8333-333333333333";

afterEach(() => vi.unstubAllEnvs());

describe("redisKey", () => {
  it("is tby:<env>:v1:<use>:…, with APP_ENV before NODE_ENV", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("APP_ENV", "");
    expect(redisKey("rl", "signup", "x")).toBe("tby:production:v1:rl:signup:x");
    vi.stubEnv("APP_ENV", "staging");
    expect(redisKey("rl", "signup", "x")).toBe("tby:staging:v1:rl:signup:x");
  });

  it("escapes separators, so parts can't be moved between positions", () => {
    expect(redisKey("ai", "a:b", "c")).not.toBe(redisKey("ai", "a", "b:c"));
    expect(redisKey("ai", "a:b")).not.toBe(redisKey("ai", "a", "b"));
    expect(redisKey("ai", "a%3Ab")).not.toBe(redisKey("ai", "a:b"));
    expect(redisKey("ai", "a", "")).not.toBe(redisKey("ai", "a"));
  });
});

describe("storeKey", () => {
  it("never gives two sellers or two stores the same key", () => {
    const keys = [
      storeKey("x", { sellerId: SELLER_A, storeId: STORE }, "h"),
      storeKey("x", { sellerId: SELLER_B, storeId: STORE }, "h"),
      storeKey("x", { sellerId: SELLER_A, storeId: SELLER_B }, "h"),
    ];
    expect(new Set(keys).size).toBe(3);
    expect(keys[0]).toContain(`:x:${SELLER_A}:${STORE}:h`);
  });

  it("refuses ids that aren't uuids", () => {
    expect(() => storeKey("x", { sellerId: "", storeId: STORE })).toThrow();
    expect(() => storeKey("x", { sellerId: SELLER_A, storeId: `${STORE}:*` })).toThrow();
  });
});

describe("hashIdentity", () => {
  it("is stable, keyed by the secret, and never holds the value", () => {
    vi.stubEnv("REVALIDATE_SECRET", "one");
    const first = hashIdentity("01012345678");
    expect(hashIdentity("01012345678")).toBe(first);
    expect(first).toMatch(/^[0-9a-f]{64}$/);
    vi.stubEnv("REVALIDATE_SECRET", "two");
    expect(hashIdentity("01012345678")).not.toBe(first);
  });

  it("works without a secret", () => {
    vi.stubEnv("REVALIDATE_SECRET", "");
    expect(hashIdentity("1.2.3.4")).toMatch(/^[0-9a-f]{64}$/);
  });
});
