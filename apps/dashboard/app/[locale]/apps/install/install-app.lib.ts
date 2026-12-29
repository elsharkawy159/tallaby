/**
 * "Install" on apps.tallaby.com (ROADMAP.md F-124): the link it opens,
 * `/apps/install?app=<slug>`, what the pop-up offers for one store, and which
 * store is chosen when it opens. Pure, and free of the app registry: the proxy
 * imports it.
 */
export const INSTALL_APP_PATH = "/apps/install";

/** The slug's shape in @workspace/apps. */
const APP_SLUG = /^(?=.{1,60}$)[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type InstallLinkPath = `${typeof INSTALL_APP_PATH}?app=${string}`;

/** The canonical link, or null without a well-formed slug. Only the shape is checked here: the page checks the slug against the registry. */
export function installLinkPath({ app }: { app?: unknown }): InstallLinkPath | null {
  return typeof app === "string" && APP_SLUG.test(app) ? `${INSTALL_APP_PATH}?app=${app}` : null;
}

/**
 * What the pop-up offers for the chosen store.
 * - `install`: one press adds it. `top_up`: the wallet holds less than its price.
 * - `connect`: its settings page connects the seller's account.
 * - `open`: comes with every store. `added`: already on this one.
 * - `request` / `requested`: not open yet (F-62). `unavailable`: not open, nothing to do.
 */
export type InstallOffer = "install" | "top_up" | "connect" | "open" | "added" | "request" | "requested" | "unavailable";

/** From the App Center's own main button (`appPrimaryAction`), so the pop-up and the app's page never disagree. */
export function installOffer(
  action: "settings" | "install" | "top_up" | "remove" | "request" | "requested" | "none",
  app: { installMode: "toggle" | "connect" | "request" | "builtin"; builtIn?: boolean; connected: boolean },
): InstallOffer {
  if (action === "none") return "unavailable";
  // Part of the dashboard, not an add-on (F-193): nothing to install.
  if (app.builtIn) return "open";
  if (action === "remove") return "added";
  if (action !== "settings") return action;
  if (app.installMode === "builtin") return "open";
  return app.installMode === "connect" && !app.connected ? "connect" : "added";
}

/** The store chosen when the pop-up opens: the only one that can be changed, else the only one without the app. Never a guess between two. */
export function preselectedInstallStore(stores: readonly { id: string; writable: boolean; offer: InstallOffer }[]): string | null {
  const writable = stores.filter((store) => store.writable);
  if (writable.length === 1) return writable[0]!.id;
  const without = writable.filter((store) => store.offer !== "added");
  return without.length === 1 ? without[0]!.id : null;
}
