import type { AppManifest } from "@workspace/apps";

/**
 * Which "How to start" steps an app page shows (owner, 2026-11-27: every app
 * page should tell the seller everything in a glance). Pure: the keys map to
 * `appDetail.start.<kind>.<step>` strings in both locales.
 */
export type AppStartKind = "builtin" | "feature" | "install" | "installPaid" | "installUsage" | "connect" | "request" | "soon";

export const APP_START_STEPS: Record<AppStartKind, readonly string[]> = {
  builtin: ["included", "settings", "thisStore"],
  feature: ["included", "where", "open"],
  install: ["press", "settings", "remove"],
  installPaid: ["pressPaid", "settings", "remove"],
  // Charged as it is used (F-158): installing costs nothing.
  installUsage: ["pressUsage", "settings", "remove"],
  connect: ["press", "settings", "disconnect"],
  request: ["soon", "press", "notify"],
  soon: ["soon", "notify"],
};

export function appStartKind(
  manifest: Pick<AppManifest, "installMode" | "settingsRoute" | "pricing" | "orderStatusPiastres">,
  state: { available: boolean; requestable: boolean; installed?: boolean },
): AppStartKind {
  if (state.requestable || manifest.installMode === "request") return "request";
  if (!state.available) return "soon";
  if (manifest.settingsRoute === "feature_page") return "feature";
  // The order message apps are installed on every store (F-127).
  if (manifest.installMode === "builtin" || (manifest.orderStatusPiastres && state.installed)) return "builtin";
  if (manifest.installMode === "connect") return "connect";
  if (manifest.pricing.model === "usage") return "installUsage";
  return manifest.pricing.model === "free" ? "install" : "installPaid";
}

/** The steps to show: a built-in app with nothing to set skips the Settings step. */
export function appStartSteps(kind: AppStartKind, hasSettings: boolean): readonly string[] {
  const steps = APP_START_STEPS[kind];
  return kind === "builtin" && !hasSettings ? steps.filter((step) => step !== "settings") : steps;
}
