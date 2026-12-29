import { getApp, type AppId } from "@workspace/apps";
import { appHomeHref } from "../../apps/app-home.lib";

/**
 * Marketing › Marketing tools (F-193, the Offers page of F-145f until then):
 * every tool that helps a store sell more, in the approved order. `switch`: it
 * has one store-wide on/off. The others are set per product, or have nothing to
 * turn off.
 */
export const MARKETING_TOOLS = [
  { key: "crossSell", appId: "cross_sell", switch: true },
  { key: "downsell", appId: "downsell", switch: true },
  { key: "bundles", appId: "bundles", switch: false },
  { key: "quantityOffers", appId: "quantity_offers", switch: true },
  { key: "automaticDiscounts", appId: "automatic_discounts", switch: true },
  // Turned on by its amount, on Store settings › Delivery prices.
  { key: "freeDelivery", appId: "free_shipping", switch: false },
  { key: "salesPopup", appId: "sales_popup", switch: true },
  { key: "countdownBar", appId: "countdown_bar", switch: true },
  { key: "trustBadges", appId: "trust_badges", switch: true },
  { key: "sizeChart", appId: "size_chart", switch: true },
  { key: "qrCodes", appId: "qr_codes", switch: false },
] as const satisfies readonly { key: string; appId: AppId; switch: boolean }[];

type Tool = (typeof MARKETING_TOOLS)[number];
export type MarketingToolKey = Tool["key"];
export type SwitchableTool = Extract<Tool, { switch: true }>["key"];
/** What is on in this store. Bundles and QR codes have no store-wide state. */
export type MarketingToolStates = Record<Exclude<MarketingToolKey, "bundles" | "qrCodes">, boolean>;

export type MarketingToolCard = { key: MarketingToolKey; href: string; on: boolean | null; switchable: boolean };

export function isSwitchableTool(key: unknown): key is SwitchableTool {
  return MARKETING_TOOLS.some((tool) => tool.key === key && tool.switch);
}

export function marketingToolCards(storeId: string, states: MarketingToolStates): MarketingToolCard[] {
  const on: Partial<Record<MarketingToolKey, boolean>> = states;
  return MARKETING_TOOLS.map((tool) => ({
    key: tool.key,
    href: appHomeHref(storeId, getApp(tool.appId)!)!,
    on: on[tool.key] ?? null,
    switchable: tool.switch,
  }));
}
