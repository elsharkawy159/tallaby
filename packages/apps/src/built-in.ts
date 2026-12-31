import type { AppId, AppManifest } from "./manifest";

/**
 * Registry entries that are features of the dashboard now, not add-ons (F-192,
 * F-193): the App Center leaves them out and apps.tallaby.com says they come
 * with every store. A `feature_page` app (`opens`) is one by definition; these
 * are the others, by the part of the dashboard they live in.
 */
export const BUILT_IN_APPS = {
  /** Store settings (Tallaby Pay: Payment methods, F-207), and Brand & style (top_loader). */
  settings: ["ai_assistants", "developer_api", "top_loader", "tallaby_pay"],
  /** Marketing › Marketing tools. */
  tools: ["cross_sell", "downsell", "sales_popup", "countdown_bar", "trust_badges", "size_chart", "qr_codes"],
  /** Marketing › Tracking & pixels. */
  tracking: [
    "meta_pixel",
    "tiktok_pixel",
    "snapchat_pixel",
    "meta_capi",
    "google_analytics",
    "google_tag_manager",
    "google_search_console",
    "product_feeds",
  ],
} as const satisfies Record<string, readonly AppId[]>;

export type BuiltInArea = keyof typeof BUILT_IN_APPS;

/** The dashboard part a built-in app with its own screen lives in; null for add-ons and `feature_page` apps. */
export function builtInArea(id: string): BuiltInArea | null {
  return (Object.keys(BUILT_IN_APPS) as BuiltInArea[]).find((area) => (BUILT_IN_APPS[area] as readonly string[]).includes(id)) ?? null;
}

export function isBuiltInApp(app: Pick<AppManifest, "id" | "opens">): boolean {
  return app.opens !== undefined || builtInArea(app.id) !== null;
}
