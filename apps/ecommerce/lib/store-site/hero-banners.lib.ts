import type { SiteConfig } from "@workspace/store-sections";
import { withStoreHeroBanners } from "@workspace/store-sections/render";

/**
 * Website › Design › Store banner, "Design always wins" (owner, 2026-12-02):
 * the HOME page's hero shows the banners saved on the Design page
 * (`stores.settings.heroBanners`), live as soon as they are saved, over the
 * hero photos of the published site or of the previewed draft. Other pages
 * are untouched. Returns `site` itself when nothing changes (no banners
 * saved, no hero with photos, or the hero already shows them), so a store
 * that never saved banners renders exactly as before. Never mutates `site`
 * (it comes from a cache).
 */
export function applyStoreHeroBanners<T extends SiteConfig | null>(site: T, banners: readonly string[] | null | undefined): T {
  if (!site || !banners?.length) return site;
  let changed = false;
  const pages = site.pages.map((page) => {
    if (!page.isHome) return page;
    const sections = withStoreHeroBanners(page.content.sections, banners);
    if (sections === page.content.sections) return page;
    changed = true;
    return { ...page, content: { ...page.content, sections: [...sections] } };
  });
  return changed ? ({ ...site, pages } as T) : site;
}
