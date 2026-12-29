import { builtInArea, type AppId, type AppManifest } from "@workspace/apps";
import { featurePageHref } from "./_settings/feature-page/feature-page.lib";

/** The settings page of each app that lives in Store settings (`BUILT_IN_APPS.settings`). */
const SETTINGS_PAGES: Partial<Record<AppId, string>> = {
  ai_assistants: "connect-ai",
  developer_api: "api-keys",
  price_rounding: "price-rounding",
  top_loader: "top-loader",
};

export const marketingToolsHref = (storeId: string) => `/stores/${storeId}/marketing/tools`;
export const trackingHref = (storeId: string) => `/stores/${storeId}/marketing/tracking`;

/**
 * Where a built-in feature lives in the dashboard (F-192, F-193), or null for a
 * real add-on, which keeps its App Center page. The App Center leaves out
 * whatever has a home here, and its old app addresses redirect to it.
 */
export function appHomeHref(storeId: string, app: Pick<AppManifest, "id" | "slug" | "opens">): string | null {
  if (app.opens) return featurePageHref(app.opens, storeId);
  switch (builtInArea(app.id)) {
    case "settings":
      return `/stores/${storeId}/settings/${SETTINGS_PAGES[app.id]}`;
    case "tools":
      return `${marketingToolsHref(storeId)}/${app.slug}`;
    case "tracking":
      return `${trackingHref(storeId)}/${app.slug}`;
    case null:
      return null;
  }
}
