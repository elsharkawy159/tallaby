import { describe, expect, it } from "vitest";
import { confirmAccountDeletionSchema, DELETION_CODE_MAX_ATTEMPTS } from "./delete-account.dto";
import {
  deletionCodeExpiry,
  deletionCodeMatches,
  deletionCodeState,
  deletionNoticeDate,
  deriveDeletionCodeKey,
  hashDeletionCode,
  isDeletionTableMissing,
  newDeletionCode,
  purgeAfterFrom,
} from "./delete-account.lib";

const key = deriveDeletionCodeKey(Buffer.alloc(32, 7));
const SELLER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const now = new Date("2026-12-09T10:00:00.000Z");

describe("deletion code", () => {
  it("is six digits", () => {
    for (let i = 0; i < 50; i++) expect(newDeletionCode()).toMatch(/^\d{6}$/);
  });

  it("matches only the same code of the same seller", () => {
    const stored = hashDeletionCode(key, SELLER, "048213");
    expect(stored).not.toContain("048213");
    expect(deletionCodeMatches(key, SELLER, "048213", stored)).toBe(true);
    expect(deletionCodeMatches(key, SELLER, "048214", stored)).toBe(false);
    expect(deletionCodeMatches(key, OTHER, "048213", stored)).toBe(false);
    expect(deletionCodeMatches(deriveDeletionCodeKey(Buffer.alloc(32, 8)), SELLER, "048213", stored)).toBe(false);
    expect(deletionCodeMatches(key, SELLER, "048213", "short")).toBe(false);
  });

  it("works for 10 minutes", () => {
    expect(deletionCodeExpiry(now).toISOString()).toBe("2026-12-09T10:10:00.000Z");
  });

  it("knows when it can still be tried", () => {
    const expiresAt = deletionCodeExpiry(now).toISOString();
    expect(deletionCodeState({ expiresAt, attempts: 0, usedAt: null }, now)).toBe("usable");
    expect(deletionCodeState({ expiresAt, attempts: DELETION_CODE_MAX_ATTEMPTS - 1, usedAt: null }, now)).toBe("usable");
    expect(deletionCodeState({ expiresAt, attempts: DELETION_CODE_MAX_ATTEMPTS, usedAt: null }, now)).toBe("locked");
    expect(deletionCodeState({ expiresAt, attempts: 0, usedAt: now.toISOString() }, now)).toBe("used");
    expect(deletionCodeState({ expiresAt, attempts: 0, usedAt: null }, new Date("2026-12-09T10:10:00.000Z"))).toBe("expired");
  });
});

describe("purge date", () => {
  it("is 30 days after the request", () => {
    expect(purgeAfterFrom(now).toISOString()).toBe("2027-01-08T10:00:00.000Z");
    expect(deletionNoticeDate(purgeAfterFrom(now))).toBe("2027-01-08");
  });
});

describe("confirm input", () => {
  it("needs six digits and the tick", () => {
    expect(confirmAccountDeletionSchema.safeParse({ code: " 048213 ", understood: true }).success).toBe(true);
    expect(confirmAccountDeletionSchema.safeParse({ code: "048213", understood: false }).success).toBe(false);
    expect(confirmAccountDeletionSchema.safeParse({ code: "48213", understood: true }).success).toBe(false);
    expect(confirmAccountDeletionSchema.safeParse({ code: "04821a", understood: true }).success).toBe(false);
    expect(confirmAccountDeletionSchema.safeParse({ code: "048213" }).success).toBe(false);
  });
});

describe("missing table", () => {
  it("reads 42P01, also wrapped", () => {
    expect(isDeletionTableMissing({ code: "42P01" })).toBe(true);
    expect(isDeletionTableMissing({ cause: { code: "42P01" } })).toBe(true);
    expect(isDeletionTableMissing({ code: "23505" })).toBe(false);
    expect(isDeletionTableMissing(null)).toBe(false);
  });
});
