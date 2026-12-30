import type { TemplatePageKind } from "@workspace/store-sections";

export type WebsiteSiteStatus = "draft" | "published" | "unpublished";

export type WebsiteRevision = {
  id: string;
  revisionNumber: number;
  createdAt: string;
  isLive: boolean;
};

export type WebsiteOverviewData = {
  storeId: string;
  readOnly: boolean;
  liveUrl: string;
  hostname: string;
  /** The store's tallaby.com address (the same as `hostname` without a custom domain). */
  defaultHostname: string;
  siteStatus: WebsiteSiteStatus;
  /** A builder revision is what the store host shows (otherwise Tallaby Classic). */
  isLive: boolean;
  hasUnpublishedChanges: boolean;
  /** The seller chose a template (or the site was ever live); going live needs it. */
  templateChosen: boolean;
  lastPublishedAt: string | null;
  previewEnabled: boolean;
  /** The published site's address for the preview frame: never a draft, whatever previews this browser opened. */
  liveViewUrl: string;
  /** The Edit button's other ways to edit; null: not offered to this store. */
  editWithAiHref: string | null;
  editCodeHref: string | null;
  pageCount: number;
  revisions: WebsiteRevision[];
};

export type WebsitePageSeo = {
  title?: string;
  description?: string;
  ogImage?: string;
  noindex?: boolean;
  /** `<meta name="keywords">` of the page (Website › SEO); none = the store's. */
  keywords?: string[];
};

export type WebsitePageRow = {
  id: string;
  slug: string;
  isHome: boolean;
  /** The store's product page (fixed slug, never in the menu). */
  kind?: TemplatePageKind;
  name: { ar?: string; en?: string };
  seo: WebsitePageSeo;
  showInNav: boolean;
  updatedAt: string | null;
};
