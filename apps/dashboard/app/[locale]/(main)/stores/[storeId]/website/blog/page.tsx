import { Suspense } from "react";
import { Link } from "@/i18n/navigation";
import { notFound } from "next/navigation";
import { useTranslations } from "next-intl";
import { getFormatter, getTranslations } from "next-intl/server";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { ExternalLink, FileText, FolderTree, ImageOff, Pencil, Plus, Search, X } from "lucide-react";
import { BLOG_CATEGORY_ID_RE } from "@workspace/lib/cms";
import { listBlogCategories, listBlogPosts } from "@workspace/lib/cms/server";
import { storeUrl } from "@workspace/lib/storefront";
import { EmptyState, IconButton, PageHeader, SellerButton, SellerCard, StatusBadge, type BadgeTone } from "@/components/seller-ui";
import { loadWebsiteStorePage } from "@/lib/stores/website-page.server";
import { cn } from "@/lib/utils";
import { ListCardSkeleton } from "@/app/[locale]/(main)/_components/home.skeletons";
import { SiteOfflineNote } from "../_components/site-offline-note";
import type { BlogPostListItem, BlogPostState } from "./blog.dto";
import { DeletePostButton } from "./delete-post-button.client";
import { RemoteImage } from "@/components/media/remote-image";

export const instant = true;

const STATES = ["all", "published", "scheduled", "draft"] as const;
type StateFilter = (typeof STATES)[number];

const STATE_TONE: Record<BlogPostState, BadgeTone> = {
  published: "success",
  scheduled: "warning",
  draft: "muted",
};

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Website › Blog (PLAN.md §8.9, P4-16): the store's posts with state, tag and
 * text filters. Opening the page creates the store's system blog collection
 * on first use. Seller data: never cached.
 */
export default function StoreBlogPage({ params, searchParams }: Props) {
  const t = useTranslations("websiteBlog");

  return (
    <>
      <PageHeader
        className="sui-rise"
        title={t("title")}
        description={t("subtitle")}
        actions={
          <Suspense fallback={<Skeleton className="h-(--s-h-md) w-72 max-w-full rounded-full" />}>
            <BlogActions params={params} />
          </Suspense>
        }
      />
      <Suspense fallback={<ListCardSkeleton rows={6} />}>
        <StoreBlogContent params={params} searchParams={searchParams} />
      </Suspense>
    </>
  );
}

type Props = {
  params: Promise<{ storeId: string }>;
  searchParams: Promise<{ state?: string | string[]; tag?: string | string[]; category?: string | string[]; q?: string | string[] }>;
};

/** The header buttons: they link into this store, and "New post" shows only while it can be edited. */
async function BlogActions({ params }: { params: Props["params"] }) {
  const [store, t] = await Promise.all([params.then((p) => loadWebsiteStorePage(p.storeId, "website.manage")), getTranslations("websiteBlog")]);
  const base = `/stores/${store.id}/website/blog`;

  return (
    <>
      <SellerButton asChild variant="outline">
        <Link href={`${base}/categories`}>
          <FolderTree aria-hidden />
          {t("manageCategories")}
        </Link>
      </SellerButton>
      <SellerButton asChild variant="outline">
        <a href={`${storeUrl(store.subdomain)}/blog`} target="_blank" rel="noopener noreferrer">
          <ExternalLink aria-hidden className="rtl:-scale-x-100" />
          {t("viewBlog")}
        </a>
      </SellerButton>
      {store.status === "active" && (
        <SellerButton asChild>
          <Link href={`${base}/new`}>
            <Plus aria-hidden />
            {t("newPost")}
          </Link>
        </SellerButton>
      )}
    </>
  );
}

