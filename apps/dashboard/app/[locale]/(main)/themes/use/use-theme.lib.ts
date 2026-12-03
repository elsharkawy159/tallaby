/**
 * "Use this theme" (ROADMAP.md F-122c): the link themes.tallaby.com opens,
 * `/themes/use?theme=<key>[&edition=<nicheId>]`, and which store is chosen on
 * the page. Pure, and free of the theme catalog: the proxy imports it.
 */
export const USE_THEME_PATH = "/themes/use";

/** The same pattern as TEMPLATE_KEY_RE in @workspace/lib/store-sites. */
const THEME_KEY = /^[a-z0-9][a-z0-9-]{0,62}$/;
const EDITION_ID = /^[a-z0-9-]{1,60}$/;

export type ThemeLinkPath = `${typeof USE_THEME_PATH}?theme=${string}`;

/**
 * The canonical link for these parameters, or null without a well-formed theme
 * key. Only the shape is checked here: the page checks the key and the edition
 * against the catalog.
 */
export function themeLinkPath(params: { theme?: unknown; edition?: unknown }): ThemeLinkPath | null {
  const { theme, edition } = params;
  if (typeof theme !== "string" || !THEME_KEY.test(theme)) return null;
  const path: ThemeLinkPath = `${USE_THEME_PATH}?theme=${theme}`;
  return typeof edition === "string" && EDITION_ID.test(edition) ? `${path}&edition=${edition}` : path;
}

/** An archived or suspended store is read-only (`checkStoreAccess` refuses the write too). */
export function isWritableStore(store: { status: string }): boolean {
  return store.status === "active";
}

/** The store chosen when the page opens: the only one that can be changed, else the only one with no theme yet. */
export function preselectedStoreId(stores: readonly { id: string; status: string; templateChosen: boolean }[]): string | null {
  const writable = stores.filter(isWritableStore);
  if (writable.length === 1) return writable[0]!.id;
  const withoutTheme = writable.filter((store) => !store.templateChosen);
  return withoutTheme.length === 1 ? withoutTheme[0]!.id : null;
}
