/** Website › Templates (PLAN.md §8.1, P4-05): shapes shared by the page, the gallery and the actions. */

export type { NicheCardView, TemplateCardView, TemplatePreviewView, TemplateErrorKey, TemplateActionResult } from "@workspace/store-editor/templates.dto";
import type { NicheCardView, TemplateCardView, TemplateErrorKey } from "@workspace/store-editor/templates.dto";

type Localized = { ar?: string; en?: string };

export type TemplateInstallView = { templateKey: string; installedAt: string; canUndo: boolean };

/** Gallery filters, mirrored in the URL (`?page=`, `?category=`). */
/** `category` left out: the store's industry tab when it has templates, else `all`. */
export type TemplatesPageQuery = {
  page: number;
  category: string;
  /** Search over every template's name and description; it looks in all categories. */
  q: string;
  /** A niche id, or `all`. Left out: no niche filter (the store's own niche only picks the cards' edition). */
  niche: string;
};

/** A niche as a filter tab or a card tag. */
export type NicheOptionView = { id: string; name: { ar: string; en: string } };

/** One page of the gallery (`listTemplatesPage`). */
export type TemplatesPageView = {
  items: TemplateCardView[];
  /** The page served (1-based, clamped to `pageCount`). */
  page: number;
  pageCount: number;
  pageSize: number;
  /** Templates matching the filter, across all pages. */
  total: number;
  /** Every category of the gallery, for the filter tabs. */
  categories: string[];
  /** The category tab served (the store's industry by default). */
  category: string;
  /** The served tab's niches that have an edition, for the niche filter (empty: no filter shown). */
  niches: NicheOptionView[];
  /** The niche tab served (only its looks are listed, each with its edition), or null for all. */
  niche: string | null;
  /**
   * The store's own niche (`effectiveStoreNiche`, from the database), or null.
   * Every card that offers its edition shows and installs it unless a niche tab is picked
   * (`cardEdition`; owner, 2026-12-08, ROADMAP F-139). It never filters the list.
   */
  storeNiche: string | null;
  /** The page's niche cards by template key (switched industries only; empty otherwise). */
  nicheCards: Record<string, NicheCardView>;
  currentKey: string;
  /** The current template's name (it may be on another page). */
  currentName: Localized | null;
  /** The last install, with its template's name (it may be on another page). */
  lastInstall: (TemplateInstallView & { name: Localized | null }) | null;
};

/** lib error codes → message keys. */
export const TEMPLATE_ERRORS: Record<string, TemplateErrorKey> = {
  not_found: "notFound",
  store_read_only: "readOnly",
  template_not_found: "templateNotFound",
  // A niche edition the template does not offer (a stale page): the same message as a template that is gone.
  edition_not_found: "templateNotFound",
  premium_template: "premiumTemplate",
  invalid_template: "invalidTemplate",
  too_many_pages: "tooManyPages",
  nothing_to_undo: "nothingToUndo",
};
