import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { generateNoIndexMetadata } from "@/lib/metadata";
import { resolveStorefront } from "@/lib/storefront.server";
import { RestoreCart } from "../_components/restore-cart.client";
import { StorefrontCart } from "../_components/storefront-cart.client";
import { StoreTemplatePage } from "../_components/store-site";
import { getStorefrontSite } from "@/lib/store-site/preview.server";
import s from "../storefront.module.css";

export const metadata: Metadata = generateNoIndexMetadata();

type StorefrontCartPageProps = {
  params: Promise<{ locale: string; subdomain: string }>;
  searchParams: Promise<{ restore?: string | string[] }>;
};

export default async function StorefrontCartPage({ params, searchParams }: StorefrontCartPageProps) {
  const [{ locale, subdomain }, { restore }] = await Promise.all([params, searchParams]);
  const [store, t] = await Promise.all([
    resolveStorefront(subdomain),
    getTranslations("storefront"),
  ]);

  const lines = <StorefrontCart storeName={store.displayName} minOrder={store.minOrder} />;
  // From a cart reminder (F-158): the products come back on this device too.
  const cart = typeof restore === "string" ? <RestoreCart token={restore}>{lines}</RestoreCart> : lines;
  const { site } = await getStorefrontSite(store.id, store.storeId, store.subdomain);
  const page = await StoreTemplatePage({ store, site, locale, kind: "cart", path: "/cart", part: cart, info: { title: t("cartTitle") } });
  if (page) return page;

  return (
    <div className={s.wrap}>
      <div className="mx-auto max-w-2xl py-10 md:py-14">
        <h1 className={cn(s.sectionTitle, "mb-4")}>{t("cartTitle")}</h1>
        {cart}
      </div>
    </div>
  );
}
