import { readdirSync, readFileSync } from "node:fs";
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
