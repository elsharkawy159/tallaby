import { getTranslations } from "next-intl/server";
import { Tags } from "lucide-react";
import { cn, getPublicUrl } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { storeBrandHref, storeBrandName } from "@/lib/store-site/store-brands.lib";
import type { StorefrontBrand } from "@/lib/store-site/store-data.server";
import s from "../storefront.module.css";

/**
 * The store's brands page at /brands (owner, 2026-12-02): every brand of the
 * store with products it shows (`getStorefrontBrands`), its logo or initial,
 * its name in the page language and its product count, each opening the
 * catalog filtered by it (`/products?brand=<id>`). Drawn inside the
 * published site's header and footer, like /products.
 */
export async function StoreBrandsPage({ brands, locale, storeDefault }: { brands: StorefrontBrand[]; locale: string; storeDefault?: string }) {
  const [t, tStores] = await Promise.all([getTranslations("storefront"), getTranslations("pages.stores")]);

  return (
    <div className={cn(s.wrap, "py-10 md:py-14")}>
      <h1 className={cn(s.sectionTitle, "mb-6")}>{t("brandsHeading")}</h1>
      {brands.length === 0 ? (
        <div className="flex flex-col items-center rounded-3xl bg-(--sf-shelf) px-6 py-16 text-center">
          <Tags className="mb-3 size-10 text-(--sf-muted)" aria-hidden />
          <p className="text-(--sf-muted)">{t("brandsEmpty")}</p>
          <Link
            href="/products"
            className="mt-4 inline-flex h-10 items-center rounded-full border border-(--sf-line) bg-(--sf-paper) px-5 text-sm font-medium text-(--sf-ink) transition-colors hover:border-(--sf-brand) hover:text-(--sf-brand) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) motion-reduce:transition-none"
          >
            {t("allProducts")}
          </Link>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:gap-5 lg:grid-cols-4 xl:grid-cols-5">
          {brands.map((brand) => {
            const name = storeBrandName(brand, locale, storeDefault);
            const logo = brand.logoUrl ? getPublicUrl(brand.logoUrl, "sellers") || null : null;
            return (
              <li key={brand.id}>
                <Link
                  href={storeBrandHref(brand.id)}
                  className="group flex h-full flex-col items-center gap-3 rounded-2xl border border-(--sf-line) bg-(--sf-paper) p-4 text-center transition-colors hover:border-(--sf-brand) focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-(--sf-brand) motion-reduce:transition-none"
                >
                  <span className="grid aspect-[3/2] w-full place-items-center overflow-hidden rounded-xl bg-(--sf-shelf)">
                    {logo ? (
                      // eslint-disable-next-line @next/next/no-img-element -- seller logos of any shape, drawn as they are
                      <img src={logo} alt="" loading="lazy" decoding="async" className="max-h-[70%] max-w-[80%] object-contain" />
                    ) : (
                      <span aria-hidden className="text-3xl font-bold text-(--sf-brand)">
                        {name.charAt(0)}
                      </span>
                    )}
                  </span>
                  <span className="line-clamp-2 text-sm font-semibold text-(--sf-ink) group-hover:text-(--sf-brand)">{name}</span>
                  <span className="text-xs text-(--sf-muted) tabular-nums">{tStores("resultsCount", { count: brand.productCount })}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
