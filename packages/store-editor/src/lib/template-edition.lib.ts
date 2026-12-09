/**
 * Niche editions in a template gallery (ROADMAP F-90), the client-safe part:
 * no template data imported, so a client card can use it. Shared by the
 * dashboard's Website › Templates and Admin's change-theme dialog; the
 * template data side is `template-niches.lib.ts`.
 */
import type { NicheCardView } from "../templates.dto";

/**
 * The edition a card shows and installs, the first that applies:
 * 1. the niche tab the seller picked (`niche`), when the template has that edition;
 * 2. the store's own niche (`storeNiche`, worked out on the server), when the
 *    template has that edition (owner, 2026-12-08; ROADMAP F-139: it replaced
 *    "the store's niche is never preselected" of 2026-11-15);
 * 3. a switched industry's niche card's own edition (none when the template is
 *    already that niche);
 * 4. none: the template's own content.
 * A niche tab lists only templates with its edition, so every card there shows
 * it. Admin's change-theme dialog passes no store niche.
 */
export function cardEdition(
  template: { editions?: readonly { id: string }[] },
  niche: string | null,
  card?: NicheCardView | null,
  storeNiche?: string | null,
): string | null {
  const offers = (id: string | null | undefined): id is string => Boolean(id) && (template.editions ?? []).some((edition) => edition.id === id);
  if (offers(niche)) return niche;
  if (offers(storeNiche)) return storeNiche;
  return card ? card.edition : null;
}

/**
 * The full-page storefront preview on tallaby.com (`/template-preview/<key>`),
 * in `locale` (Arabic has no prefix), with the niche edition shown. The route
 * checks the edition itself and falls back to the template's own content.
 */
export function templatePreviewPageUrl(origin: string, locale: string, key: string, edition: string | null): string {
  const prefix = locale === "en" ? "/en" : "";
  const query = edition ? `?edition=${encodeURIComponent(edition)}` : "";
  return `${origin}${prefix}/template-preview/${encodeURIComponent(key)}${query}`;
}
