import { and, eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as s from "@workspace/db/schema";
import { FAKE_PASSWORD } from "./testing/fake-supplier";
import { createSupplierWorld, type SupplierWorld } from "./testing/supplier-world";

/** Connecting a supplier account (F-99) with a fake supplier. Skipped when TEST_DATABASE_URL is unset. */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;
const INPUT = { username: "mona", password: FAKE_PASSWORD };

describe.skipIf(!TEST_DATABASE_URL)("supplier connection (integration)", { timeout: 60_000 }, () => {
  let world: SupplierWorld;
  let connection: typeof import("./supplier-connection.server");

  const row = async (storeId: string) =>
    (
      await world.db
        .select()
        .from(s.storeIntegrations)
        .where(and(eq(s.storeIntegrations.storeId, storeId), eq(s.storeIntegrations.provider, "taager")))
    )[0];

  beforeAll(async () => {
    world = await createSupplierWorld(TEST_DATABASE_URL!);
    connection = await import("./supplier-connection.server");
  }, 120_000);

  afterAll(async () => {
    await world?.cleanup();
  });

  beforeEach(async () => {
    world.fake.state.login = "ok";
    world.fake.state.currency = "EGP";
    world.fake.state.calls.length = 0;
    await world.db.delete(s.storeIntegrations).where(eq(s.storeIntegrations.provider, "taager"));
  });

  it("saves the account with its secret encrypted", async () => {
    const { a } = world.w;
    expect(await connection.connectSupplier(world.ctx(a.a1), "taager", INPUT, world.deps)).toEqual({
      success: true,
      data: { accountName: "Mona's account" },
    });
    const saved = await row(a.a1);
    expect(saved).toMatchObject({ status: "connected", externalAccountId: "acc-1", config: { accountName: "Mona's account", currency: "EGP" } });
    expect(JSON.stringify(saved)).not.toContain(FAKE_PASSWORD);
    expect(await connection.getSupplierAccount(a.sellerId, a.a1, "taager")).toMatchObject({
      storeId: a.a1,
      status: "connected",
      secret: INPUT,
      currency: "EGP",
    });
  });

  it("shows nothing to another seller or to the seller's other store", async () => {
    const { a, b } = world.w;
    await world.connect(a.a1);
    expect(await connection.getSupplierAccount(b.sellerId, a.a1, "taager")).toBeNull();
    expect(await connection.getSupplierAccount(a.sellerId, a.a2, "taager")).toBeNull();
    const foreign = { sellerId: b.sellerId, actorId: b.sellerId, storeId: a.a1 };
    expect(await connection.connectSupplier(foreign, "taager", INPUT, world.deps)).toEqual({ success: false, error: "not_found" });
  });

  it("does nothing while the switch is off or the supplier has no adapter", async () => {
    const { a } = world.w;
    expect(await connection.connectSupplier(world.ctx(a.a1), "taager", INPUT)).toEqual({ success: false, error: "not_available" });
    await world.setSwitch(false);
    try {
      expect(await connection.connectSupplier(world.ctx(a.a1), "taager", INPUT, world.deps)).toEqual({ success: false, error: "not_available" });
    } finally {
      await world.setSwitch(true);
    }
    expect(world.fake.state.calls).toEqual([]);
    expect(await row(a.a1)).toBeUndefined();
  });

  it("saves nothing on a wrong login or another currency", async () => {
    const { a } = world.w;
    world.fake.state.login = "invalid_login";
    expect(await connection.connectSupplier(world.ctx(a.a1), "taager", INPUT, world.deps)).toEqual({ success: false, error: "invalid_login" });
    world.fake.state.login = "ok";
    world.fake.state.currency = "SAR";
    expect(await connection.connectSupplier(world.ctx(a.a1), "taager", INPUT, world.deps)).toEqual({ success: false, error: "currency" });
    expect(await row(a.a1)).toBeUndefined();
  });

  it("stops after three failed logins in a row and tells the seller once", async () => {
    const { a } = world.w;
    await world.connect(a.a1);
    const account = (await connection.getSupplierAccount(a.sellerId, a.a1, "taager"))!;
    const record = (result: Parameters<typeof connection.recordSupplierCall>[1]) => connection.recordSupplierCall(account, result);

    await record("invalid_login");
    await record("invalid_login");
    await record("ok");
    await record("invalid_login");
    await record("unavailable");
    await record("rate_limited");
    expect(await record("invalid_login")).toEqual({ stopped: false });
    expect((await row(a.a1))!.status).toBe("connected");
    expect(await record("invalid_login")).toEqual({ stopped: true });
    expect(await record("invalid_login")).toEqual({ stopped: true });
    expect((await row(a.a1))!.status).toBe("error");
    expect((await connection.getSupplierAccount(a.sellerId, a.a1, "taager"))!.status).toBe("error");
    const bells = await world.bells(a.sellerId, "supplier_disconnected");
    expect(bells).toHaveLength(1);
    expect(bells[0]).toMatchObject({ storeId: a.a1, data: { provider: "taager" } });

    await world.connect(a.a1);
    expect(await row(a.a1)).toMatchObject({ status: "connected", lastError: null });
    expect(await record("invalid_login")).toEqual({ stopped: false });
  });
});
