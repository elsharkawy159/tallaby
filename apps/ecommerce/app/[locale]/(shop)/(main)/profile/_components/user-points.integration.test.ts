import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createAuthUsers } from "../../../../../../../../packages/db/src/testing/auth-users";

/** A shopper's points balance. Runs only when TEST_DATABASE_URL is set. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
if (TEST_DATABASE_URL) process.env.DATABASE_URL = TEST_DATABASE_URL;

const session = vi.hoisted(() => ({ user: null as { id: string } | null }));
vi.mock("@/lib/auth/current-user", () => ({ getAuthUser: async () => session.user }));
// The balance never needs the public database key: that key must not read anyone's points.
vi.mock("@/supabase/server", () => ({ createClient: async () => Promise.reject(new Error("the public key was used")) }));

describe.skipIf(!TEST_DATABASE_URL)("getUserPoints (integration)", { timeout: 60_000 }, () => {
  const [shopper, other, fresh] = [randomUUID(), randomUUID(), randomUUID()];
  const load = async () => ({ ...(await import("@workspace/db")), ...(await import("./profile.server")) });

  beforeAll(async () => {
    const { db, users, userRewards } = await load();
    await createAuthUsers(shopper, other, fresh);
    await db.insert(users).values([shopper, other, fresh].map((id) => ({ id })));
    await db.insert(userRewards).values([
      { userId: shopper, action: "test", points: 30 },
      { userId: shopper, action: "test", points: -10 },
      { userId: other, action: "test", points: 500 },
    ] as never);
  }, 120_000);

  afterAll(async () => {
    const { db, userRewards, inArray } = await load();
    await db.delete(userRewards).where(inArray(userRewards.userId, [shopper, other]));
  });

  it("adds up the shopper's own points, and nobody else's", async () => {
    const { getUserPoints } = await load();
    session.user = { id: shopper };
    expect(await getUserPoints()).toBe(20);
    session.user = { id: fresh };
    expect(await getUserPoints()).toBe(0);
    session.user = null;
    expect(await getUserPoints()).toBeNull();
  });
});
