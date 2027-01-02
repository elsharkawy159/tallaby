import { cache } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { UserPlus } from "lucide-react";
import { effectivePlanId } from "@workspace/lib/billing";
import { hasFeature } from "@workspace/lib/plans";
import { affiliateLink } from "@workspace/lib/store-affiliates";
import { listStoreAffiliates } from "@workspace/lib/store-affiliates/server";
import { storeUrl } from "@workspace/lib/storefront";
import { affiliateOrigin } from "@workspace/lib/storefront/platform-hosts";
import { findActiveCustomDomainForSubdomain } from "@workspace/lib/storefront/server";
import { MiniStats } from "@/app/[locale]/(main)/orders/orders-ui";
import { PlanGate } from "@/components/dashboard/plan-gate.client";
import { MoneyText } from "@/components/money";
import { EmptyState, Note, SectionCard, SellerCard } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { loadSeller } from "@/lib/auth/require-seller.server";
import { formatMoneyMarked, formatNumber, moneyUnitText } from "@/lib/i18n/format";
import { loadStoreMoney } from "@/lib/stores/account-money.server";
import { loadStorePageAccessFor } from "@/lib/stores/store-page.server";
import { sampleAffiliates } from "./affiliate-samples.lib";
import { AddAffiliateButton, AffiliateList, CopyButton } from "./affiliates.client";

type Params = Promise<{ storeId: string }>;

/** The store and who is looking, for the button and the list (once per request). */
const loadPage = cache(async (storeId: string) => {
  // The session seller's store, or a shared one for marketing.view (F-09d), or a 404 (rule 5).
  const { actor, seller, store } = await loadStorePageAccessFor(storeId, "marketing.view");
  const [account, money] = await Promise.all([loadSeller(seller.sellerId), loadStoreMoney(seller.sellerId)]);
  const active = store.status === "active";
  return {
    store,
    sellerId: seller.sellerId,
    currency: money[store.id]?.currency ?? "EGP",
    inPlan: Boolean(account && hasFeature(effectivePlanId(account), "affiliates")),
    isOwner: actor.kind === "owner",
    can: {
      add: active && actor.permissions.includes("marketing.add"),
      edit: active && actor.permissions.includes("marketing.edit"),
      delete: active && actor.permissions.includes("marketing.delete"),
    },
  };
});

export async function AddAffiliateData({ params }: { params: Params }) {
  const [{ store, currency, inPlan, can }, locale] = await Promise.all([loadPage((await params).storeId), getLocale()]);
  return inPlan && can.add ? <AddAffiliateButton storeId={store.id} unit={moneyUnitText(locale, { currency })} /> : null;
}

export async function AffiliatesData({ params }: { params: Params }) {
  const { store, sellerId, currency, inPlan, isOwner, can } = await loadPage((await params).storeId);
  const [t, locale, domain, own] = await Promise.all([
    getTranslations("affiliates"),
    getLocale(),
    findActiveCustomDomainForSubdomain(store.subdomain),
    listStoreAffiliates({ sellerId, storeId: store.id }),
  ]);
  const origin = storeUrl(store.subdomain, domain);
  const portal = affiliateOrigin();
  // Nothing to manage on a plan without affiliates: the page shows with examples, behind the pop-up.
  const gated = !inPlan && own.length === 0;
  const affiliates = gated ? sampleAffiliates((n) => t("example", { n }), currency) : own;

  if (affiliates.length === 0) {
    return (
      <SellerCard>
        <EmptyState
          icon={UserPlus}
          title={t("emptyTitle")}
          description={t("emptyDescription")}
        />
      </SellerCard>
    );
  }

  const inStoreCurrency = affiliates.flatMap((a) => a.money.filter((m) => m.currency === currency));
  const sum = (key: "earned" | "owed") => inStoreCurrency.reduce((total, m) => total + (key === "owed" ? Math.max(m.owed, 0) : m[key]), 0);
  const money = (piastres: number) => <MoneyText locale={locale}>{formatMoneyMarked(piastres / 100, locale, { currency })}</MoneyText>;

  const page = (
    <>
      {!inPlan && !gated && (
        <Note tone="amber">
          {t("plan.paused")} {isOwner && <Link href="/settings/plan">{t("plan.cta")}</Link>}
        </Note>
      )}
      <MiniStats
        items={[
          { label: t("clicks"), value: formatNumber(affiliates.reduce((n, a) => n + a.clicks, 0), locale) },
          { label: t("orders"), value: formatNumber(affiliates.reduce((n, a) => n + a.orders, 0), locale) },
          { label: t("owed"), value: money(sum("owed")) },
        ]}
      />
      <Note tone="info">
        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="min-w-0 flex-1 basis-64">
            {t.rich("portal", {
              link: () => (
                <a href={portal} target="_blank" rel="noopener" dir="ltr">
                  {new URL(portal).host}
                </a>
              ),
            })}
          </span>
          <CopyButton text={portal} label={t("copyPortal")} />
        </span>
      </Note>
      <SectionCard title={t("list")} description={t("listDescription")}>
        <AffiliateList
          storeId={store.id}
          unit={moneyUnitText(locale, { currency })}
          can={can}
          rows={affiliates.map((affiliate) => ({ ...affiliate, link: affiliateLink(origin, affiliate.code) }))}
        />
      </SectionCard>
    </>
  );
  return gated ? (
    <PlanGate feature="affiliates" isOwner={isOwner} examples>
      <div className="flex flex-col gap-(--s-gap-page)">{page}</div>
    </PlanGate>
  ) : (
    page
  );
}
