"use client";

import { useEffect, useRef, useState } from "react";
import { useTransition } from "@/hooks/use-transition";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { useSearchParams } from "next/navigation";
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, CircleCheck, ChevronLeft, ChevronRight, CornerDownLeft, Info, LayoutTemplate, LoaderCircle, Pencil, RotateCcw, Search, Sparkles } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@workspace/ui/components/alert-dialog";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { Chip, EmptyState, Modal, Note, PageHeader, SellerButton, SellerCard, Tag } from "@/components/seller-ui";
import { cn } from "@/lib/utils";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import { RemoteImage } from "@/components/media/remote-image";
import { announceStoreLive } from "@/app/[locale]/(main)/_components/store-live.lib";
import { TemplateCard, ThumbnailFallback } from "./template-card.client";
import { TemplateLiveThumbnail, TemplatePreview } from "./template-preview.client";
import { ThemeReviewButton } from "./theme-review.client";
import { applyTemplate, listTemplatesPage, undoTemplate } from "./templates.server";
import type { TemplateCardView, TemplatesPageView } from "./templates.dto";
import { cardEdition, parseTemplatesCategory, parseTemplatesNiche, parseTemplatesPage, TEMPLATES_PAGE_SIZE } from "./templates.lib";

type Localized = { ar?: string; en?: string };

/**
 * Query key of one gallery page; `["store-templates", storeId]` matches every
 * page of the store. A `null` category is "All" (most relevant first), a
 * `null` niche no niche filter (owner, 2026-11-15).
 */
const templatesKey = (storeId: string, page?: number, category?: string | null, q = "", niche: string | null = null) =>
  page === undefined ? ["store-templates", storeId] : ["store-templates", storeId, page, { category, q, niche }];

async function fetchTemplatesPage(storeId: string, page: number, category: string | null, q: string, niche: string | null): Promise<TemplatesPageView> {
  const result = await listTemplatesPage(storeId, { page, ...(category !== null && { category }), ...(q && { q }), ...(niche !== null && { niche }) });
  if (!result.success) throw new Error(result.error);
  return result.data;
}

/**
 * Website › Templates gallery (PLAN.md §8.1, P4-05; Claude Design "Seller
 * Templates" v3 with the recommended card, 1c "Gallery tile" from Theme Card
 * Variants). Each tile shows the template's home page live; on a touch screen a
 * tap opens the preview, where "Use template" lives. Using a template only
 * changes the drafts: the live site changes on Publish. Templates load one page
 * at a time (`listTemplatesPage`, React Query); the page and category live in
 * the URL (`?page=2&category=fashion`), and the next page is prefetched.
 *
 * Niche editions (ROADMAP F-90): niches work like categories (owner request
 * 2026-11-11). A category tab whose niches have editions gets a second row of
 * tabs (`?niche=`): "All <category>", then each niche. A niche tab lists only
 * the templates made for that niche, and its tiles, its preview and "Use
 * template" all use that niche's edition. Elsewhere a card shows the store's own
 * niche when it offers it (owner, 2026-12-08; F-139), else each
 * template's own content. With no edition registered the row does not exist.
 */
