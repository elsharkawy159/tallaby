import { appPaths, getApp, type AppId } from "@workspace/apps";
import { featurePageHref } from "../apps/_settings/feature-page/feature-page.lib";

/**
 * Marketing › Offers (ROADMAP.md F-145f, docs/dashboard-ux-map.md §9.1¹): the
 * store's offer tools on one page. Each one keeps its own settings screen;
 * this page only says what it does, whether it is on (where that is one cheap
 * read) and opens it.
 */
export type OfferToolKey = "crossSell" | "downsell" | "quantityOffers" | "bundles" | "salesPopup" | "freeShipping";

export type OfferTool = {
  key: OfferToolKey;
  /** The App Center app behind it (name and logo), when there is one. */
  appId: AppId | null;
  href: string;
  /** On or off, or null when it is set per product (no store-wide switch). */
  on: boolean | null;
};

export type OfferSwitches = { crossSell: boolean; downsell: boolean; salesPopup: boolean };

const appSettings = (storeId: string, id: AppId) => appPaths.settings(storeId, getApp(id)!);

/** The offer tools of `storeId`, in the menu's order. */
export function offerTools(storeId: string, on: OfferSwitches): OfferTool[] {
  return [
    { key: "crossSell", appId: "cross_sell", href: appSettings(storeId, "cross_sell"), on: on.crossSell },
    { key: "downsell", appId: "downsell", href: appSettings(storeId, "downsell"), on: on.downsell },
    // Set on each product's edit page; the products list is where those are.
    { key: "quantityOffers", appId: "quantity_offers", href: featurePageHref("quantity_offers", storeId), on: null },
    { key: "bundles", appId: "bundles", href: featurePageHref("bundles", storeId), on: null },
    { key: "salesPopup", appId: "sales_popup", href: appSettings(storeId, "sales_popup"), on: on.salesPopup },
    // Store settings › Delivery prices, the free delivery and minimum order card.
    { key: "freeShipping", appId: null, href: `/stores/${encodeURIComponent(storeId)}/settings/delivery#free-shipping`, on: null },
  ];
}
