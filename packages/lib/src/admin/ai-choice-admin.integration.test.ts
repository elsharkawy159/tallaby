import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createAuthUsers } from "../../../db/src/testing/auth-users";

const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

/** Admin › AI usage against a real Postgres. Each write is rolled back. */
describe.skipIf(!TEST_DATABASE_URL)("which AI answers sellers (integration)", () => {
  const adminId = randomUUID();
  const sellerId = randomUUID();
  let lib: typeof import("./ai-choice-admin.server");
  let d: typeof import("@workspace/db");
  class Undo extends Error {}

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL;
    d = await import("@workspace/db");
    lib = await import("./ai-choice-admin.server");
    await createAuthUsers(adminId, sellerId);
    await d.db.insert(d.users).values([
      { id: adminId, isGuest: false, role: "admin", isVerified: true },
      { id: sellerId, isGuest: false, role: "seller", isVerified: true },
    ]);
  });
  afterAll(async () => {
    await d?.db.delete(d.users).where(d.inArray(d.users.id, [adminId, sellerId]));
  });

  it("saves both switches together and logs who changed them; a seller can't", async () => {
    await expect(
      d.db.transaction(async (tx) => {
        const stored = async () =>
          Object.fromEntries(
            (await tx.select().from(d.platformSwitches).where(d.inArray(d.platformSwitches.key, ["ai_claude", "ai_claude_sonnet"]))).map((row) => [row.key, row.enabled]),
          );
        expect(await lib.setAiSwitches(adminId, { ai_claude: true, ai_claude_sonnet: true }, tx)).toEqual({ success: true });
        expect(await stored()).toEqual({ ai_claude: true, ai_claude_sonnet: true });
        expect(await lib.setAiSwitches(adminId, { ai_claude: false, ai_claude_sonnet: false }, tx)).toEqual({ success: true });
        expect(await stored()).toEqual({ ai_claude: false, ai_claude_sonnet: false });
        expect(await lib.setAiSwitches(sellerId, { ai_claude: true, ai_claude_sonnet: false }, tx)).toEqual({ success: false, error: "not_admin" });
        expect(await stored()).toEqual({ ai_claude: false, ai_claude_sonnet: false });
        const audits = await tx.select().from(d.adminAuditLog).where(d.eq(d.adminAuditLog.actorId, adminId));
        expect(audits.map((row) => row.action)).toEqual(["set_ai_model", "set_ai_model"]);
        expect(audits.map((row) => row.before)).toContainEqual({ ai_claude: true, ai_claude_sonnet: true });
        throw new Undo();
      }),
    ).rejects.toBeInstanceOf(Undo);
  });
});