export function TemplateGallery({
  storeId,
  readOnly,
  fontClassName,
  children,
}: {
  storeId: string;
  readOnly: boolean;
  /** Class names defining the store font variables (store-fonts.ts). */
  fontClassName: string;
  /** Rendered under the title (the offline note). */
  children?: React.ReactNode;
}) {
  const t = useTranslations("websiteTemplates");
  const tw = useTranslations("sellerWebsite.templates");
  const locale = useLocale() === "en" ? "en" : "ar";
  const format = useFormatter();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const page = parseTemplatesPage(searchParams.get("page"));
  // No `?category=`: the server serves "All", most relevant first (owner, 2026-11-15).
  const categoryParam = searchParams.get("category");
  const requestedCategory = categoryParam === null ? null : parseTemplatesCategory(categoryParam);
  // No `?niche=`: no niche filter (the store's own niche only picks the cards' edition, F-139).
  const nicheParam = searchParams.get("niche");
  const requestedNiche = nicheParam === null ? null : parseTemplatesNiche(nicheParam);
  const listRef = useRef<HTMLDivElement>(null);
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [confirming, setConfirming] = useState<{ template: TemplateCardView; edition: string | null } | null>(null);
  const [previewing, setPreviewing] = useState<TemplateCardView | null>(null);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [isPending, startTransition] = useTransition();

  // The search runs on the server, over every template, a moment after typing stops.
  useEffect(() => {
    const timer = setTimeout(() => setQ(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const query = useQuery({
    queryKey: templatesKey(storeId, page, requestedCategory, q, requestedNiche),
    queryFn: () => fetchTemplatesPage(storeId, page, requestedCategory, q, requestedNiche),
    placeholderData: keepPreviousData,
    // One retry, then the error state with its own retry button.
    retry: 1,
  });
  const data = query.data;
  // The tab shown: the one asked for in the URL, else the default the server served.
  const category = data?.category ?? requestedCategory ?? "all";
  const currentKey = data?.currentKey ?? "";
  const lastInstall = data?.lastInstall ?? null;
  const categories = data?.categories ?? [];
  // The served tab's niches that have an edition, and the one served (none: no niche row).
  const niches = data?.niches ?? [];
  const niche = data?.niche ?? null;
  const shown = data?.items ?? [];
  // The requested page while it loads (placeholder data), else the page the server served (clamped).
  const currentPage = query.isPlaceholderData ? page : (data?.page ?? page);
  const pageCount = data?.pageCount ?? 1;
  // Placeholder data (the previous page) is shown dimmed while the new page loads.
  const switching = query.isPlaceholderData && query.isFetching;

  // Prefetch the next page once this one is in (not while showing the previous page's data).
  useEffect(() => {
    if (!data || query.isPlaceholderData || data.page >= data.pageCount) return;
    const next = data.page + 1;
    void queryClient.prefetchQuery({
      queryKey: templatesKey(storeId, next, requestedCategory, q, requestedNiche),
      queryFn: () => fetchTemplatesPage(storeId, next, requestedCategory, q, requestedNiche),
    });
  }, [data, query.isPlaceholderData, queryClient, storeId, requestedCategory, q, requestedNiche]);

  /**
   * Writes the filters to the URL (client-side only: no server round trip, the
   * back button works). The category is always written, `all` too. `niche`:
   * an id or `all` is written, `null` clears it (no filter), left out keeps it.
   */
  const setFilters = (next: { page: number; category: string; niche?: string | null }) => {
    const params = new URLSearchParams(searchParams.toString());
    if (next.page > 1) params.set("page", String(next.page));
    else params.delete("page");
    params.set("category", next.category);
    if (next.niche === null) params.delete("niche");
    else if (next.niche !== undefined) params.set("niche", next.niche);
    const qs = params.toString();
    window.history.pushState(null, "", qs ? `${pathname}?${qs}` : pathname);
  };

  // The server clamps the page (a template change can shrink the list): keep the URL in step.
  useEffect(() => {
    if (data && !query.isPlaceholderData && data.page !== page) {
      // Seed the clamped page's key so the URL change doesn't fetch it again.
      queryClient.setQueryData(templatesKey(storeId, data.page, requestedCategory, q, requestedNiche), data);
      const params = new URLSearchParams(searchParams.toString());
      if (data.page > 1) params.set("page", String(data.page));
      else params.delete("page");
      const qs = params.toString();
      window.history.replaceState(null, "", qs ? `${pathname}?${qs}` : pathname);
    }
  }, [data, query.isPlaceholderData, page, pathname, searchParams, queryClient, storeId, requestedCategory, q, requestedNiche]);

  const goToPage = (next: number) => {
    setFilters({ page: next, category });
    listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const onSearch = (value: string) => {
    setSearch(value);
    if (page > 1) setFilters({ page: 1, category });
  };

  const text = (value: Localized) => value[locale] || value.ar || value.en || "";
  const nameOf = (key: string, name: Localized | null) => (name ? text(name) : "") || key;
  const categoryName = (value: string) => (value === "all" ? t("categories.all") : t.has(`categories.${value}`) ? t(`categories.${value}`) : value);

  /** After apply/undo: every cached page of this store is stale (current badge, last install). */
  const refreshGallery = () => {
    void queryClient.invalidateQueries({ queryKey: templatesKey(storeId) });
    router.refresh();
  };

  // A niche tab shows (and installs) that niche's edition on every card; else the store's own niche when the
  // card offers it (owner, 2026-12-08; F-139); else a niche card's own edition (ROADMAP F-90, `nicheCards`).
  const nicheCardOf = (template: TemplateCardView) => data?.nicheCards?.[template.key] ?? null;
  const storeNiche = data?.storeNiche ?? null;
  const editionOf = (template: TemplateCardView) => cardEdition(template, niche, nicheCardOf(template), storeNiche);
  const editionName = (template: TemplateCardView, edition: string | null) => {
    const found = edition ? template.editions?.find((option) => option.id === edition) : undefined;
    if (found) return text(found.name);
    const card = nicheCardOf(template);
    return card ? text(card.name) : "";
  };

  const onApply = (template: TemplateCardView, edition: string | null) =>
    startTransition(async () => {
      const result = await applyTemplate(storeId, template.key, edition);
      setConfirming(null);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      // A never-published store goes live once it has a template AND a published product (owner, 2026-11-17).
      if (result.data.needsProduct) {
        toast.success(t("appliedNeedsProduct", { name: text(template.name) }), {
          action: { label: t("addProduct"), onClick: () => router.push(storeProductsHref(storeId, "/add")) },
        });
      } else if (result.data.live) {
        // Went live just now: the "Your store is live!" dialog says so, instead of a toast (owner, 2026-11-18).
        announceStoreLive(result.data.live);
      } else {
        toast.success(t(result.data.published ? "appliedPublished" : "applied", { name: text(template.name) }));
      }
      void queryClient.invalidateQueries({ queryKey: templatesKey(storeId) });
      // Website › Overview shows the live link (or the publish button for later changes).
      router.push(`/stores/${storeId}/website`);
    });

  const onUndo = () =>
    startTransition(async () => {
      const result = await undoTemplate(storeId);
      setConfirmUndo(false);
      if (!result.success) {
        toast.error(t(`errors.${result.error}`));
        return;
      }
      toast.success(t("undone"));
      refreshGallery();
    });

  const showCurrent = Boolean(currentKey);
  const installOfCurrent = lastInstall?.templateKey === currentKey ? lastInstall : null;

  return (
    <>
      <PageHeader
        className="sui-rise"
        title={t("title")}
        description={t("description")}
        video="T-04"
        actions={
          data &&
          !showCurrent && (
            <SellerButton asChild variant="outline">
              <Link href={`/stores/${storeId}/editor?mode=manual`}>
                <Pencil aria-hidden />
                {t("openEditor")}
              </Link>
            </SellerButton>
          )
        }
      />
      {children}
      {readOnly && <Note>{t("readOnly")}</Note>}

      {showCurrent && (
        <SellerCard
          aria-label={tw("currentLabel")}
          className="sui-rise grid grid-cols-[220px_minmax(0,1fr)_auto] items-center gap-[22px] rounded-[26px] p-4 [animation-delay:.05s] max-[900px]:grid-cols-1 max-[900px]:gap-3.5"
        >
          <div className="h-[140px] overflow-hidden rounded-2xl border border-(--s-line) max-[900px]:h-40">
            <TemplateLiveThumbnail storeId={storeId} templateKey={currentKey} fontClassName={fontClassName} fallback={<ThumbnailFallback />} />
          </div>
          <div className="flex min-w-0 flex-col gap-1.5">
            <small className="flex items-center gap-1.5 text-[12.5px] text-(--s-subtle)">
              <CircleCheck className="size-3.5" aria-hidden />
              {tw("currentLabel")}
            </small>
            <h2 className="flex flex-wrap items-center gap-2.5 text-xl font-bold text-(--s-ink)">
              {nameOf(currentKey, data?.currentName ?? null)}
              <Tag tone="success">{tw("applied")}</Tag>
            </h2>
            {installOfCurrent && (
              <p className="text-[13px] text-(--s-muted)">
                {t("lastApplied", {
                  name: nameOf(installOfCurrent.templateKey, installOfCurrent.name),
                  date: format.dateTime(new Date(installOfCurrent.installedAt), { dateStyle: "medium", timeStyle: "short" }),
                })}
              </p>
            )}
          </div>
          <div className="flex flex-col items-stretch gap-2 max-[900px]:flex-row max-[900px]:flex-wrap max-[900px]:[&>*]:flex-1">
            <SellerButton asChild variant="solid">
              <Link href={`/stores/${storeId}/editor?mode=manual`}>
                <Pencil aria-hidden />
                {t("openEditor")}
              </Link>
            </SellerButton>
            <ThemeReviewButton storeId={storeId} themeKey={currentKey} name={nameOf(currentKey, data?.currentName ?? null)} readOnly={readOnly} />
            {lastInstall?.canUndo && (
              <SellerButton variant="outline" disabled={readOnly || isPending} onClick={() => setConfirmUndo(true)}>
                <RotateCcw aria-hidden />
                {t("undo")}
              </SellerButton>
            )}
          </div>
        </SellerCard>
      )}

      {/* An undo left over when no template is current (the placeholder drafts came back). */}
      {!showCurrent && lastInstall?.canUndo && (
        <Note>
          <span className="flex flex-wrap items-center justify-between gap-2">
            {t("lastApplied", {
              name: nameOf(lastInstall.templateKey, lastInstall.name),
              date: format.dateTime(new Date(lastInstall.installedAt), { dateStyle: "medium", timeStyle: "short" }),
            })}
            <SellerButton variant="mini" size="xs" disabled={readOnly || isPending} onClick={() => setConfirmUndo(true)}>
              <RotateCcw aria-hidden />
              {t("undo")}
            </SellerButton>
          </span>
        </Note>
      )}

      <div className="sui-rise flex flex-wrap items-center gap-3 [animation-delay:.1s]">
        <div
          role="group"
          aria-label={t("categories.label")}
          className="flex min-w-0 flex-1 flex-wrap gap-1.5 max-[900px]:basis-full"
        >
          {!data && query.isPending
            ? Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-(--s-h-sm) w-20 shrink-0 rounded-full" />)
            : categories.length > 1 &&
              ["all", ...categories].map((value) => (
                <Chip
                  key={value}
                  className="shrink-0"
                  pressed={category === value}
                  onClick={() => {
                    setSearch("");
                    setQ("");
                    // Another tab starts with no niche filter.
                    setFilters({ page: 1, category: value, niche: null });
                  }}
                >
                  {categoryName(value)}
                </Chip>
              ))}
        </div>
        <label className="flex h-(--s-h-md) w-[220px] items-center gap-2 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-(--s-subtle) focus-within:border-(--s-primary) max-[900px]:w-full">
          <Search className="size-4 shrink-0" aria-hidden />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearch(e.target.value)}
            placeholder={tw("search")}
            aria-label={tw("search")}
            className="min-w-0 flex-1 bg-transparent text-[13px] text-(--s-text) outline-none placeholder:text-(--s-placeholder)"
          />
        </label>
      </div>

      {/* The tab's niches, a second row of filter tabs; a search looks everywhere, so it hides them. */}
      {niches.length > 0 && !q && (
        <div className="-mt-1 flex items-center gap-1.5 ps-1">
          <CornerDownLeft className="size-4 shrink-0 text-(--s-faint) ltr:-scale-x-100" aria-hidden />
          <div
            role="group"
            aria-label={t("niches.label", { category: categoryName(category) })}
            className="flex min-w-0 flex-1 flex-wrap gap-1.5"
          >
            {[{ id: "all", name: null }, ...niches].map((option) => (
              <Chip
                key={option.id}
                className="shrink-0"
                pressed={(niche ?? "all") === option.id}
                onClick={() => setFilters({ page: 1, category, niche: option.id })}
              >
                {option.name ? text(option.name) : t("niches.all", { category: categoryName(category) })}
              </Chip>
            ))}
          </div>
        </div>
      )}

      {!data && query.isPending && <TemplateGridSkeleton label={t("loading")} />}

      {!data && query.isError && (
        <SellerCard>
          <EmptyState
            icon={LayoutTemplate}
            title={t("loadFailed")}
            action={
              <SellerButton variant="mini" size="sm" onClick={() => void query.refetch()}>
                <RotateCcw aria-hidden />
                {t("retry")}
              </SellerButton>
            }
          />
        </SellerCard>
      )}

      {!data ? null : shown.length === 0 ? (
        <SellerCard>
          <EmptyState
            icon={LayoutTemplate}
            title={q ? tw("noMatches") : t("empty")}
            action={
              <SellerButton
                variant="mini"
                size="sm"
                onClick={() => {
                  setSearch("");
                  setQ("");
                  setFilters({ page: 1, category: "all", niche: null });
                }}
              >
                {tw("showAll")}
              </SellerButton>
            }
          />
        </SellerCard>
      ) : (
        <div ref={listRef} className="flex scroll-mt-24 flex-col gap-4" aria-busy={switching}>
          <ul className={cn("grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-x-4 gap-y-6 transition-opacity", switching && "pointer-events-none opacity-60")}>
            {shown.map((template) => {
              const edition = editionOf(template);
              return (
                <TemplateCard
                  key={template.key}
                  storeId={storeId}
                  template={template}
                  current={template.key === currentKey}
                  edition={edition}
                  nicheTag={editionName(template, edition)}
                  categoryName={categoryName(template.category)}
                  fontClassName={fontClassName}
                  disabled={readOnly || isPending}
                  onPreview={() => setPreviewing(template)}
                  onUse={() => setConfirming({ template, edition })}
                />
              );
            })}
          </ul>
          {pageCount > 1 && (
            <nav className="flex items-center justify-center gap-3" aria-label={t("pagination.label")}>
              <SellerButton variant="mini" size="sm" disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)}>
                <ChevronLeft className="rtl:rotate-180" aria-hidden />
                {t("pagination.previous")}
              </SellerButton>
              <span className="text-[13px] text-(--s-muted)" aria-live="polite">
                {switching && <LoaderCircle className="me-1.5 inline size-3.5 animate-spin" aria-hidden />}
                {t("pagination.page", { page: currentPage, pageCount })}
              </span>
              <SellerButton variant="mini" size="sm" disabled={currentPage >= pageCount} onClick={() => goToPage(currentPage + 1)}>
                {t("pagination.next")}
                <ChevronRight className="rtl:rotate-180" aria-hidden />
              </SellerButton>
            </nav>
          )}
        </div>
      )}

      <p className="text-xs text-(--s-faint)">{t("moreSoon")}</p>

      <TemplatePreview
        storeId={storeId}
        template={previewing}
        current={previewing?.key === currentKey}
        disabled={readOnly || isPending || Boolean(previewing?.isPremium)}
        uiLocale={locale}
        fontClassName={fontClassName}
        categoryName={previewing ? editionName(previewing, editionOf(previewing)) || categoryName(previewing.category) : ""}
        editionId={previewing ? editionOf(previewing) : null}
        onUse={(template) => {
          setPreviewing(null);
          setConfirming({ template, edition: editionOf(template) });
        }}
        onOpenChange={(open) => !open && setPreviewing(null)}
      />

      <Modal
        open={confirming !== null}
        onOpenChange={(open) => !open && !isPending && setConfirming(null)}
        title={t("confirm.title", { name: text(confirming?.template.name ?? {}) })}
        description={t("confirm.description")}
        footer={
          <>
            <SellerButton variant="outline" disabled={isPending} onClick={() => setConfirming(null)}>
              {t("cancel")}
            </SellerButton>
            <SellerButton disabled={isPending} onClick={() => confirming && onApply(confirming.template, confirming.edition)}>
              {isPending ? <LoaderCircle className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
              {t("confirm.action")}
            </SellerButton>
          </>
        }
      >
        {confirming && (
          <div className="h-[200px] overflow-hidden rounded-2xl border border-(--s-line)">
            {confirming.template.thumbnailUrl ? (
              <span className="relative block h-full w-full">
                <RemoteImage src={confirming.template.thumbnailUrl} alt="" fill sizes="460px" className="object-cover object-top" />
              </span>
            ) : (
              <TemplateLiveThumbnail storeId={storeId} templateKey={confirming.template.key} editionId={confirming.edition} fontClassName={fontClassName} fallback={<ThumbnailFallback />} />
            )}
          </div>
        )}
        <ul className="flex flex-col gap-1.5 text-[13px] text-(--s-muted)">
          {[
            // What the edition brings, and that its sample products stay out of the store.
            ...(confirming?.edition ? [t("editions.confirm", { niche: editionName(confirming.template, confirming.edition) })] : []),
            t("confirm.keeps"),
            t("confirm.untouched"),
            ...((confirming?.template.formKinds.length ?? 0) > 0 ? [t("confirm.forms")] : []),
          ].map((line) => (
            <li key={line} className="flex items-start gap-2">
              <Check className="mt-1 size-3.5 shrink-0 text-success" aria-hidden />
              {line}
            </li>
          ))}
        </ul>
        <Note icon={Info}>{t("confirm.draft")}</Note>
      </Modal>

      <AlertDialog open={confirmUndo} onOpenChange={(open) => !open && !isPending && setConfirmUndo(false)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("undoConfirm.title")}</AlertDialogTitle>
            <AlertDialogDescription>{t("undoConfirm.description")}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isPending}>{t("cancel")}</AlertDialogCancel>
            <AlertDialogAction
              disabled={isPending}
              onClick={(event) => {
                event.preventDefault();
                onUndo();
              }}
            >
              {isPending && <LoaderCircle className="animate-spin" aria-hidden />}
              {t("undoConfirm.action")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

/** Placeholder tiles while the first page loads: same grid and proportions as the real ones. */
function TemplateGridSkeleton({ label }: { label: string }) {
  return (
    <div role="status" aria-label={label}>
      <ul className="grid grid-cols-[repeat(auto-fill,minmax(270px,1fr))] gap-x-4 gap-y-6" aria-hidden>
        {Array.from({ length: TEMPLATES_PAGE_SIZE }, (_, index) => (
          <li key={index} className="flex flex-col gap-3">
            <Skeleton className="aspect-[3/4] w-full rounded-2xl" />
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-3.5 w-1/2" />
          </li>
        ))}
      </ul>
    </div>
  );
}
