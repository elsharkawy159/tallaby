/** The Code Editor's tabs (ROADMAP F-119f). Pure. A tab is a file id, so it survives a rename or a move. */

export type Tabs = { open: string[]; active: string | null };
export const NO_TABS: Tabs = { open: [], active: null };

/** Most tabs kept for the next visit. */
const MAX_STORED_TABS = 20;

/** Opens the file beside the active tab, or goes to its tab. */
export function openTab(tabs: Tabs, id: string): Tabs {
  if (tabs.open.includes(id)) return tabs.active === id ? tabs : { ...tabs, active: id };
  const at = tabs.active === null ? tabs.open.length : tabs.open.indexOf(tabs.active) + 1;
  return { open: [...tabs.open.slice(0, at), id, ...tabs.open.slice(at)], active: id };
}

/** Closes a tab; closing the active one goes to the next, else the one before. */
export function closeTab(tabs: Tabs, id: string): Tabs {
  const at = tabs.open.indexOf(id);
  if (at < 0) return tabs;
  const open = tabs.open.filter((other) => other !== id);
  return { open, active: tabs.active === id ? (open[at] ?? open[at - 1] ?? null) : tabs.active };
}

export const tabsStorageKey = (storeId: string) => `tallaby:code-editor:${storeId}:tabs`;
export const serializeTabs = (tabs: Tabs): string => JSON.stringify({ open: tabs.open.slice(0, MAX_STORED_TABS), active: tabs.active });

/** The tabs of the last visit that still have a file. Anything unreadable is no tabs. */
export function restoreTabs(stored: string | null, fileIds: ReadonlySet<string>): Tabs {
  if (!stored) return NO_TABS;
  try {
    const value = JSON.parse(stored) as { open?: unknown; active?: unknown } | null;
    if (!Array.isArray(value?.open)) return NO_TABS;
    const open = [...new Set<unknown>(value.open)].filter((id): id is string => typeof id === "string" && fileIds.has(id)).slice(0, MAX_STORED_TABS);
    return { open, active: typeof value.active === "string" && open.includes(value.active) ? value.active : (open[0] ?? null) };
  } catch {
    return NO_TABS;
  }
}
