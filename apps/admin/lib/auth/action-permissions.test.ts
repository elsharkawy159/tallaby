import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ADMIN_AUDIT_ACTIONS } from "@workspace/lib/admin";
import { AUDIT_ACTION_LABELS } from "@/app/(dashboard)/sellers/[id]/seller-admin.lib";
import type { AdminPermissions } from "./middleware-types";
import { hasPermission } from "./middleware-utils";

/**
 * Every server action in actions/ that changes something checks its permission first and
 * is audited (F-156). A new one fails here until it is in the table. Reads the source, so
 * it needs no database and none of the actions' imports.
 */
type Rule = {
  permission: keyof AdminPermissions;
  /** Audit actions it writes; none only for a change that touches no record of its own. */
  audit: string[];
};

const ACTIONS: Record<string, Record<string, Rule>> = {
  "orders.ts": {
    updateOrderStatus: { permission: "canManageOrders", audit: ["set_order_status"] },
    updateOrderPaymentStatus: { permission: "canManageOrders", audit: ["set_order_payment_status"] },
    updateOrderPricing: { permission: "canManageOrders", audit: ["update_order_pricing"] },
    deleteOrders: { permission: "canManageUsers", audit: ["delete_order"] },
  },
  "pending-carts.ts": {
    markCartReminded: { permission: "canManageOrders", audit: ["mark_cart_reminded"] },
  },
  "products.ts": {
    // Recounts existing reviews when the product page loads.
    repairProductRatingIfStale: { permission: "canManageProducts", audit: [] },
    updateReviewStatus: { permission: "canManageProducts", audit: ["set_review_status"] },
    updateProduct: { permission: "canManageProducts", audit: ["update_product"] },
    updateProductStatus: { permission: "canManageProducts", audit: ["set_store_product_status"] },
    updateProductDirectCheckout: { permission: "canManageProducts", audit: ["set_product_direct_checkout"] },
    approveAllPendingProducts: { permission: "canManageProducts", audit: ["approve_products"] },
  },
  "categories.ts": {
    createCategory: { permission: "canManageProducts", audit: ["create_category"] },
    updateCategory: { permission: "canManageProducts", audit: ["update_category"] },
    deleteCategory: { permission: "canManageProducts", audit: ["delete_category"] },
    // Clears the cache only.
    revalidateCategoriesCache: { permission: "canManageProducts", audit: [] },
  },
  "brands.ts": {
    createBrand: { permission: "canManageProducts", audit: ["create_brand"] },
    updateBrand: { permission: "canManageProducts", audit: ["update_brand"] },
    updateBrandStatus: { permission: "canManageProducts", audit: ["set_brand_status"] },
  },
  "coupons.ts": {
    createCoupon: { permission: "canManageSettings", audit: ["create_coupon"] },
    updateCoupon: { permission: "canManageSettings", audit: ["update_coupon"] },
    setCouponActive: { permission: "canManageSettings", audit: ["reactivate_coupon", "deactivate_coupon"] },
    deleteCoupon: { permission: "canManageSettings", audit: ["delete_coupon"] },
  },
  "affiliates.ts": {
    setAffiliateStatus: { permission: "canManageSettings", audit: ["set_affiliate_status"] },
  },
};

/** Not record changes: sign-in, and the admin's own bell and browser alerts. */
const OUT_OF_SCOPE = ["auth.ts", "notifications.ts", "push.ts"];

