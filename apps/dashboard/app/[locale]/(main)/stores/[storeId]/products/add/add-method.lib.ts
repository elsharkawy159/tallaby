/** How the seller adds a product. File is its own page (/products/add/from-file), so it isn't a view here. */
export type AddView = "choose" | "ai" | "url" | "manual";

/**
 * Which view `?method=` asks for. The param only picks a view: "ai" without AI
 * falls back to the choice, and no param or an unknown one is the choice. A
 * stored draft never opens the form by itself (owner, 2026-11-22): the choice
 * shows it with Continue and Delete.
 */
export function resolveAddView(param: string | null, aiEnabled: boolean): AddView {
  if (param === "manual") return "manual";
  // Add by link is off (owner, 2026-11-30): ?method=url shows the choice. Restore: return "url".
  if (param === "url") return "choose";
  if (param === "ai") return aiEnabled ? "ai" : "choose";
  return "choose";
}
