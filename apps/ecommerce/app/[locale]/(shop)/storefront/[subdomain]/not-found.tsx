import { unstable_rethrow } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import { getRequestStoreSubdomain, getStorefrontBySubdomain } from "@/lib/storefront.server";
import { StoreTemplatePage } from "./_components/store-site";

/** The theme's own 404 page (F-148). A failed read must never turn a 404 into an error: the page below shows. */
async function themedNotFound(title: string, description: string) {
  try {
    const subdomain = await getRequestStoreSubdomain();
    const store = subdomain ? await getStorefrontBySubdomain(subdomain) : null;
    if (!store) return null;
    const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
    return await StoreTemplatePage({ store, site, locale: await getLocale(), kind: "not-found", path: "/", info: { title, description } });
  } catch (error) {
    unstable_rethrow(error);
    console.error("The theme's 404 page failed to draw:", error);
    return null;
  }
}

/**
 * A page this store doesn't have. The shopper stays on the store (owner,
 * 2026-11-03); "/" is its home in this language (the link follows the store's
 * default language).
 */
export default async function StorePageNotFound() {
  const t = await getTranslations("storefront");
  const themed = await themedNotFound(t("pageNotFoundTitle"), t("pageNotFoundBody"));
  if (themed) return themed;

  return (
    <section className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-20 text-center">
      <h1 className="text-2xl font-bold md:text-3xl">{t("pageNotFoundTitle")}</h1>
      <p className="mt-2 opacity-80">{t("pageNotFoundBody")}</p>
      <Link
        href="/"
        className="mt-8 inline-flex h-11 items-center rounded-full bg-primary px-6 font-semibold text-primary-foreground"
      >
        {t("pageNotFoundCta")}
      </Link>
    </section>
  );
}
