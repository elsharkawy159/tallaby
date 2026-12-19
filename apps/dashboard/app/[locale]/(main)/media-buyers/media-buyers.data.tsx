import { SearchX } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { parseMediaBuyerFilters, type MediaBuyerFilters } from "@workspace/lib/media-buyers";
import { listApprovedMediaBuyers } from "@workspace/lib/media-buyers/server";
import { EmptyState, Note, PageHeader, SellerButton } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { MediaBuyerCardView, MediaBuyerFiltersBar } from "./media-buyers.client";

/** The list URL for some filters (`charge`, `years`, `platform`, `page`); page 1 has no `page`. */
function listHref(filters: MediaBuyerFilters, page: number): string {
  const params = new URLSearchParams();
  if (filters.chargeModel) params.set("charge", filters.chargeModel);
  if (filters.minYears) params.set("years", String(filters.minYears));
  if (filters.platform) params.set("platform", filters.platform);
  if (page > 1) params.set("page", String(page));
  const query = params.toString();
  return query ? `/media-buyers?${query}` : "/media-buyers";
}

/**
 * Media Buyers (F-149): approved buyers only, with their contact details. The
 * list is the same for every seller, so it is read fresh and never cached.
 * The seller session is checked by the page.
 */
export async function MediaBuyersSection({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const filters = parseMediaBuyerFilters(searchParams);
  const [t, { cards, hasMore }] = await Promise.all([getTranslations("mediaBuyers"), listApprovedMediaBuyers(filters)]);
  const filtered = Boolean(filters.chargeModel || filters.minYears || filters.platform);

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Note tone="amber">{t("notice")}</Note>
      <MediaBuyerFiltersBar chargeModel={filters.chargeModel ?? ""} minYears={filters.minYears ?? 0} platform={filters.platform ?? ""} />
      {cards.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title={t(filtered ? "emptyFiltered.title" : "empty.title")}
          description={t(filtered ? "emptyFiltered.body" : "empty.body")}
          action={
            filtered || filters.page > 1 ? (
              <SellerButton variant="outline" size="sm" asChild>
                <Link href="/media-buyers">{t("clearFilters")}</Link>
              </SellerButton>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid grid-cols-3 gap-3.5 max-[1100px]:grid-cols-2 max-[700px]:grid-cols-1">
          {cards.map((card) => (
            <li key={card.userId} className="flex">
              <MediaBuyerCardView card={card} />
            </li>
          ))}
        </ul>
      )}
      {(filters.page > 1 || hasMore) && (
        <nav aria-label={t("pagination.label")} className="flex flex-wrap items-center justify-center gap-2">
          {filters.page > 1 && (
            <SellerButton variant="outline" size="sm" asChild>
              <Link href={listHref(filters, filters.page - 1)}>{t("pagination.previous")}</Link>
            </SellerButton>
          )}
          {hasMore && (
            <SellerButton variant="solid" size="sm" asChild>
              <Link href={listHref(filters, filters.page + 1)}>{t("pagination.next")}</Link>
            </SellerButton>
          )}
        </nav>
      )}
    </>
  );
}
