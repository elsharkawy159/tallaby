/** How the seller adds a product. File is its own page (/products/add/from-file), so it isn't a view here. */
export type AddView = "ai" | "url" | "manual";

/**
 * Which view `?method=` asks for. The page opens on the form (owner,
 * 2026-12-04: no choice of method first): no param, an unknown one, the old
 * `choose`, and "ai" without AI are all the form.
 */
export function resolveAddView(param: string | null, aiEnabled: boolean): AddView {
  if (param === "url") return "url";
  if (param === "ai" && aiEnabled) return "ai";
  return "manual";
}

/** One choice of the add-product chooser: the three views, plus the file page. */
export type AddChoice = AddView | "file";

/**
 * The chooser at the top of a new product (ROADMAP.md F-145f,
 * docs/dashboard-ux-map.md §6 #23): With AI, From a link, From a file, Manual.
 * AI only while AI is on.
 */
export function addChoices(aiEnabled: boolean): AddChoice[] {
  return aiEnabled ? ["ai", "url", "file", "manual"] : ["url", "file", "manual"];
}
