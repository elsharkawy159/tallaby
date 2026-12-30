import type { WebsiteOverviewData } from "./website.types";

/**
 * Whether the Website page offers the draft beside the published site: only
 * while they differ (or nothing is live), and a draft preview can be made. Pure.
 */
export function hasDraftView({ previewEnabled, readOnly, isLive, hasUnpublishedChanges }: Pick<WebsiteOverviewData, "previewEnabled" | "readOnly" | "isLive" | "hasUnpublishedChanges">): boolean {
  return previewEnabled && !readOnly && (!isLive || hasUnpublishedChanges);
}
