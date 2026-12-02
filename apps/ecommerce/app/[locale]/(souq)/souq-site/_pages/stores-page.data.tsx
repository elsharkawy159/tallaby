import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, type SouqQuery } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqStores, getSouqStoreShowcase } from "@workspace/lib/souq/server";
import { JsonLd } from "@/components/seo/json-ld";
import { SouqBreadcrumb } from "@/components/souq/souq-breadcrumb";
import { SouqPagination } from "@/components/souq/souq-pagination";
import { SouqStoreCard } from "@/components/souq/souq-store-card";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqBreadcrumbJsonLd, souqItemListJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqHref, souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqShareImage, souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { souqPagedTitle } from "@/lib/souq/souq-page.lib";
import { souqPageMetadata } from "@/lib/souq/souq-seo.lib";
import { souqStoresIndex } from "@/lib/souq/souq-stores.lib";
import type { SouqRawQuery } from "./souq-page-props";

/**
 * The stores index (`/stores`, design proposal §8, owner O6, F-118d). Two
 * routes render it (lib/souq-routing.ts): the clean URL from `cached/stores`
 * (ISR) and `?dept=` / `?page=` from `stores` (dynamic). Three cached reads,
 * none per store: the stores, their showcase (photos and categories) and the tree.
 */

const PATH = "/stores";

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

/** Only `dept` and `page` mean something here; every other parameter is ignored. */
export function souqStoresQuery(raw: SouqRawQuery): SouqQuery {
  const parsed = parseSouqQuery(raw);
  return { ...parseSouqQuery({}), dept: parsed.dept, page: parsed.page };
}

async function readIndex(raw: SouqRawQuery, locale: SouqLocale) {
  const query = souqStoresQuery(raw);
  const [stores, showcase, tree] = await Promise.all([getSouqStores(), getSouqStoreShowcase(), getSouqCategoryTree()]);
  return { query, index: souqStoresIndex({ stores, showcase, tree, dept: query.dept, page: query.page, locale }) };
}

export async function souqStoresMetadata(raw: SouqRawQuery): Promise<Metadata> {
  const [t, locale, indexable] = await Promise.all([getTranslations("souq.stores"), pageLocale(), isSouqIndexable()]);
  const { query, index } = await readIndex(raw, locale);
  const seo = souqPageMetadata({ indexable, kind: "listing", locale, path: PATH, query, thin: index.total === 0 });
  const title = souqPagedTitle(
    index.active ? t("metaTitleDept", { name: index.active.name }) : t("metaTitle"),
    query.page,
    locale,
  );
  const description = t("metaDescription", { count: index.total });
  const first = index.items[0]?.store;
  const image = first
    ? (souqShareImage(first.bannerUrl, "sellers") ?? souqShareImage(first.logoUrl, "sellers"))
    : null;
  return {
    title: { absolute: title },
    description,
    ...seo,
    ...souqSocialMetadata({ locale, url: seo.alternates.canonical, title, description, image }),
  };
}

const chip =
  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-(--souq-brand)";

export async function SouqStoresPageView({ raw }: { raw: SouqRawQuery }) {
  const locale = await pageLocale();
  const [t, tc, { query, index }] = await Promise.all([
    getTranslations("souq.stores"),
    getTranslations("souq.category"),
    readIndex(raw, locale),
  ]);
  // An unknown department or a page past the last one is not a page (no soft 404).
  if (index.unknownDept || query.page > index.pageCount) notFound();

  const deptHref = (slug: string | null) =>
    souqHref(locale, PATH, slug ? new URLSearchParams({ dept: slug }) : undefined);
  const crumbs = [
    { label: tc("home"), href: souqHref(locale, "/") },
    ...(index.active
      ? [
          { label: t("title"), href: deptHref(null) },
          { label: index.active.name, href: null },
        ]
      : [{ label: t("title"), href: null }]),
  ];

  return (
    <main className="mx-auto w-full max-w-[1440px] space-y-3 px-3 py-4 md:space-y-4 md:px-6 md:py-6">
      <SouqBreadcrumb items={crumbs} />
      <header className="souq-panel space-y-1 px-4 py-4 md:px-6 md:py-5">
        <h1 className="text-[22px] leading-[30px] font-bold text-(--souq-ink) md:text-[28px] md:leading-9">
          {index.active ? t("metaTitleDept", { name: index.active.name }) : t("title")}
        </h1>
        <p className="text-sm text-(--souq-muted)">{t("intro")}</p>
      </header>

      {index.departments.length > 1 ? (
        <nav aria-label={t("departments")}>
          <ul className="souq-rail-track -mx-3 flex gap-2 overflow-x-auto px-3 pb-1 md:mx-0 md:flex-wrap md:px-0">
            {[{ slug: null, name: t("all"), count: null as number | null }, ...index.departments].map((d) => {
              const active = (index.active?.slug ?? null) === d.slug;
              return (
                <li key={d.slug ?? "all"} className="shrink-0">
                  <Link
                    href={deptHref(d.slug)}
                    aria-current={active ? "page" : undefined}
                    className={`${chip} ${
                      active
                        ? "border-(--souq-brand) bg-(--souq-brand) text-white"
                        : "border-(--souq-line) bg-(--souq-panel) text-(--souq-ink) hover:border-(--souq-brand) hover:text-(--souq-brand)"
                    }`}
                  >
                    <span className="max-w-48 truncate">{d.name}</span>
                    {d.count != null ? (
                      <span className={`text-xs tabular-nums ${active ? "text-white/80" : "text-(--souq-muted)"}`}>{d.count}</span>
                    ) : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}

      <p className="text-sm text-(--souq-muted)">{t("count", { count: index.total })}</p>

      {index.items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-3 xl:grid-cols-5">
          {index.items.map((data) => (
            <li key={data.store.id}>
              <SouqStoreCard data={data} locale={locale} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="souq-panel px-4 py-10 text-center text-sm text-(--souq-muted)">{t("empty")}</p>
      )}
      <SouqPagination query={query} pageCount={index.pageCount} basePath={PATH} locale={locale} />

      <JsonLd
        data={[
          souqBreadcrumbJsonLd(crumbs),
          souqItemListJsonLd(index.items.map(({ store }) => souqStoreHref(locale, store.subdomain))),
        ]}
      />
    </main>
  );
}
