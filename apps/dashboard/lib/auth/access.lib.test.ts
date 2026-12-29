import { permissionsFor } from "@workspace/lib/staff";
import { describe, expect, it } from "vitest";
import {
  checkSellerAccess,
  checkStaffActor,
  checkStaffStoreAccess,
  checkStoreAccess,
  isUuid,
  type StaffStoreRecord,
  type StoreRecord,
} from "./access.lib";

const SELLER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";

const store = (over: Partial<StoreRecord> = {}): StoreRecord => ({
  id: "33333333-3333-4333-8333-333333333333",
  sellerId: SELLER,
  status: "active",
  deletedAt: null,
  ...over,
});

describe("checkSellerAccess", () => {
  it("refuses a missing seller row", () => {
    expect(checkSellerAccess(null, {})).toEqual({ ok: false, code: "no_seller" });
  });

  it("lets approved sellers read and write", () => {
    expect(checkSellerAccess("approved", { forWrite: true })).toEqual({ ok: true });
  });

  it("lets restricted sellers read and write (they keep the dashboard)", () => {
    expect(checkSellerAccess("restricted", {})).toEqual({ ok: true });
    expect(checkSellerAccess("restricted", { forWrite: true })).toEqual({ ok: true });
  });

  it("blocks pending and suspended sellers", () => {
    expect(checkSellerAccess("pending", {})).toEqual({ ok: false, code: "seller_blocked" });
    expect(checkSellerAccess("suspended", { forWrite: true })).toEqual({ ok: false, code: "seller_blocked" });
  });

  it("treats an unknown or null status as pending", () => {
    expect(checkSellerAccess("weird", {})).toEqual({ ok: false, code: "seller_blocked" });
  });
});

