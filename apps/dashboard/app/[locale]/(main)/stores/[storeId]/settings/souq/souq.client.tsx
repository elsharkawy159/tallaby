"use client";

import { useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Eye, EyeOff, Search, Store } from "lucide-react";
import type { SouqStoreEligibility } from "@workspace/lib/souq";
import type { SouqSellerProduct } from "@workspace/lib/souq/seller/server";
import { Checkbox } from "@workspace/ui/components/checkbox";
import { EmptyState, Note, Row, Rows, SectionCard, SellerButton, Tag, TextInput, Toggle } from "@/components/seller-ui";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { formatNumber } from "@/lib/i18n/format";
import { getPublicUrl } from "@/lib/utils";
import { setSouqListingAction, type SouqListingResult } from "./souq.server";

type Props = {
  storeId: string;
  readOnly: boolean;
  eligibility: SouqStoreEligibility;
  q: string | null;
  page: number;
  pageSize: number;
  total: number;
  counts: { all: number; hiddenBySeller: number; hiddenByAdmin: number; notAllowed: number };
  items: SouqSellerProduct[];
};

/** Where each blocker is fixed. */
function eligibilityLink(eligibility: SouqStoreEligibility, storeId: string): { href: string; key: "topUp" | "publish" } | null {
  if (eligibility === "not_activated") return { href: "/wallet", key: "topUp" };
  if (eligibility === "not_published") return { href: `/stores/${storeId}/website`, key: "publish" };
  return null;
}

/**
 * Store settings › Tallaby Souq (F-118f): the store's state on Souq and one switch
 * per active product. Selection covers this page, or every product matching the
 * search ("select all N"). Every change goes through `setSouqListingAction`,
 * which checks the store again; a product Admin hid, or one the content filter
 * blocks (F-118j), has no switch.
 */
