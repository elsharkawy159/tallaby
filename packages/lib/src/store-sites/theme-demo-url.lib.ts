/**
 * The address a page of ours puts in the frame of a theme's live demo
 * (ROADMAP.md F-122j). It is on the page's own host: `/api/template-frame/<key>`
 * (`themeDemoFrame`, theme-demo.server.ts) checks that one of our pages frames
 * it, and sends the frame on to preview.tallaby.com with a pass that dies in
 * minutes. There is no address to link to: the demo opens in a frame only.
 */
export type ThemeDemoView = {
  locale: string;
  key: string;
  /** A page of the theme; none is the home page. */
  page?: string | null;
  /** A niche id: the theme drawn with that niche's edition. The demo checks it itself. */
  edition?: string | null;
  /** Only the top of the page, for a card. */
  thumb?: boolean;
  /** The one-product home of the AI Store Builder. */
  landing?: boolean;
};

export const THEME_FRAME_PATH = "/api/template-frame";

export function themeDemoSrc({ locale, key, page, edition, thumb, landing }: ThemeDemoView): string {
  const query = new URLSearchParams({
    ...(locale === "en" && { locale }),
    ...(page && { page }),
    ...(edition && { edition }),
    ...(landing && { home: "landing" }),
    ...(thumb && { thumb: "1" }),
  }).toString();
  return `${THEME_FRAME_PATH}/${encodeURIComponent(key)}${query ? `?${query}` : ""}`;
}
