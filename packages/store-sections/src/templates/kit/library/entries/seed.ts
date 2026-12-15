/**
 * The first library entries: the kit's existing body sections, one entry per
 * build-time variant (ROADMAP F-146a). Each variant is its own `kit` id until
 * its category's task (F-146f) turns the option into a runtime `select`
 * setting and moves the entries to `entries/<category>.ts`. Header, footer and
 * the about, contact and FAQ pages are not entries. The hero, products, features, categories, newsletter
 * and image-text entries moved to `hero.ts`, `products.ts`, `features.ts`, `categories.ts`, `newsletter.ts`
 * and `image-text.ts` (F-146f), so none is left here.
 */
import type { LibraryEntry } from "../types";

export const SEED_ENTRIES: readonly LibraryEntry[] = [];
