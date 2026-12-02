import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  SOUQ_HANDOFF_TTL_SECONDS,
  signSouqHandoff,
  souqHandoffKey,
  verifySouqHandoff,
  type SouqHandoffInput,
} from "./souq-handoff.lib";

const SECRET = "test-secret-that-is-long-enough-0123456789";
const key = souqHandoffKey(SECRET)!;
const NOW = Date.UTC(2026, 11, 2, 10, 0, 0);
const input: SouqHandoffInput = {
  storeId: "11111111-1111-4111-8111-111111111111",
  productId: "22222222-2222-4222-8222-222222222222",
  variantId: "33333333-3333-4333-8333-333333333333",
  quantity: 2,
  buyNow: true,
};

/** A token with any payload, signed with the right key (to test checks past the signature). */
function forge(payload: unknown, signingKey = key): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const mac = createHmac("sha256", signingKey).update("tallaby:souq-handoff|").update(body).digest().toString("base64url");
  return `${body}.${mac}`;
}

describe("souqHandoffKey", () => {
  it("needs a secret of at least 32 characters", () => {
    expect(souqHandoffKey(undefined)).toBeNull();
    expect(souqHandoffKey("")).toBeNull();
    expect(souqHandoffKey("short")).toBeNull();
    expect(souqHandoffKey(" ".repeat(40))).toBeNull();
    expect(souqHandoffKey("x".repeat(32))).toHaveLength(32);
  });

  it("derives a different key from a different secret", () => {
    expect(souqHandoffKey("a".repeat(32))!.equals(souqHandoffKey("b".repeat(32))!)).toBe(false);
  });
});

describe("signSouqHandoff / verifySouqHandoff", () => {
  it("round-trips every field, with a 10-minute expiry", () => {
    const token = signSouqHandoff(input, key, NOW);
    expect(token).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
    const check = verifySouqHandoff(token, key, NOW + 1000);
    expect(check).toEqual({ ok: true, handoff: { ...input, expiresAt: NOW / 1000 + SOUQ_HANDOFF_TTL_SECONDS } });
  });

  it("keeps a product without a variant, and Add to cart", () => {
    const token = signSouqHandoff({ ...input, variantId: null, buyNow: false, quantity: 1 }, key, NOW);
    const check = verifySouqHandoff(token, key, NOW);
    expect(check.ok && check.handoff).toMatchObject({ variantId: null, buyNow: false, quantity: 1 });
  });

  it("refuses a tampered body or signature", () => {
    const token = signSouqHandoff(input, key, NOW);
    const [body, mac] = token.split(".") as [string, string];
    const otherProduct = Buffer.from(
      Buffer.from(body, "base64url").toString("utf8").replace(input.productId, "44444444-4444-4444-8444-444444444444"),
    ).toString("base64url");
    expect(verifySouqHandoff(`${otherProduct}.${mac}`, key, NOW)).toEqual({ ok: false, reason: "signature" });
    const flipped = `${mac.slice(0, -2)}${mac.endsWith("AA") ? "BB" : "AA"}`;
    expect(verifySouqHandoff(`${body}.${flipped}`, key, NOW)).toEqual({ ok: false, reason: "signature" });
    expect(verifySouqHandoff(`${body}.${mac.slice(0, 10)}`, key, NOW)).toEqual({ ok: false, reason: "signature" });
  });

  it("refuses a token signed with another secret", () => {
    const token = signSouqHandoff(input, souqHandoffKey("another-secret-that-is-long-enough-xyz")!, NOW);
    expect(verifySouqHandoff(token, key, NOW)).toEqual({ ok: false, reason: "signature" });
  });

  it("refuses an expired token, and one dated too far ahead", () => {
    const token = signSouqHandoff(input, key, NOW);
    expect(verifySouqHandoff(token, key, NOW + SOUQ_HANDOFF_TTL_SECONDS * 1000).ok).toBe(false);
    expect(verifySouqHandoff(token, key, NOW + SOUQ_HANDOFF_TTL_SECONDS * 1000 + 1)).toEqual({ ok: false, reason: "expired" });
    const farAhead = forge({ v: 1, s: input.storeId, p: input.productId, va: null, q: 1, b: false, e: NOW / 1000 + 86_400 });
    expect(verifySouqHandoff(farAhead, key, NOW)).toEqual({ ok: false, reason: "expired" });
  });

  it("refuses another version, even when signed", () => {
    const v2 = forge({ v: 2, s: input.storeId, p: input.productId, va: null, q: 1, b: false, e: NOW / 1000 + 60 });
    expect(verifySouqHandoff(v2, key, NOW)).toEqual({ ok: false, reason: "version" });
  });

  it("refuses malformed tokens and payloads", () => {
    for (const bad of [undefined, null, 42, "", "abc", "a.b.c", "a b.c", "x".repeat(700)]) {
      expect(verifySouqHandoff(bad, key, NOW).ok).toBe(false);
    }
    const base = { v: 1, s: input.storeId, p: input.productId, va: null, q: 1, b: false, e: NOW / 1000 + 60 };
    for (const payload of [
      { ...base, s: "not-a-uuid" },
      { ...base, va: "nope" },
      { ...base, q: 0 },
      { ...base, q: 100 },
      { ...base, q: 1.5 },
      { ...base, b: "true" },
      { ...base, e: "soon" },
      [base],
    ]) {
      expect(verifySouqHandoff(forge(payload), key, NOW)).toEqual({ ok: false, reason: "malformed" });
    }
  });

  it("will not sign ids or a quantity the route would refuse", () => {
    expect(() => signSouqHandoff({ ...input, storeId: "x" }, key)).toThrow();
    expect(() => signSouqHandoff({ ...input, variantId: "x" }, key)).toThrow();
    expect(() => signSouqHandoff({ ...input, quantity: 0 }, key)).toThrow();
    expect(() => signSouqHandoff({ ...input, quantity: 100 }, key)).toThrow();
  });
});
