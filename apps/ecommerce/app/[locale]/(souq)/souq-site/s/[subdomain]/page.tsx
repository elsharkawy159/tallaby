import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery } from "@workspace/lib/souq";
import {
  getSouqCategoryTree,
  getSouqFacets,
  getSouqListing,
  getSouqStoreBySubdomain,
} from "@workspace/lib/souq/server";
import { storeLocalePrefix, storeUrl } from "@workspace/lib/storefront";
import { SouqListing } from "@/components/souq/souq-listing";
import { souqCategoryHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { souqFacetCategoryChips, souqStoreIntro, souqStoreTitle } from "@/lib/souq/souq-page.lib";

type Props = {
  params: Promise<{ subdomain: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ subdomain }, locale] = await Promise.all([params, pageLocale()]);
  const store = await getSouqStoreBySubdomain(subdomain);
  const robots = { index: false, follow: false };
  if (!store) return { title: { absolute: (await getTranslations("souq.notFound"))("metaTitle") }, robots };
  return {
    title: { absolute: souqStoreTitle(store.name, locale) },
    description: store.description ?? undefined,
    robots,
  };
}

export default async function SouqStorePage({ params, searchParams }: Props) {
  const [{ subdomain }, raw, locale] = await Promise.all([params, searchParams, pageLocale()]);
  const store = await getSouqStoreBySubdomain(subdomain);
  if (!store) notFound();
  // The page is the store: a store filter from the URL is ignored.
  const query = { ...parseSouqQuery(raw), stores: [] };
  const scope = { storeId: store.id };
  const [t, tree, listing, facets] = await Promise.all([
    getTranslations("souq"),
    getSouqCategoryTree(),
    getSouqListing(query, scope, locale),
    getSouqFacets(query, scope),
  ]);
  const chips = souqFacetCategoryChips(tree, facets.categories, locale);
  const visitHref = `${storeUrl(store.subdomain, store.customDomain)}${storeLocalePrefix(locale, store.defaultLocale)}`;
  const storeParam = new URLSearchParams({ store: store.subdomain }).toString();

  return (
    <main className="mx-auto w-full max-w-7xl space-y-5 px-4 py-6">
      <header className="overflow-hidden rounded-2xl border bg-background">
        {store.bannerUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- store banners come from many hosts
          <img src={store.bannerUrl} alt="" className="h-28 w-full bg-muted/40 object-cover sm:h-40 lg:h-52" />
        ) : (
          <div className="h-16 bg-primary/10 sm:h-24" aria-hidden />
        )}
        <div className="flex flex-wrap items-center gap-4 p-4">
          <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-background">
            {store.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- store logos come from many hosts
              <img src={store.logoUrl} alt={t("store.logo", { name: store.name })} className="size-full object-contain" />
            ) : (
              <span className="text-2xl font-bold text-primary">{store.name.trim().charAt(0)}</span>
            )}
          </span>
          <div className="min-w-0 flex-1 space-y-1">
            <h1 className="text-2xl font-bold break-words">{store.name}</h1>
            <p className="text-sm text-muted-foreground">
              {souqStoreIntro(
                { storeName: store.name, count: store.productCount, topCategories: chips.map((c) => c.label) },
                locale,
              )}
            </p>
          </div>
          <a
            href={visitHref}
            className="inline-flex h-10 w-full items-center justify-center rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 sm:w-auto"
          >
            {t("store.visit")}
          </a>
        </div>
      </header>

      {chips.length > 0 ? (
        <nav aria-label={t("store.categories")}>
          <ul className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
            {chips.map((chip) => (
              <li key={chip.id} className="shrink-0">
                <Link
                  href={`${souqCategoryHref(locale, chip.slug)}?${storeParam}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border bg-background px-4 text-sm transition hover:border-primary hover:text-primary"
                >
                  <span className="max-w-48 truncate">{chip.label}</span>
                  <span className="text-xs text-muted-foreground">{chip.count}</span>
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      ) : null}

      <SouqListing
        query={query}
        listing={listing}
        facets={facets}
        basePath={`/s/${encodeURIComponent(store.subdomain)}`}
        locale={locale}
        hideStoreFilter
      />
    </main>
  );
}
