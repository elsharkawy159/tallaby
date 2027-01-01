import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { chatAccounts, chatSites, chatTrials, db, eq, inArray } from "@workspace/db";
import { createIsolationWorld, type IsolationWorld } from "../../../lib/src/stores/isolation.fixtures";
import { ensureOutsideAccount, startTrial } from "../accounts/chat-account.server";
import { saveChatSettings } from "../settings/settings.server";
import { DEFAULT_CHAT_SETTINGS } from "../settings/settings.dto";
import { checkInstall } from "./check-install.server";
import { findOutsideSite, openOutsideChat } from "./outside-chat.server";
import { addOutsideSite } from "./outside-site.server";

let on = true;
vi.mock("@workspace/lib/stores/switches/server", () => ({ isSwitchOn: async () => on }));

describe.skipIf(!process.env.TEST_DATABASE_URL)("the chat of another website (integration)", () => {
  let world: IsolationWorld;
  const now = new Date("2027-02-10T10:00:00Z");
  const later = (days: number) => new Date(now.getTime() + days * 86_400_000);

  const site = async (userId: string) => {
    const accountId = await ensureOutsideAccount(userId, "ar");
    const host = `s${randomUUID().slice(0, 12)}.com`;
    const added = await addOutsideSite(accountId, host, now);
    if (!added.ok) throw new Error(added.error);
    return { scope: { accountId, siteId: added.siteId }, key: added.publicKey, host };
  };

  beforeAll(async () => {
    world = await createIsolationWorld(db as never);
  }, 60_000);
  beforeEach(async () => {
    on = true;
    await db.delete(chatAccounts).where(inArray(chatAccounts.userId, [world.a.sellerId, world.b.sellerId]));
    await db.delete(chatTrials);
  });
  afterAll(async () => {
    await db.delete(chatTrials);
    await world?.cleanup();
  });

  it("opens only with its own key, while the trial runs and nothing is paused", async () => {
    const [a, b] = [await site(world.a.sellerId), await site(world.b.sellerId)];
    expect(await openOutsideChat(a.key, now)).toBeNull();
    await startTrial(a.scope.accountId, now);
    expect(await openOutsideChat(a.key, now)).toMatchObject({ scope: a.scope, host: a.host, credit: true });
    expect(await openOutsideChat(b.key, now)).toBeNull();
    for (const key of ["", "x", "'; --", randomUUID(), a.key.toLowerCase() === a.key ? "A".repeat(22) : a.key.toLowerCase()]) expect(await findOutsideSite(key)).toBeNull();
    expect(await openOutsideChat(a.key, later(8))).toBeNull();
    on = false;
    expect(await openOutsideChat(a.key, now)).toBeNull();
    on = true;
    await saveChatSettings(a.scope, { ...DEFAULT_CHAT_SETTINGS, showCredit: false });
    expect((await openOutsideChat(a.key, now))?.credit).toBe(true);
    await db.update(chatAccounts).set({ plan: "grow", paidFrom: "2027-02-01", paidUntil: "2027-02-28T22:00:00Z" }).where(eq(chatAccounts.id, a.scope.accountId));
    // Hiding it counts only when it is saved on a plan that may.
    expect((await openOutsideChat(a.key, now))?.credit).toBe(true);
    await saveChatSettings(a.scope, { ...DEFAULT_CHAT_SETTINGS, showCredit: false }, now);
    expect((await openOutsideChat(a.key, now))?.credit).toBe(false);
  });

  it("finds our code only inside our own tag", async () => {
    const { scope, key } = await site(world.a.sellerId);
    const check = (body: string, status = 200) => checkInstall(scope, { get: async (url) => ({ status, body, finalUrl: url }) });
    expect(await check(`<p>${key} /widget.js</p>`)).toBe("not_found");
    expect(await check(`<script src="https://chat.tallaby.com/widget.js" data-site="${"A".repeat(22)}"></script>`)).toBe("not_found");
    expect(await check("", 503)).toBe("unreachable");
    expect(await checkInstall(scope, { get: async () => Promise.reject(new Error("down")) })).toBe("unreachable");
    expect((await db.select({ at: chatSites.verifiedAt }).from(chatSites).where(eq(chatSites.id, scope.siteId)))[0]?.at).toBeNull();
    expect(await check(`<script async src="https://chat.tallaby.com/widget.js"\n data-site="${key}"></script>`)).toBe("verified");
  });
});
