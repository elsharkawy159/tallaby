import type { AgentActivityRow } from "@workspace/lib/agents/server";
import type { BadgeTone } from "@/components/seller-ui";

/** Pure helpers for the connected assistants on Store settings › Connect AI (ROADMAP.md F-29d). */

/** Tools with their own words under `agentConnections.tools`. A new one works without a line here (see `toolLabelKey`). */
export const NAMED_TOOLS = [
  "whoami",
  "list_stores",
  "search_products",
  "get_product",
  "list_store_categories",
  "search_categories",
  "create_product",
  "update_product",
  "set_product_status",
  "trash_products",
  "restore_products",
  "get_overview",
  "list_orders",
  "get_order",
  "update_order",
  "update_orders",
  "list_customers",
  "list_coupons",
  "create_coupon",
  "update_coupon",
  "delete_coupon",
  "list_inventory",
  "update_inventory",
  "change_prices",
  "confirm_action",
  "list_shipping_zones",
  "save_shipping_zone",
  "apply_shipping_template",
  "get_store_settings",
  "update_store_contact",
  "update_store_seo",
  "set_social_link",
  "set_return_policy",
  "get_design_system",
  "set_brand_colors",
  "set_store_fonts",
] as const;

const READ_VERBS = new Set(["get", "list", "search", "find", "read", "show", "check", "preview"]);

/**
 * The `agentConnections.tools` key for a tool. One with no words of its own is
 * "looked at your store" or "made a change"; the screen adds its name then.
 */
export function toolLabelKey(tool: string): { key: string; named: boolean } {
  if ((NAMED_TOOLS as readonly string[]).includes(tool)) return { key: tool, named: true };
  return { key: READ_VERBS.has(tool.split("_")[0]!) ? "otherRead" : "otherChange", named: false };
}

export const ACTIVITY_TONES: Record<AgentActivityRow["status"], BadgeTone> = {
  ok: "success",
  error: "danger",
  denied: "warning",
  rate_limited: "warning",
};

/** Refusals the seller can do something about, under `agentConnections.reasons`. */
export function activityReasonKey(errorCode: string | null): "scope_missing" | "store_not_allowed" | null {
  return errorCode === "scope_missing" || errorCode === "store_not_allowed" ? errorCode : null;
}
