import { appPaths, builtInArea, type AppCategory, type AppId, type AppManifest } from "@workspace/apps";
import { featurePageHref } from "./_settings/feature-page/feature-page.lib";

/** Under the store: the page of each app in `BUILT_IN_APPS.settings`. */
const SETTINGS_PAGES: Partial<Record<AppId, string>> = {
  ai_assistants: "settings/connect-ai",
  developer_api: "settings/api-keys",
  top_loader: "website/design#loading",
  tallaby_pay: "settings/payments#payments-card-gateway",
};

export const marketingToolsHref = (storeId: string) => `/stores/${storeId}/marketing/tools`;
/** The App Center opened on one category: where Payment methods and Delivery send a seller to add an app (F-207). */
export const appCategoryHref = (storeId: string, category: AppCategory) => `${appPaths.center(storeId)}?category=${category}`;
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
      return `/stores/${storeId}/${SETTINGS_PAGES[app.id]}`;
    case "tools":
      return `${marketingToolsHref(storeId)}/${app.slug}`;
    case "tracking":
      return `${trackingHref(storeId)}/${app.slug}`;
    case null:
      return null;
  }
}