async function StoreBlogContent({ params, searchParams }: Props) {
  const { storeId } = await params;
  const query = await searchParams;
  const store = await loadWebsiteStorePage(storeId, "website.manage");
  const state: StateFilter = (STATES as readonly string[]).includes(first(query.state) ?? "") ? (first(query.state) as StateFilter) : "all";
  const tag = first(query.tag)?.trim().toLowerCase().slice(0, 40) || undefined;
  const q = first(query.q)?.trim().slice(0, 80) || undefined;
  const rawCategory = first(query.category)?.trim();
  const category = rawCategory && BLOG_CATEGORY_ID_RE.test(rawCategory) ? rawCategory : undefined;

  const [t, format, list, categories] = await Promise.all([
    getTranslations("websiteBlog"),
    getFormatter(),
    listBlogPosts(store.sellerId, store.id, { state, tag, category, search: q, limit: 100 }),
    listBlogCategories(store.sellerId, store.id),
  ]);
  if (!list) notFound();
  const categoryName = new Map((categories ?? []).map((c) => [c.id, c.name]));
  const activeCategory = category ? categoryName.get(category) : undefined;

  const posts: BlogPostListItem[] = list.items.map((item) => ({
    id: item.id,
    title: typeof item.data.title === "string" ? item.data.title : item.slug,
    slug: item.slug,
    state: item.state,
    publishedAt: item.publishedAt,
    updatedAt: item.updatedAt,
    tags: Array.isArray(item.data.tags) ? (item.data.tags as string[]) : [],
    coverImage: typeof item.data.coverImage === "string" ? item.data.coverImage : null,
    categoryId: typeof item.data.categoryId === "string" && categoryName.has(item.data.categoryId) ? item.data.categoryId : null,
  }));

  const base = `/stores/${store.id}/website/blog`;
  const filterHref = (next: Partial<{ state: StateFilter; tag: string | undefined; category: string | undefined }>) => {
    const params = new URLSearchParams();
    const s = next.state ?? state;
    const tg = "tag" in next ? next.tag : tag;
    const cat = "category" in next ? next.category : category;
    if (s !== "all") params.set("state", s);
    if (tg) params.set("tag", tg);
    if (cat) params.set("category", cat);
    if (q) params.set("q", q);
    const qs = params.toString();
    return qs ? `${base}?${qs}` : base;
  };
  const liveBase = storeUrl(store.subdomain);
  const readOnly = store.status !== "active";
  const untouched = list.total === 0 && state === "all" && !tag && !category && !q;
  const chip =
    "inline-flex h-(--s-h-sm) items-center gap-1.5 whitespace-nowrap rounded-full border border-(--s-field) bg-(--s-surface) px-3.5 text-[13px] font-semibold text-(--s-muted) no-underline transition-colors duration-150 hover:border-(--tallaby-teal-300) aria-[current=page]:border-(--s-solid) aria-[current=page]:bg-(--s-solid) aria-[current=page]:text-(--s-solid-fg) max-[600px]:h-10";

  return (
    <>
      <SiteOfflineNote storeId={store.id} siteStatus={store.siteStatus} />

      <div className="sui-rise flex flex-wrap items-center gap-2">
        <div className="-mx-1 flex max-w-full gap-1.5 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {STATES.map((value) => (
            <Link key={value} href={filterHref({ state: value })} aria-current={state === value ? "page" : undefined} className={chip}>
              {t(`states.${value}`)}
            </Link>
          ))}
          {tag && (
            <Link href={filterHref({ tag: undefined })} className={cn(chip, "border-dashed")}>
              {t("tagFilter", { tag })}
              <X className="size-3.5" aria-hidden />
            </Link>
          )}
          {category && (
            <Link href={filterHref({ category: undefined })} className={cn(chip, "border-dashed")}>
              {t("categoryFilter", { name: activeCategory ?? "…" })}
              <X className="size-3.5" aria-hidden />
            </Link>
          )}
        </div>
        <form action={base} className="ms-auto max-[600px]:ms-0 max-[600px]:w-full">
          {state !== "all" && <input type="hidden" name="state" value={state} />}
          {tag && <input type="hidden" name="tag" value={tag} />}
          {category && <input type="hidden" name="category" value={category} />}
          <label className="flex h-(--s-h-md) w-[240px] items-center gap-2 rounded-full border-[1.5px] border-(--s-field) bg-(--s-surface) px-3.5 text-(--s-subtle) focus-within:border-(--s-primary) max-[600px]:w-full">
            <Search className="size-4 shrink-0" aria-hidden />
            <input
              name="q"
              type="search"
              defaultValue={q}
              placeholder={t("search")}
              aria-label={t("search")}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-(--s-text) outline-none placeholder:text-(--s-placeholder)"
            />
          </label>
        </form>
      </div>

      {posts.length === 0 ? (
        <SellerCard className="sui-rise">
          <EmptyState
            icon={FileText}
            image={untouched ? "/illustrations/empty/blog.png" : undefined}
            title={untouched ? t("emptyTitle") : t("noMatches")}
            description={untouched ? t("emptyText") : undefined}
            action={
              untouched && !readOnly ? (
                <SellerButton asChild size="sm">
                  <Link href={`${base}/new`}>
                    <Plus aria-hidden />
                    {t("newPost")}
                  </Link>
                </SellerButton>
              ) : undefined
            }
          />
        </SellerCard>
      ) : (
        <ul className="sui-rise flex flex-col overflow-hidden rounded-(--s-r-row) border border-(--s-line) bg-(--s-surface)">
          {posts.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center gap-3 px-3.5 py-3 transition-colors duration-150 hover:bg-(--s-tint) [&+&]:border-t [&+&]:border-(--s-line-soft)">
              <div className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-xl bg-(--s-fill) text-(--s-subtle)">
                {post.coverImage ? <RemoteImage src={post.coverImage} alt="" width={56} height={56} className="size-full object-cover" /> : <ImageOff className="size-5" aria-hidden />}
              </div>
              <div className="min-w-[180px] flex-1">
                <Link href={`${base}/${post.id}`} className="block truncate text-sm font-bold text-(--s-text) no-underline hover:underline">
                  {post.title}
                </Link>
                <bdi dir="ltr" className="block truncate font-mono text-xs text-(--s-subtle)">
                  /blog/{post.slug}
                </bdi>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <StatusBadge tone={STATE_TONE[post.state]}>{t(`states.${post.state}`)}</StatusBadge>
                  {post.publishedAt && post.state !== "draft" && (
                    <span className="text-xs text-(--s-subtle)">
                      {format.dateTime(new Date(post.publishedAt), { dateStyle: "medium", timeStyle: post.state === "scheduled" ? "short" : undefined })}
                    </span>
                  )}
                  {post.categoryId && (
                    <Link href={filterHref({ category: post.categoryId })} className="rounded-full bg-(--s-tint) px-2 py-0.5 text-[11px] font-semibold text-(--s-primary) no-underline hover:underline">
                      {categoryName.get(post.categoryId)}
                    </Link>
                  )}
                  {post.tags.slice(0, 4).map((value) => (
                    <Link key={value} href={filterHref({ tag: value })} className="rounded-full bg-(--s-fill) px-2 py-0.5 text-[11px] font-semibold text-(--s-muted) no-underline hover:text-(--s-ink)">
                      #{value}
                    </Link>
                  ))}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1 max-[600px]:ms-auto">
                {post.state === "published" && (
                  <IconButton asChild aria-label={t("view")} title={t("view")}>
                    <a href={`${liveBase}/blog/${post.slug}`} target="_blank" rel="noopener noreferrer">
                      <ExternalLink aria-hidden className="rtl:-scale-x-100" />
                    </a>
                  </IconButton>
                )}
                <SellerButton asChild variant="mini" size="xs">
                  <Link href={`${base}/${post.id}`}>
                    <Pencil aria-hidden />
                    {t("edit")}
                  </Link>
                </SellerButton>
                {!readOnly && <DeletePostButton storeId={store.id} postId={post.id} title={post.title} />}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
