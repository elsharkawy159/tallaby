import { pageKindOf, templatePageSlug } from "@workspace/store-sections";

/**
 * A template page (product, cart, blog…) keeps its slug and stays out of the
 * menu. A page update may rename it and change its SEO, nothing else.
 */
export function updateTouchesLockedFields(storedKind: unknown, input: { slug?: unknown; showInNav?: unknown }): boolean {
  const kind = pageKindOf(storedKind);
  if (kind === "page") return false;
  const slugChanged = input.slug !== undefined && input.slug !== templatePageSlug(kind);
  const navChanged = input.showInNav !== undefined && input.showInNav !== false;
  return slugChanged || navChanged;
}
