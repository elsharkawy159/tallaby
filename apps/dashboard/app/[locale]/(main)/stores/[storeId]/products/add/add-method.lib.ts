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
