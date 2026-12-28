import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { aiMessages, db, eq } from "@workspace/db";
import { logAiMessage } from "@workspace/ai";

const access = vi.hoisted(() => ({ sellerId: "" }));
vi.mock("@/lib/auth/store-or-staff.server", () => ({ requireSellerOrStaff: async () => ({ seller: { sellerId: access.sellerId }, shared: null }) }));

import { purgeOldAiMessages } from "./cleanup.server";
import { rateAiMessage } from "./feedback.server";

/** The AI message log (0225, F-187) on a real database: docs/ops/test-database.md. */
const SELLER = process.env.TEST_SELLER_ID;
const FEATURE = `test_${randomUUID()}`;

const rows = () => db.select().from(aiMessages).where(eq(aiMessages.feature, FEATURE));
const log = () => logAiMessage({ sellerId: SELLER!, feature: FEATURE, status: "ok", request: "اكتب وصف", response: "تم" });

describe.skipIf(!process.env.TEST_DATABASE_URL || !SELLER)("ai_messages", () => {
  beforeEach(async () => {
    access.sellerId = SELLER!;
    await db.delete(aiMessages).where(eq(aiMessages.feature, FEATURE));
  });
  afterAll(async () => {
    await db.delete(aiMessages).where(eq(aiMessages.feature, FEATURE));
  });

  it("saves an answer, its texts cut to the table's limits", async () => {
    const id = await logAiMessage({ sellerId: SELLER!, feature: FEATURE, status: "ok", request: "س".repeat(9000), response: "😀".repeat(9000) });
    expect(id).toEqual(expect.any(String));
    expect((await rows())[0]).toMatchObject({ id, storeId: null, feedback: 0, cached: false });
  });

  it("an unknown seller is not logged, and nothing throws", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await logAiMessage({ sellerId: randomUUID(), feature: FEATURE, status: "ok", request: "x" })).toBeNull();
    error.mockRestore();
  });

  it("keeps the first rating only, and refuses another seller's", async () => {
    const id = (await log())!;
    access.sellerId = randomUUID();
    expect(await rateAiMessage(id, 1)).toBe(false);
    access.sellerId = SELLER!;
    expect(await rateAiMessage(id, -1)).toBe(true);
    expect(await rateAiMessage(id, 1)).toBe(false);
    expect((await rows())[0]).toMatchObject({ feedback: -1, feedbackAt: expect.any(String) });
  });

  it("deletes only what is older than 90 days", async () => {
    const [old, recent] = [(await log())!, (await log())!];
    const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
    await db.update(aiMessages).set({ createdAt: daysAgo(91) }).where(eq(aiMessages.id, old));
    await db.update(aiMessages).set({ createdAt: daysAgo(89) }).where(eq(aiMessages.id, recent));
    await purgeOldAiMessages();
    expect((await rows()).map((row) => row.id)).toEqual([recent]);
  });
});
