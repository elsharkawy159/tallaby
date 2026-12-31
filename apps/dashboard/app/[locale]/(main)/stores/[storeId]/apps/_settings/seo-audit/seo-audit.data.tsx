import { CircleAlert, CircleCheck, Package, Store } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { getApp } from "@workspace/apps";
import { parseStoreSeo } from "@workspace/lib/stores";
import type { StoreRow } from "@workspace/lib/stores/server";
import { EmptyState, Note, Row, Rows, SectionCard, SellerButton, StatusBadge } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { SEO_AUDIT_MAX_PRODUCTS, auditProducts, auditStore } from "@/lib/seo-audit/seo-audit.lib";
import { loadSeoAuditProducts } from "@/lib/seo-audit/seo-audit.query";
import { loadOrderLock } from "@/lib/auth/require-seller.server";
import { isStoreSiteLive } from "@/lib/products/product-view-url.lib";
import { appHomeHref } from "../../app-home.lib";

/** Apps › SEO audit (ROADMAP.md F-211): checked each time it opens; nothing is saved. */
export async function SeoAuditScreen({ store, staff }: { store: StoreRow; staff: boolean }) {
  const [t, products, lock] = await Promise.all([
    getTranslations("seoAudit"),
    loadSeoAuditProducts(store, staff ? "staff" : "owner"),
    loadOrderLock(store.sellerId),
  ]);
  const seo = parseStoreSeo(store.seo);
  const checks = auditStore(store.id, {
    live: isStoreSiteLive(store),
    billingOffline: lock.storeOffline,
    searchConsoleHref: appHomeHref(store.id, getApp("google_search_console")!)!,
    indexing: seo.indexing,
    hasProducts: products.length > 0,
    ownDescription: seo.description || store.description,
    searchConsole: Boolean(seo.googleSiteVerification),
  });
  const { groups, healthy } = auditProducts(products);

  return (
    <>
      <SectionCard icon={Store} title={t("store")}>
        <Rows>
          {checks.map(({ check, ok, href }) => (
            <Row
              key={check}
              start={ok ? <CircleCheck aria-hidden className="size-5 shrink-0 text-success" /> : <CircleAlert aria-hidden className="size-5 shrink-0 text-accent-ink" />}
              title={t(`checks.${check}.title`)}
              description={ok ? t("good") : t(`checks.${check}.fix`)}
              end={
                !ok && (
                  <SellerButton asChild variant="outline" size="sm">
                    <Link href={href}>{t("fix")}</Link>
                  </SellerButton>
                )
              }
            />
          ))}
        </Rows>
      </SectionCard>

      <SectionCard icon={Package} title={t("products")} description={products.length ? t("healthy", { healthy, total: products.length }) : undefined}>
        {products.length === SEO_AUDIT_MAX_PRODUCTS && <Note>{t("newestOnly", { count: SEO_AUDIT_MAX_PRODUCTS })}</Note>}
        {!products.length ? (
          <EmptyState icon={Package} title={t("noProducts")} />
        ) : !groups.length ? (
          <Note tone="success" icon={CircleCheck}>{t("allGood")}</Note>
        ) : (
          groups.map(({ issue, count, products: found }) => (
            <details key={issue} className="group rounded-(--s-r-row) border border-(--s-line)">
              <summary className="flex min-h-11 cursor-pointer items-center gap-3 px-3.5 py-2.5">
                <span className="min-w-0 flex-1">
                  <b className="block text-sm font-bold text-(--s-text)">{t(`issues.${issue}.title`)}</b>
                  <small className="block text-xs text-(--s-subtle)">{t(`issues.${issue}.fix`)}</small>
                </span>
                <StatusBadge tone="warning">{t("count", { count })}</StatusBadge>
              </summary>
              <Rows className="rounded-t-none border-x-0 border-b-0">
                {found.map((product) => (
                  <Row
                    key={product.id}
                    title={product.title || t("unnamed")}
                    end={
                      <SellerButton asChild variant="outline" size="sm">
                        <Link href={`/stores/${store.id}/products/${product.id}/edit`} aria-label={t("editProduct", { name: product.title || t("unnamed") })}>{t("edit")}</Link>
                      </SellerButton>
                    }
                  />
                ))}
              </Rows>
              {count > found.length && <p className="px-3.5 py-2.5 text-xs text-(--s-subtle)">{t("more", { count: count - found.length })}</p>}
            </details>
          ))
        )}
      </SectionCard>
    </>
  );
}
