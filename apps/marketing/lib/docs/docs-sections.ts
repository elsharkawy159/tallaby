/**
 * The docs sections, in order: they follow the dashboard's menu
 * (docs/superpowers/specs/2026-12-03-docs-site-design.md). `area` is the heading
 * they share on the docs home and in the menu (`docs.areas.<area>`).
 * Titles and descriptions are in `docs.sections.<id>` of messages/marketing/docs.*.json,
 * pages in content/docs/<locale>/<id>/. Edge-safe: proxy.ts imports it.
 *
 * `live: false` hides a whole section outside `next dev`: no pages, navigation,
 * search, sitemap or llms files. Turn it on in the same deploy as the feature
 * it describes (`code`: UI Blocks and the Code Editor, ROADMAP.md F-119).
 */
export const DOCS_SECTIONS = [
  { id: "start", area: "new", live: true },
  { id: "products", area: "run", live: true },
  { id: "orders", area: "run", live: true },
  { id: "payments", area: "run", live: true },
  { id: "design", area: "website", live: true },
  { id: "content", area: "website", live: true },
  { id: "marketing", area: "grow", live: true },
  { id: "apps", area: "grow", live: true },
  { id: "settings", area: "tools", live: true },
  { id: "connect", area: "tools", live: true },
  // Never "api": the app keeps /api/ for itself, so those pages would be 404s.
  { id: "developers", area: "tools", live: true },
  { id: "code", area: "tools", live: false },
] as const;

export type DocsSectionId = (typeof DOCS_SECTIONS)[number]["id"];
export type DocsAreaId = (typeof DOCS_SECTIONS)[number]["area"];

export function isDocsSectionId(value: string): value is DocsSectionId {
  return DOCS_SECTIONS.some((section) => section.id === value);
}

/** Sections that aren't live are built in `next dev` only. */
export function docsDraftsVisible(): boolean {
  return process.env.NODE_ENV === "development";
}

/** The section ids a build shows. */
export function visibleDocsSections(includeDrafts: boolean = docsDraftsVisible()): DocsSectionId[] {
  return DOCS_SECTIONS.filter((section) => section.live || includeDrafts).map((section) => section.id);
}