describe("checkStoreAccess", () => {
  it("allows the owner on an active store", () => {
    expect(checkStoreAccess(store(), SELLER, "approved", { forWrite: true, forPublish: true })).toEqual({ ok: true });
  });

  it("hides a missing store as not_found", () => {
    expect(checkStoreAccess(null, SELLER, "approved", {})).toEqual({ ok: false, code: "not_found" });
  });

  it("hides another seller's store as not_found (never reveals existence)", () => {
    expect(checkStoreAccess(store({ sellerId: OTHER }), SELLER, "approved", {})).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("hides a soft-deleted store as not_found", () => {
    expect(checkStoreAccess(store({ deletedAt: "2026-10-01T00:00:00Z" }), SELLER, "approved", {})).toEqual({
      ok: false,
      code: "not_found",
    });
  });

  it("keeps archived stores readable but read-only", () => {
    const archived = store({ status: "archived" });
    expect(checkStoreAccess(archived, SELLER, "approved", {})).toEqual({ ok: true });
    expect(checkStoreAccess(archived, SELLER, "approved", { forWrite: true })).toEqual({
      ok: false,
      code: "store_read_only",
    });
  });

  it("keeps admin-suspended stores read-only", () => {
    expect(checkStoreAccess(store({ status: "suspended" }), SELLER, "approved", { forWrite: true })).toEqual({
      ok: false,
      code: "store_read_only",
    });
  });

  it("lets restricted sellers edit but not publish (A5)", () => {
    expect(checkStoreAccess(store(), SELLER, "restricted", { forWrite: true })).toEqual({ ok: true });
    expect(checkStoreAccess(store(), SELLER, "restricted", { forPublish: true })).toEqual({
      ok: false,
      code: "publish_blocked",
    });
  });
});

describe("checkStaffActor (the staff member's own standing)", () => {
  it("allows a user with no seller account, or an approved or restricted one", () => {
    expect(checkStaffActor({ suspended: false, ownSellerStatus: null })).toEqual({ ok: true });
    expect(checkStaffActor({ suspended: false, ownSellerStatus: "approved" })).toEqual({ ok: true });
    expect(checkStaffActor({ suspended: false, ownSellerStatus: "restricted" })).toEqual({ ok: true });
  });

  it("blocks a suspended user and a blocked own seller account; no users row passes", () => {
    expect(checkStaffActor({ suspended: true, ownSellerStatus: null })).toEqual({ ok: false, code: "seller_blocked" });
    expect(checkStaffActor({ suspended: false, ownSellerStatus: "suspended" })).toEqual({ ok: false, code: "seller_blocked" });
    expect(checkStaffActor({ suspended: false, ownSellerStatus: "pending" })).toEqual({ ok: false, code: "seller_blocked" });
    expect(checkStaffActor(null)).toEqual({ ok: true });
  });
});

describe("isUuid", () => {
  it("accepts uuids and rejects anything else", () => {
    expect(isUuid(SELLER)).toBe(true);
    expect(isUuid("not-a-uuid")).toBe(false);
    expect(isUuid("")).toBe(false);
    expect(isUuid("33333333-3333-4333-8333-333333333333' OR 1=1")).toBe(false);
  });
});

describe("checkStaffStoreAccess (F-09c)", () => {
  const member = (over: Partial<StaffStoreRecord> = {}): StaffStoreRecord => ({
    role: "orders",
    permissions: permissionsFor(over.role ?? "orders"),
    ownerStatus: "approved",
    storeStatus: "active",
    ...over,
  });

  it("follows the person's own switches, not the role (F-196)", () => {
    const own = member({ role: "manager", permissions: permissionsFor("manager", ["orders.view"]) });
    expect(checkStaffStoreAccess(own, "orders.view", {})).toEqual({ ok: true });
    expect(checkStaffStoreAccess(own, "orders.manage", {})).toEqual({ ok: false, code: "forbidden" });
  });

  it("refuses no membership as not_found (never forbidden, never reveals the store)", () => {
    expect(checkStaffStoreAccess(null, "orders.view", {})).toEqual({ ok: false, code: "not_found" });
    expect(checkStaffStoreAccess(null, "member", {})).toEqual({ ok: false, code: "not_found" });
  });

  it("treats an unknown role or a missing owner row as no membership", () => {
    expect(checkStaffStoreAccess(member({ role: "owner" }), "orders.view", {})).toEqual({ ok: false, code: "not_found" });
    expect(checkStaffStoreAccess(member({ ownerStatus: null }), "orders.view", {})).toEqual({ ok: false, code: "not_found" });
  });

  it.each([
    ["manager", "orders.refund", true],
    ["manager", "website.publish", true],
    ["orders", "orders.manage", true],
    ["orders", "customers.view", true],
    ["orders", "orders.refund", false],
    ["orders", "products.edit", false],
    ["orders", "website.manage", false],
    ["products", "products.edit", true],
    ["products", "customers.view", false],
    ["products", "orders.view", false],
    ["website", "website.publish", true],
    ["website", "products.edit", false],
    ["website", "orders.view", false],
  ] as const)("%s × %s → %s", (role, permission, allowed) => {
    expect(checkStaffStoreAccess(member({ role }), permission, {})).toEqual(
      allowed ? { ok: true } : { ok: false, code: "forbidden" },
    );
  });

  it("lets every role pass the member check", () => {
    for (const role of ["manager", "orders", "products", "website"]) {
      expect(checkStaffStoreAccess(member({ role }), "member", {})).toEqual({ ok: true });
    }
  });

  it("blocks staff of a pending or suspended owner like the owner", () => {
    expect(checkStaffStoreAccess(member({ ownerStatus: "suspended" }), "orders.view", {})).toEqual({ ok: false, code: "seller_blocked" });
    expect(checkStaffStoreAccess(member({ ownerStatus: "pending" }), "member", {})).toEqual({ ok: false, code: "seller_blocked" });
    expect(checkStaffStoreAccess(member({ ownerStatus: "restricted" }), "orders.view", { forWrite: true })).toEqual({ ok: true });
  });

  it("denies staff an archived or suspended store entirely, reads included, as not_found", () => {
    for (const storeStatus of ["archived", "suspended"]) {
      const closed = member({ role: "manager", storeStatus });
      expect(checkStaffStoreAccess(closed, "member", {})).toEqual({ ok: false, code: "not_found" });
      expect(checkStaffStoreAccess(closed, "orders.view", {})).toEqual({ ok: false, code: "not_found" });
      expect(checkStaffStoreAccess(closed, "orders.manage", { forWrite: true })).toEqual({ ok: false, code: "not_found" });
      // Never says more than a missing membership would (no "forbidden" for a role without the permission).
      expect(checkStaffStoreAccess(closed, "website.manage", { forWrite: true })).toEqual({ ok: false, code: "not_found" });
    }
  });

  it("refuses publishing while the owner is restricted", () => {
    expect(checkStaffStoreAccess(member({ role: "website", ownerStatus: "restricted" }), "website.publish", { forPublish: true })).toEqual({
      ok: false,
      code: "publish_blocked",
    });
  });
});
