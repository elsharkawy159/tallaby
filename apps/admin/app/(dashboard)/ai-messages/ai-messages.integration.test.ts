import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it, vi } from "vitest";
import { aiMessages, db, inArray } from "@workspace/db";

vi.mock("@/lib/auth/admin-auth", () => ({ validateAdminAccess: async () => ({}) }));

import { getAiMessages } from "./ai-messages.server";

/** The Admin list of `ai_messages` (0225, F-187) on a real database: docs/ops/test-database.md. */
const SELLER = process.env.TEST_SELLER_ID;
const word = randomUUID();
const ids: string[] = [];

describe.skipIf(!process.env.TEST_DATABASE_URL || !SELLER)("getAiMessages", () => {
  afterAll(async () => {
    if (ids.length) await db.delete(aiMessages).where(inArray(aiMessages.id, ids));
  });

  it("finds a message by its text, its answer, its tool and its rating", async () => {
    const saved = await db
      .insert(aiMessages)
      .values([
        { sellerId: SELLER!, feature: "edit_with_ai", request: `${word} title`, response: "Done.", feedback: -1 },
        { sellerId: SELLER!, feature: "seo_write", request: "x", response: `{"t":"${word}"}`, feedback: 1 },
        { sellerId: SELLER!, feature: "seo_write", request: word, status: "error", errorCode: "timeout" },
      ])
      .returning({ id: aiMessages.id });
    ids.push(...saved.map((row) => row.id));

    const list = async (over: object) => {
      const result = await getAiMessages({ filter: "all", feature: null, q: word, page: 1, ...over });
      if (result.status !== "ok") throw new Error(result.status);
      return result;
    };
    const all = await list({});
    expect(all.total).toBe(3);
    expect(all.rows.every((row) => row.sellerId === SELLER && row.sellerName)).toBe(true);
    expect(all.stats.disliked).toBeGreaterThanOrEqual(1);
    expect((await list({ filter: "disliked" })).rows.map((row) => row.feature)).toEqual(["edit_with_ai"]);
    expect((await list({ filter: "failed" })).rows.map((row) => row.errorCode)).toEqual(["timeout"]);
    expect((await list({ feature: "seo_write" })).total).toBe(2);
  });
});
