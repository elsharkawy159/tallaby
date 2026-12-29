import type { AppManifest } from "@workspace/apps";

/**
 * The Store settings page an app is also set up from (ROADMAP.md F-145f): its
 * header says "Part of: Store settings › Payment methods" and links there.
 * `page` is a key of `storeSettingsMenu`.
 */
export type AppSection = { page: "delivery" | "payments"; href: string };

/** Shipping carriers and card gateways are set up from Delivery prices and Payments. */
export function appSection(app: Pick<AppManifest, "category">, storeId: string): AppSection | null {
  const settings = `/stores/${encodeURIComponent(storeId)}/settings`;
  if (app.category === "shipping") return { page: "delivery", href: `${settings}/delivery` };
  if (app.category === "payments") return { page: "payments", href: `${settings}/payments` };
  return null;
}
