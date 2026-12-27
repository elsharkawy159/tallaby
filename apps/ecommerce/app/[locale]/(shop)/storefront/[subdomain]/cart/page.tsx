import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { generateNoIndexMetadata } from "@/lib/metadata";
import { resolveStorefront } from "@/lib/storefront.server";
import { RestoreCart } from "../_components/restore-cart.client";
import { StorefrontCart } from "../_components/storefront-cart.client";
import s from "../storefront.module.css";

export const metadata: Metadata = generateNoIndexMetadata();

type StorefrontCartPageProps = {
  params: Promise<{ locale: string; subdomain: string }>;
  searchParams: Promise<{ restore?: string | string[] }>;
};

export default async function StorefrontCartPage({ params, searchParams }: StorefrontCartPageProps) {
  const [{ subdomain }, { restore }] = await Promise.all([params, searchParams]);
  const [store, t] = await Promise.all([
    resolveStorefront(subdomain),
    getTranslations("storefront"),
  ]);

  const cart = <StorefrontCart storeName={store.displayName} minOrder={store.minOrder} />;

  return (
    <div className={s.wrap}>
      <div className="mx-auto max-w-2xl py-10 md:py-14">
        <h1 className={cn(s.sectionTitle, "mb-4")}>{t("cartTitle")}</h1>
        {/* From a cart reminder (F-158): the products come back on this device too. */}
        {typeof restore === "string" ? <RestoreCart token={restore}>{cart}</RestoreCart> : cart}
      </div>
    </div>
  );
}