const actionsDir = path.resolve(__dirname, "../../actions");
const READ_ONLY = /^(get|search|export)[A-Z]/;
const WRITES = /\.(insert|update|delete|transaction)\(|applyInvalidation\(/;

/** Each exported action of a file with its source text. */
function exportedActions(file: string): [name: string, source: string][] {
  const source = readFileSync(path.join(actionsDir, file), "utf8");
  return source
    .split(/^(?=export )/m)
    .slice(1)
    .flatMap((part): [string, string][] => {
      const name = /^export (?:async function|const) (\w+)/.exec(part)?.[1];
      return name ? [[name, part]] : [];
    });
}

const files = readdirSync(actionsDir).filter((file) => file.endsWith(".ts") && !OUT_OF_SCOPE.includes(file));
const table = Object.entries(ACTIONS).flatMap(([file, actions]) =>
  Object.entries(actions).map(([name, rule]) => ({ file, name, ...rule }))
);

describe("admin action permissions", () => {
  it("lists every action that isn't a plain read", () => {
    for (const file of files) {
      const changing = exportedActions(file)
        .filter(([name, source]) => !READ_ONLY.test(name) || WRITES.test(source))
        .map(([name]) => name);
      expect(changing.sort(), file).toEqual(Object.keys(ACTIONS[file] ?? {}).sort());
    }
  });

  it.each(table)("$file $name checks $permission first and writes its audit row", ({ file, name, permission, audit }) => {
    const source = exportedActions(file).find(([action]) => action === name)![1];
    // The first thing it waits for is the check, so nothing is read or written before it.
    expect(/\bawait\s+([^;]+);/.exec(source)?.[1]).toBe(`validateAdminAccess("${permission}")`);
    expect(source.includes("writeAdminAudit(tx")).toBe(audit.length > 0);
    for (const action of audit) {
      expect(source).toContain(`"${action}"`);
      expect(ADMIN_AUDIT_ACTIONS as readonly string[]).toContain(action);
      expect(AUDIT_ACTION_LABELS).toHaveProperty(action);
    }
  });

  it("keeps deleting orders, coupons and affiliates from a moderator, and nothing else here", () => {
    const refused = table.filter(({ permission }) => !hasPermission("moderator", permission)).map(({ name }) => name);
    expect(refused.sort()).toEqual(
      ["createCoupon", "deleteCoupon", "deleteOrders", "setAffiliateStatus", "setCouponActive", "updateCoupon"]
    );
  });
});

/**
 * Every "use server" file of the admin, not only actions/ (F-156). An action that isn't a
 * plain read must reach a permission check: in its own code, in a helper of its file, or in
 * an admin function it imports. Reads need an admin session only, so they are left out by name.
 */
const EXCEPTIONS: Record<string, string> = {
  "actions/auth.ts login": "There is no session yet",
  "actions/auth.ts resetPassword": "There is no session yet",
  "actions/auth.ts logout": "Ends the caller's own session",
  "actions/notifications.ts markAdminNotificationsReadAction": "Marks the shared bell as read; any admin may",
  "actions/push.ts saveAdminPushSubscriptionAction": "The caller's own browser alerts",
  "actions/push.ts removeAdminPushSubscriptionAction": "The caller's own browser alerts",
  "actions/push.ts sendAdminTestPushAction": "The caller's own browser alerts",
  "actions/push.ts setMutedTopicsAction": "The caller's own browser alerts",
  "app/(dashboard)/sellers/sellers.server.ts markSellerContacted": "Stamps when an admin opened WhatsApp; any admin may",
};

const adminRoot = path.resolve(__dirname, "../..");
const PLAIN_READ = /^(get|search|export|list)([A-Z]|$)/;
const PERMISSION_CHECK = /\b(?:validateAdminAccess|adminActorId)\(\s*"canManage\w+"/;

type Module = { functions: Map<string, string>; imports: Map<string, string> };
const modules = new Map<string, Module>();

function loadModule(file: string): Module {
  const known = modules.get(file);
  if (known) return known;
  const source = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const functions = new Map<string, string>();
  for (const part of source.split(/^(?=(?:export )?(?:async )?(?:function|const) \w)/m)) {
    const name = /^(?:export )?(?:async )?(?:function|const) (\w+)/.exec(part)?.[1];
    if (name) functions.set(name, part);
  }
  const imports = new Map<string, string>();
  for (const [, names, from] of source.matchAll(/^import \{([^}]*)\} from "((?:\.|@\/)[^"]+)"/gm)) {
    const base = from!.startsWith("@/") ? path.join(adminRoot, from!.slice(2)) : path.resolve(path.dirname(file), from!);
    if (!existsSync(`${base}.ts`)) continue;
    for (const name of names!.split(",")) imports.set(name.trim().split(" as ").at(-1)!, `${base}.ts`);
  }
  const loaded = { functions, imports };
  modules.set(file, loaded);
  return loaded;
}

/** Whether `name` of `file` checks a permission itself or calls something of the admin that does. */
function checksPermission(file: string, name: string, seen = new Set<string>()): boolean {
  const key = `${file} ${name}`;
  if (seen.has(key)) return false;
  seen.add(key);
  const { functions, imports } = loadModule(file);
  const source = functions.get(name);
  if (!source) return false;
  if (PERMISSION_CHECK.test(source)) return true;
  const calls = (other: string) => other !== name && new RegExp(`\\b${other}\\b`).test(source);
  return (
    [...functions.keys()].some((other) => calls(other) && checksPermission(file, other, seen)) ||
    [...imports].some(([other, from]) => calls(other) && checksPermission(from, other, seen))
  );
}

const serverActions = ["actions", "app", "components", "lib"]
  .flatMap((dir) => readdirSync(path.join(adminRoot, dir), { recursive: true, encoding: "utf8" }).map((file) => path.join(dir, file)))
  .filter((file) => /\.tsx?$/.test(file) && !file.includes(".test."))
  .filter((file) => /^\s*["']use server["']/.test(readFileSync(path.join(adminRoot, file), "utf8")))
  .flatMap((file) =>
    [...loadModule(path.join(adminRoot, file)).functions]
      .filter(([, source]) => source.startsWith("export "))
      .map(([name, source]) => ({ file, name, source, id: `${file.replaceAll("\\", "/")} ${name}` })),
  );

describe("every server action of the admin", () => {
  it("finds them, wherever they live", () => {
    expect(new Set(serverActions.map(({ file }) => file)).size).toBeGreaterThan(30);
    expect(serverActions.map(({ id }) => id)).toContain("app/(dashboard)/tallaby-pay/tallaby-pay.server.ts markTallabyPayPayoutPaidAction");
  });

  it("that can change something checks a permission, or is a listed exception", () => {
    const unchecked = serverActions
      .filter(({ name, source }) => !PLAIN_READ.test(name) || WRITES.test(source))
      .filter(({ file, name }) => !checksPermission(path.join(adminRoot, file), name))
      .map(({ id }) => id);
    expect(unchecked.sort()).toEqual(Object.keys(EXCEPTIONS).sort());
  });

  it("that decides about money needs canManageUsers, so a moderator can't", () => {
    const MONEY = {
      "wallets/wallets.server.ts": ["approvePayoutRequest", "markPayoutProcessing", "rejectPayoutRequest", "completePayoutRequest", "confirmTopUpRequest", "rejectTopUpRequest"],
      "ad-requests/ad-requests.server.ts": ["adStatusAction", "retryAdRefundAction"],
    };
    for (const [file, names] of Object.entries(MONEY)) {
      const { functions } = loadModule(path.join(adminRoot, "app/(dashboard)", file));
      for (const name of names) expect(/\bawait\s+([^;]+);/.exec(functions.get(name)!)?.[1], name).toMatch(/^(validateAdminAccess|adminActorId)\("canManageUsers"\)$/);
    }
    for (const file of ["store-top-ups/store-top-ups.server.ts", "tallaby-pay/tallaby-pay.server.ts", "referrals/referrals.server.ts", "sellers/[id]/seller-admin.server.ts"]) {
      const source = readFileSync(path.join(adminRoot, "app/(dashboard)", file), "utf8");
      const asked = [...source.matchAll(/(?:validateAdminAccess|adminActorId)\(([^)]*)\)/g)].map((match) => match[1]);
      expect(asked.length, file).toBeGreaterThan(0);
      // Tallaby Pay's settings ask for the settings permission, which a moderator lacks too.
      expect(asked.filter((permission) => !['"canManageUsers"', '"canManageSettings"'].includes(permission!)), file).toEqual([]);
    }
    expect(hasPermission("moderator", "canManageUsers")).toBe(false);
    expect(hasPermission("moderator", "canManageSettings")).toBe(false);
  });
});