export function SouqListingSettings({ storeId, readOnly, eligibility, q, page, pageSize, total, counts, items }: Props) {
  const t = useTranslations("storeSouq");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [allMatching, setAllMatching] = useState(false);
  const [search, setSearch] = useState(q ?? "");
  // Switches move at once; the server refresh then confirms them.
  const [optimistic, setOptimistic] = useState<Record<string, boolean>>({});

  const hasSwitch = (item: SouqSellerProduct) => item.hiddenBy !== "admin" && !item.notAllowed;
  const selectable = items.filter(hasSwitch);
  const selectedHere = selectable.filter((item) => selected.has(item.id));
  const pageAllSelected = selectable.length > 0 && selectedHere.length === selectable.length;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  const listedCount = counts.all - counts.hiddenBySeller - counts.hiddenByAdmin - counts.notAllowed;
  const fix = eligibilityLink(eligibility, storeId);
  const num = (value: number) => formatNumber(value, locale);

  const isListed = (item: SouqSellerProduct) => optimistic[item.id] ?? item.hiddenBy === null;

  const reportError = (result: Extract<SouqListingResult, { success: false }>) => {
    toast.error(t(`errors.${result.error}`));
  };

  const run = (input: Parameters<typeof setSouqListingAction>[1], onDone?: () => void, revert?: () => void) =>
    startTransition(async () => {
      const result = await setSouqListingAction(storeId, input);
      if (!result.success) {
        revert?.();
        reportError(result);
        return;
      }
      onDone?.();
      router.refresh();
    });

  const toggleOne = (item: SouqSellerProduct, listed: boolean) => {
    setOptimistic((prev) => ({ ...prev, [item.id]: listed }));
    run({ listed, productIds: [item.id] }, undefined, () =>
      setOptimistic((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }),
    );
  };

  const bulk = (listed: boolean) => {
    const input = allMatching ? { listed, all: true as const, q } : { listed, productIds: selectedHere.map((item) => item.id) };
    run(input, () => {
      toast.success(t("saved"));
      setSelected(new Set());
      setAllMatching(false);
      setOptimistic({});
    });
  };

  const goTo = (next: { q?: string | null; page?: number }) => {
    const params = new URLSearchParams();
    const nextQ = next.q === undefined ? q : next.q;
    if (nextQ) params.set("q", nextQ);
    if (next.page && next.page > 1) params.set("page", String(next.page));
    const query = params.toString();
    setSelected(new Set());
    setAllMatching(false);
    setOptimistic({});
    router.push(query ? `${pathname}?${query}` : pathname);
  };

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (target > 1) params.set("page", String(target));
    const query = params.toString();
    return query ? `${pathname}?${query}` : pathname;
  };

  const selectionCount = allMatching ? total : selectedHere.length;

  return (
    <>
      <SectionCard icon={Store} title={t("title")} description={t("description")}>
        <Note tone={eligibility === "listed" ? "success" : "amber"}>
          <span>
            {t(`status.${eligibility}`)}
            {fix && (
              <>
                {" "}
                <Link href={fix.href}>{t(`action.${fix.key}`)}</Link>
              </>
            )}
          </span>
        </Note>
      </SectionCard>

      <SectionCard title={t("productsTitle")} description={t("productsHint")}>
        {counts.all === 0 ? (
          <EmptyState icon={Store} title={t("emptyTitle")} description={t("emptyDescription")} />
        ) : (
          <>
            <p className="text-[13px] font-semibold text-(--s-muted)">
              {t("summary", { listed: num(listedCount), all: num(counts.all) })}
            </p>

            <form
              role="search"
              className="flex gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                goTo({ q: search.trim() || null, page: 1 });
              }}
            >
              <TextInput
                type="search"
                value={search}
                maxLength={100}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("searchPlaceholder")}
                aria-label={t("searchPlaceholder")}
                className="min-w-0 flex-1"
              />
              <SellerButton type="submit" variant="outline" size="sm">
                <Search aria-hidden />
                {t("search")}
              </SellerButton>
              {q && (
                <SellerButton
                  type="button"
                  variant="mini"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    goTo({ q: null, page: 1 });
                  }}
                >
                  {t("clearSearch")}
                </SellerButton>
              )}
            </form>

            {items.length === 0 ? (
              <Note>{t("noResults")}</Note>
            ) : (
              <>
                {!readOnly && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex min-h-(--s-h-md) cursor-pointer items-center gap-2 text-[13px] font-semibold text-(--s-muted)">
                      <Checkbox
                        checked={allMatching || pageAllSelected ? true : selectedHere.length > 0 ? "indeterminate" : false}
                        disabled={selectable.length === 0}
                        onCheckedChange={(value) => {
                          setAllMatching(false);
                          setSelected(value === true ? new Set(selectable.map((item) => item.id)) : new Set());
                        }}
                      />
                      {t("selectPage", { count: num(selectable.length) })}
                    </label>
                    {pageAllSelected && total > items.length && !allMatching && (
                      <SellerButton type="button" variant="mini" size="sm" onClick={() => setAllMatching(true)}>
                        {t("selectAllMatching", { count: num(total) })}
                      </SellerButton>
                    )}
                    {allMatching && <Tag tone="info">{t("selectedAllMatching", { count: num(total) })}</Tag>}
                    {selectionCount > 0 && (
                      <div className="ms-auto flex flex-wrap gap-2 max-[600px]:ms-0 max-[600px]:w-full">
                        <SellerButton variant="outline" size="sm" className="max-[600px]:flex-1" disabled={isPending} onClick={() => bulk(true)}>
                          <Eye aria-hidden />
                          {t("bulkList", { count: num(selectionCount) })}
                        </SellerButton>
                        <SellerButton variant="outline" size="sm" className="max-[600px]:flex-1" disabled={isPending} onClick={() => bulk(false)}>
                          <EyeOff aria-hidden />
                          {t("bulkHide", { count: num(selectionCount) })}
                        </SellerButton>
                      </div>
                    )}
                  </div>
                )}

                <Rows>
                  {items.map((item) => {
                    const title = item.title || t("untitled");
                    const byAdmin = item.hiddenBy === "admin";
                    const noSwitch = !hasSwitch(item);
                    const imageUrl = item.imageKey ? getPublicUrl(item.imageKey, "products") : "";
                    return (
                      <Row key={item.id}>
                        {!readOnly && (
                          <label className="-ms-2 grid size-10 shrink-0 cursor-pointer place-items-center">
                            <Checkbox
                              checked={allMatching ? !noSwitch : selected.has(item.id)}
                              disabled={noSwitch || allMatching}
                              onCheckedChange={(value) =>
                                setSelected((prev) => {
                                  const next = new Set(prev);
                                  if (value === true) next.add(item.id);
                                  else next.delete(item.id);
                                  return next;
                                })
                              }
                              aria-label={t("select", { title })}
                            />
                          </label>
                        )}
                        {imageUrl ? (
                          // Product photos may live on any host the seller imported from, so no next/image here.
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={imageUrl} alt="" width={48} height={48} loading="lazy" className="size-12 shrink-0 rounded-xl border border-(--s-line) object-cover" />
                        ) : (
                          <div className="size-12 shrink-0 rounded-xl border border-(--s-line) bg-(--s-fill)" />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-(--s-text)" dir="auto">
                            {title}
                          </p>
                          {item.gap && !noSwitch && <p className="text-xs text-(--s-subtle)">{t(`gap.${item.gap}`)}</p>}
                        </div>
                        {byAdmin ? (
                          <Tag tone="warning">{t("hiddenByAdmin")}</Tag>
                        ) : item.notAllowed ? (
                          <Tag tone="warning">{t("notAllowed")}</Tag>
                        ) : (
                          <Toggle
                            checked={isListed(item)}
                            disabled={readOnly || isPending}
                            onCheckedChange={(listed) => toggleOne(item, listed)}
                            aria-label={t("switchLabel", { title })}
                          />
                        )}
                      </Row>
                    );
                  })}
                </Rows>

                {pages > 1 && (
                  <nav aria-label={t("pagination")} className="flex items-center justify-between gap-2">
                    {page > 1 ? (
                      <SellerButton asChild variant="outline" size="sm">
                        <Link href={pageHref(page - 1)}>
                          <ChevronRight aria-hidden className="ltr:rotate-180" />
                          {t("prev")}
                        </Link>
                      </SellerButton>
                    ) : (
                      <span />
                    )}
                    <span className="text-[12.5px] text-(--s-muted)">{t("pageOf", { page: num(page), pages: num(pages) })}</span>
                    {page < pages ? (
                      <SellerButton asChild variant="outline" size="sm">
                        <Link href={pageHref(page + 1)}>
                          {t("next")}
                          <ChevronLeft aria-hidden className="ltr:rotate-180" />
                        </Link>
                      </SellerButton>
                    ) : (
                      <span />
                    )}
                  </nav>
                )}
              </>
            )}
          </>
        )}
      </SectionCard>
    </>
  );
}
