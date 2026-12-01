import type { Metadata } from "next";
import Link from "next/link";
import { ShoppingBagIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { parseSouqQuery, souqCategoryLinkTarget, souqDescendantIds, type SouqCategoryNode } from "@workspace/lib/souq";
import { getSouqCategoryTree, getSouqListing, getSouqStores, type SouqStore } from "@workspace/lib/souq/server";
import { SouqImage } from "@/components/souq/souq-image.client";
import { SouqRail } from "@/components/souq/souq-rail";
import { souqImageSrc, SOUQ_IMAGE_SIZES } from "@/lib/souq/souq-image.lib";
import { souqCategoryName } from "@/lib/souq/souq-departments.lib";
import { souqCategoryHref, souqHref, souqStoreHref, type SouqLocale } from "@/lib/souq/souq-links.lib";
import { isSouqIndexable } from "@/lib/souq/souq-indexable.server";
import { souqPageMetadata } from "@/lib/souq/souq-seo.lib";
import { souqOrganizationJsonLd, souqWebsiteJsonLd } from "@/lib/souq/souq-jsonld.lib";
import { souqSocialMetadata } from "@/lib/souq/souq-meta.lib";
import { JsonLd } from "@/components/seo/json-ld";

const RAIL_SIZE = 12;
const FEATURED_STORES = 8;
const DEPARTMENT_RAILS = 4;

async function pageLocale(): Promise<SouqLocale> {
  return (await getLocale()) === "en" ? "en" : "ar";
}

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale, indexable] = await Promise.all([getTranslations("souq.home"), pageLocale(), isSouqIndexable()]);
  const seo = souqPageMetadata({ indexable, kind: "home", locale, path: "/" });
  const title = t("metaTitle");
  const description = t("metaDescription");
  return {
    title: { absolute: title },
    description,
    ...seo,
    // No Souq share image exists yet: the home card has none (a small card).
    ...souqSocialMetadata({ locale, url: seo.alternates.canonical, title, description }),
  };
}

export default async function SouqHomePage() {
  const locale = await pageLocale();
  const base = parseSouqQuery({});
  const [t, tree, deals, newest, best, stores] = await Promise.all([
    getTranslations("souq"),
    getSouqCategoryTree(),
    getSouqListing(base, { dealsOnly: true }, locale),
    getSouqListing({ ...base, sort: "newest" }, {}, locale),
    getSouqListing({ ...base, sort: "best_selling" }, {}, locale),
    getSouqStores(),
  ]);
  // Roots arrive biggest first, so these are the top departments.
  const topDepartments = tree.slice(0, DEPARTMENT_RAILS);
  const departmentListings = await Promise.all(
    topDepartments.map((root) => getSouqListing(base, { categoryIds: souqDescendantIds(root) }, locale)),
  );

  return (
    <main className="mx-auto w-full max-w-7xl space-y-10 px-4 py-6 md:py-8">
      <JsonLd data={[souqWebsiteJsonLd(locale), souqOrganizationJsonLd(locale)]} />
      <h1 className="sr-only">{t("home.heading")}</h1>

      {deals.items.length > 0 ? (
        <div className="rounded-2xl bg-primary/5 px-4 py-5">
          <SouqRail
            title={t("home.dealsStrip")}
            href={souqHref(locale, "/deals")}
            cards={deals.items.slice(0, RAIL_SIZE)}
            locale={locale}
            eager
          />
        </div>
      ) : null}

      {tree.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t("home.departments")}</h2>
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {tree.map((root) => (
              <li key={root.id} className="min-w-0">
                <DepartmentTile node={root} locale={locale} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* The strip shows the first deals; this rail carries the rest of the first page. */}
      <SouqRail title={t("home.deals")} href={souqHref(locale, "/deals")} cards={deals.items.slice(RAIL_SIZE)} locale={locale} />
      <SouqRail
        title={t("home.newArrivals")}
        href={null}
        cards={newest.items.slice(0, RAIL_SIZE)}
        locale={locale}
        eager={deals.items.length === 0}
      />
      <SouqRail
        title={t("home.bestSellers")}
        href={null}
        cards={best.items.slice(0, RAIL_SIZE)}
        locale={locale}
      />

      {stores.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold">{t("home.featuredStores")}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {stores.slice(0, FEATURED_STORES).map((store) => (
              <li key={store.id} className="min-w-0">
                <StoreTile store={store} locale={locale} countLabel={t("listing.count", { count: store.productCount })} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {topDepartments.map((root, i) => (
        <SouqRail
          key={root.id}
          title={souqCategoryName(root, locale)}
          href={souqCategoryHref(locale, souqCategoryLinkTarget(root).slug)}
          cards={departmentListings[i]?.items.slice(0, RAIL_SIZE) ?? []}
          locale={locale}
        />
      ))}
    </main>
  );
}

function DepartmentTile({ node, locale }: { node: SouqCategoryNode; locale: SouqLocale }) {
  const name = souqCategoryName(node, locale);
  const image = souqImageSrc(node.imageUrl, "categories");
  return (
    <Link
      href={souqCategoryHref(locale, souqCategoryLinkTarget(node).slug)}
      className="group flex h-full flex-col overflow-hidden rounded-xl border bg-background transition hover:border-primary"
    >
      <div className={`relative flex items-center justify-center bg-muted/40 p-2 ${image ? "aspect-square" : "h-16"}`}>
        {image ? (
          <SouqImage image={image} alt="" sizes={SOUQ_IMAGE_SIZES.tile} className="object-contain p-2" />
        ) : (
          <ShoppingBagIcon aria-hidden className="size-7 text-primary/60" />
        )}
      </div>
      <span className="flex flex-1 items-center justify-center px-2 py-2">
        <span className="line-clamp-2 break-words text-center text-xs font-medium sm:text-sm">{name}</span>
      </span>
    </Link>
  );
}

function StoreTile({ store, locale, countLabel }: { store: SouqStore; locale: SouqLocale; countLabel: string }) {
  const logo = souqImageSrc(store.logoUrl, "sellers");
  return (
    <Link
      href={souqStoreHref(locale, store.subdomain)}
      className="flex h-full items-center gap-3 rounded-xl border bg-background p-3 transition hover:border-primary"
    >
      <span className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted/40">
        {logo ? (
          <SouqImage image={logo} alt="" sizes={SOUQ_IMAGE_SIZES.logo} className="object-contain" />
        ) : (
          <span className="text-lg font-bold text-primary">{store.name.trim().charAt(0)}</span>
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-semibold">{store.name}</span>
        <span className="block text-xs text-muted-foreground">{countLabel}</span>
      </span>
    </Link>
  );
}
