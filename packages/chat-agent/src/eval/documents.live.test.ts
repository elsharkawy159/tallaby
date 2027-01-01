import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { chatAccounts, db, inArray } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { ensureOutsideAccount } from "../accounts/chat-account.server";
import { createExternalConnector } from "../connectors/external/external-connector.server";
import { saveDocument } from "../documents/documents.server";
import { addOutsideSite } from "../sites/outside-site.server";
import { DOCUMENT_QUESTIONS, DOCUMENTS } from "./documents.data";
import { canRunLive } from "./live.server";

/** Does a question find its document, in either language? Five real calls (see chat-cost.live.test.ts for how to run it). */
describe.skipIf(!canRunLive())("documents in both languages (live)", () => {
  let world: IsolationWorld;
  beforeAll(async () => void (world = await createIsolationWorld(db as never)), 60_000);
  afterAll(async () => {
    if (world) await db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId]));
    await world?.cleanup();
  });

  it("finds the right piece for all 20 questions", async () => {
    const accountId = await ensureOutsideAccount(world.a.sellerId, "ar");
    const site = await addOutsideSite(accountId, `q${randomUUID().slice(0, 12)}.com`);
    if (!site.ok) throw new Error(site.error);
    const scope = { accountId, siteId: site.siteId };
    for (const saved of await Promise.all(DOCUMENTS.map((document) => saveDocument(scope, document)))) expect(saved).toMatchObject({ ok: true, bothLanguages: true });
    const connector = createExternalConnector(scope, { name: "متجر" });
    const missed: string[] = [];
    for (const { text, has } of DOCUMENT_QUESTIONS) if (!(await connector.knowledge(text)).some(({ answer }) => answer.includes(has))) missed.push(text);
    expect(missed).toEqual([]);
  }, 120_000);
});
