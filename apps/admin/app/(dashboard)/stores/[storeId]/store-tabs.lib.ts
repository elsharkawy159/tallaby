/** The store page's `?tab=` values. Never renamed: links and bookmarks use them. */
export const STORE_TABS = ["overview", "website", "settings", "catalog", "commerce", "integrations", "content", "audit"] as const;
export type StorePageTab = (typeof STORE_TABS)[number];

export const STORE_TAB_LABELS: Record<StorePageTab, string> = {
  overview: "Overview",
  website: "Website",
  settings: "Website settings",
  catalog: "Products",
  commerce: "Payments & shipping",
  integrations: "Integrations",
  content: "Forms & content",
  audit: "Activity",
};

export interface StoreTabTarget {
  tab: StorePageTab;
  /** The part to scroll to once the tab has loaded. */
  anchor: string | null;
}

/**
 * Parts of a tab with their own old address: `?tab=forms` and `#media` came
 * from when the page was one long list of sections, and `#website-settings`
 * was a part of Website.
 */
const PARTS: Record<string, StoreTabTarget> = {
  forms: { tab: "content", anchor: "forms" },
  blog: { tab: "content", anchor: "blog" },
  media: { tab: "content", anchor: "media" },
  "website-settings": { tab: "settings", anchor: null },
};

function target(name: string): StoreTabTarget | null {
  if ((STORE_TABS as readonly string[]).includes(name)) return { tab: name as StorePageTab, anchor: null };
  return Object.hasOwn(PARTS, name) ? PARTS[name]! : null;
}

/** The tab a raw `?tab=` opens; an unknown one opens the overview. */
export function storeTab(value: string | string[] | undefined): StoreTabTarget {
  return target((Array.isArray(value) ? value[0] : value) ?? "") ?? { tab: "overview", anchor: null };
}

/**
 * Where an old `#section` link should go: the `?tab=` value to open, or null
 * when the hash isn't one of ours or its tab is already open.
 */
export function tabForHash(hash: string, open: StorePageTab): string | null {
  const name = hash.replace(/^#/, "");
  const found = target(name);
  return found && found.tab !== open ? name : null;
}
