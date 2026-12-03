import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * actions/customer.ts writes only the fields a shopper may change. A server
 * action is a public endpoint: the types of its arguments check nothing, so each
 * case sends the extra columns a browser never would.
 */
const USER = "11111111-1111-4111-8111-111111111111";
const VICTIM = "22222222-2222-4222-8222-222222222222";
const ADDRESS = "33333333-3333-4333-8333-333333333333";

const fake = vi.hoisted(() => ({ writes: [] as { op: string; values: Record<string, unknown>; where?: string }[], found: [] as unknown[], user: "" }));

vi.mock("@workspace/db", async (original) => {
  const real = await original<typeof import("@workspace/db")>();
  const write = (op: string) => (table: typeof real.users) => {
    const name = (table as unknown as Record<symbol, string>)[Symbol.for("drizzle:Name")];
    const entry: (typeof fake.writes)[number] = { op: `${op} ${name}`, values: {} };
    const chain = {
      set: (v: Record<string, unknown>) => ((entry.values = v), chain),
      values: (v: Record<string, unknown>) => ((entry.values = v), chain),
      where: (w: never) => {
        // Only written out, never run.
        const query = real.db.select().from(table).where(w).toSQL();
        entry.where = `${query.sql} ${JSON.stringify(query.params)}`;
        return chain;
      },
      returning: () => chain,
      then: (ok: (v: unknown) => unknown) => {
        fake.writes.push(entry);
        return Promise.resolve([{ id: "row" }]).then(ok);
      },
    };
    return chain;
  };
  const db = {
    update: write("update"),
    insert: write("insert"),
    query: { userAddresses: { findFirst: async () => fake.found.shift() } },
    transaction: async (fn: (tx: unknown) => unknown) => fn(db),
  };
  return { ...real, db };
});
vi.mock("@/actions/auth", () => ({ getUser: async () => ({ user: { id: fake.user } }) }));
vi.mock("@/lib/get-current-user-id", () => ({ getCurrentUserId: async () => fake.user, getOrCreateCurrentUserId: async () => fake.user }));
vi.mock("@/lib/guest-user", () => ({ syncGuestProfileFromFirstAddress: async () => {} }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const actions = await import("@/actions/customer");

const address = {
  addressType: "both" as const,
  fullName: "Mona Ali",
  phone: "01012345678",
  addressLine1: "12 Nasr Street",
  city: "Nasr City",
  state: "Cairo",
  postalCode: "",
  country: "Egypt",
  isDefault: false,
  isBusinessAddress: false,
  latitude: 30.1,
  longitude: 31.2,
};
const injected = { id: VICTIM, userId: VICTIM, createdAt: "2000-01-01", role: "admin", isVerified: true, isSuspended: false, isGuest: false, referredBy: VICTIM };
const written = (op: string) => fake.writes.filter((w) => w.op === op);
const FORBIDDEN = ["id", "createdAt", "role", "isVerified", "isSuspended", "isGuest", "referredBy"];

beforeEach(() => {
  fake.writes.length = 0;
  fake.found.length = 0;
  // A fresh person per test, so the rate limit of one doesn't reach the next.
  fake.user = USER.replace(/^.{8}/, crypto.randomUUID().slice(0, 8));
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe("customer actions write only what a shopper may change", () => {
  it("updateAddress keeps the owner and the id", async () => {
    expect(await actions.updateAddress(ADDRESS, { ...address, ...injected })).toMatchObject({ success: true });
    const [update] = written("update user_addresses");
    expect(update!.values).toMatchObject({ fullName: "Mona Ali", city: "Nasr City", latitude: 30.1 });
    for (const key of [...FORBIDDEN, "userId"]) expect(update!.values).not.toHaveProperty(key);
    expect(update!.where).toContain(ADDRESS);
    expect(update!.where).toContain(fake.user);
  });

  it("addAddress is always the session's own new row", async () => {
    expect(await actions.addAddress({ ...address, ...injected })).toMatchObject({ success: true });
    const [insert] = written("insert user_addresses");
    expect(insert!.values).toMatchObject({ userId: fake.user, fullName: "Mona Ali", latitude: 30.1 });
    for (const key of FORBIDDEN) expect(insert!.values).not.toHaveProperty(key);
  });

  it("updatePreferences can't change a role", async () => {
    expect(await actions.updatePreferences({ preferredLanguage: "ar", ...injected } as never)).toMatchObject({ success: true });
    const [update] = written("update users");
    expect(update!.values).toMatchObject({ preferredLanguage: "ar" });
    expect(Object.keys(update!.values).sort()).toEqual(["preferredLanguage", "updatedAt"]);
  });

  it("addPaymentMethod keeps its id, and bills only to the shopper's own address", async () => {
    const method = { type: "card" as const, last4: "4242", ...injected };
    expect(await actions.addPaymentMethod(method)).toMatchObject({ success: true });
    const [insert] = written("insert payment_methods");
    expect(insert!.values).toMatchObject({ userId: fake.user, type: "card", last4: "4242" });
    for (const key of FORBIDDEN) expect(insert!.values).not.toHaveProperty(key);

    fake.writes.length = 0;
    expect(await actions.addPaymentMethod({ ...method, billingAddressId: VICTIM })).toMatchObject({ success: false });
    expect(fake.writes).toEqual([]);
    fake.found.push({ id: ADDRESS });
    expect(await actions.addPaymentMethod({ ...method, billingAddressId: ADDRESS })).toMatchObject({ success: true });
  });

  it("writes nothing for values that are not an address or preferences", async () => {
    expect(await actions.updateAddress(ADDRESS, { ...address, isDefault: true, fullName: { x: 1 } } as never)).toMatchObject({ success: false });
    expect(await actions.updateAddress("not-an-id", { ...address, isDefault: true })).toMatchObject({ success: false });
    expect(await actions.addAddress({ ...address, phone: "1" })).toMatchObject({ success: false });
    expect(await actions.updatePreferences({ preferredLanguage: { x: 1 } } as never)).toMatchObject({ success: false });
    expect(fake.writes).toEqual([]);
  });

  it("limits how fast one person saves addresses", async () => {
    for (let i = 0; i < 40; i++) await actions.updateAddress(ADDRESS, address);
    fake.writes.length = 0;
    expect(await actions.updateAddress(ADDRESS, address)).toMatchObject({ success: false });
    expect(await actions.addAddress(address)).toMatchObject({ success: false });
    expect(fake.writes).toEqual([]);
  });
});
