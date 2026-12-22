import { Suspense } from "react";
import { cookies, headers } from "next/headers";
import { Link } from "@/i18n/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { Check, Gem, Minus, Receipt, Store } from "lucide-react";
import { and, db, eq, gte, orderItems, sellerWallet, sellers, sql } from "@workspace/db";
import { getAiCreditStatus } from "@workspace/lib/billing/credits";
import { getClientCountry } from "@workspace/lib/http/client-ip";
import { PRICE_CURRENCY_COOKIE, resolveCurrency } from "@/lib/billing/price-currency.lib";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { FEE_TRIAL_DAYS, STANDARD_FEE_MIN_PIASTRES } from "@workspace/lib/orders";
import { getPlanLimits, resolvePlanId, type PlanFeatures } from "@workspace/lib/plans";
import { getFeeTrialStatus, type FeeTrialStatus } from "@workspace/lib/sellers";
import { PageContainer, PageHeader, Row, Rows, SectionCard, SellerButton, Tag } from "@/components/seller-ui";
import { formatDate, formatMoney, moneyDir } from "@/lib/i18n/format";
import { loadOrderLock, requireSeller } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { getStoreWalletBalance } from "../../wallet/store-wallet.server";
import { SignupPixelData } from "../../_components/signup-pixel.data";
import { PageSkeleton } from "../../_components/page.skeletons";
import { PlanLive, type PlanLiveProps } from "./plan-live.client";

export const instant = true;

const FEATURES: (keyof PlanFeatures)[] = ["customDomain", "ai", "advancedSettings", "removeTallabyBadge"];

type SearchParams = { welcome?: string | string[]; signup?: string | string[] };

/**
 * Plan & usage (PLAN.md §7.3, P3-05). Everyone is on Free for now; limits come
 * from the plans module (@workspace/lib/plans). No prices until paid plans exist.
 * Money page: streamed, never cached (rule 8).
 */
export default function PlanPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense fallback={<PageSkeleton narrow rows={4} />}>
      <PlanContent searchParams={searchParams} />
    </Suspense>
  );
}

async function PlanContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const { welcome, signup } = await searchParams;
  if ((await loadBillingState()).billingLive) {
    return (
      <>
        <LivePlanPage />
        {/* Signup from tallaby.com's Pro button lands here (/settings/plan?welcome=1&signup=…), not on home. */}
        {welcome === "1" && signup && (
          <Suspense fallback={null}>
            <SignupPixelData signup={signup} />
          </Suspense>
        )}
      </>
    );
  }
  const [seller, { stores, maxStores }, t] = await Promise.all([
    requireSeller(),
    getSellerStores(),
    getTranslations("planUsage"),
  ]);
  const [trial, locale] = await Promise.all([loadFeeTrial(seller.sellerId), getLocale()]);
  const planId = resolvePlanId(seller.plan);
  const limits = getPlanLimits(planId);
  const used = stores.length;

  return (
    <PageContainer narrow>
      <PageHeader title={t("title")} description={t("description")} />

      <SectionCard
        id="plan"
        icon={Gem}
        title={
          <>
            {t("currentPlan")}
            <Tag tone="info">{t(`plans.${planId}`)}</Tag>
          </>
        }
        description={t("currentPlanDescription")}
      >
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between text-[13.5px]">
            <span className="flex items-center gap-2 font-bold text-(--s-text)">
              <Store className="size-4 text-(--s-subtle)" aria-hidden />
              {t("stores")}
            </span>
            <span className="text-(--s-muted) tabular-nums">{t("storesUsage", { count: used, max: maxStores })}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-(--s-fill)" aria-hidden>
            <div className="h-full rounded-full bg-(--s-primary)" style={{ width: `${Math.min(100, (used / Math.max(maxStores, 1)) * 100)}%` }} />
          </div>
          {used >= maxStores && <p className="text-xs text-(--s-subtle)">{t("storesFull")}</p>}
        </div>

        <Rows>
          {FEATURES.map((feature) => {
            const included = limits[feature];
            return (
              <Row
                key={feature}
                start={
                  included ? (
                    <Check className="size-4 shrink-0 text-success" aria-hidden />
                  ) : (
                    <Minus className="size-4 shrink-0 text-(--s-subtle)" aria-hidden />
                  )
                }
                title={<span className="font-semibold">{t(`features.${feature}`)}</span>}
                end={<Tag tone={included ? "success" : "muted"}>{included ? t("included") : t("notOnPlan")}</Tag>}
              />
            );
          })}
        </Rows>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] bg-(--s-tint) px-3.5 py-3 text-[13px] text-(--s-muted)">
          <span>{t("upgradesSoon")}</span>
          <SellerButton asChild variant="mini" size="xs">
            <Link href="/stores">{t("manageStores")}</Link>
          </SellerButton>
        </div>
      </SectionCard>

      {/* The seller's real cost today (PLAN.md §13): the per-order fee and the free trial. */}
      <SectionCard
        id="fees"
        icon={Receipt}
        title={t("fees")}
        description={t("feesDescription")}
        action={
          <SellerButton asChild variant="mini" size="xs">
            <Link href="/wallet">{t("viewWallet")}</Link>
          </SellerButton>
        }
      >
        <Rows>
          <Row
            title={<span className="font-semibold">{t("feeLine")}</span>}
            end={
              <bdi dir={moneyDir(locale)} className="font-montserrat text-sm font-bold text-(--s-ink) tabular-nums">
                {formatMoney(STANDARD_FEE_MIN_PIASTRES / 100, locale)}
              </bdi>
            }
          />
          {trial.state !== "none" && (
            <Row
              description={
                trial.state === "active"
                  ? t("trialActive", { days: trial.daysLeft, date: formatDate(trial.endsAt, locale) })
                  : trial.state === "ended"
                    ? t("trialEnded", { date: formatDate(trial.endsAt, locale) })
                    : t("trialNotStarted", { days: FEE_TRIAL_DAYS })
              }
            />
          )}
        </Rows>
      </SectionCard>
    </PageContainer>
  );
}

/** The start of the last 30 days, for the order count (a helper, since it reads the clock). */
function last30DaysStart(): string {
  return new Date(Date.now() - 30 * 86_400_000).toISOString();
}

/**
 * The currency plan prices show in: the shared `tl_currency` cookie (the page's
 * picker and tallaby.com's switcher write it), else the request country, else USD.
 * Display only; the wallet is always debited in USD.
 */
async function loadPriceCurrency() {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  return resolveCurrency({
    cookie: cookieStore.get(PRICE_CURRENCY_COOKIE)?.value,
    country: getClientCountry(headerStore) ?? headerStore.get("cf-ipcountry"),
  });
}

/**
 * How far below zero a plan charge may take the wallet, in US cents: the
 * wallet's `negative_limit`, NULL (or no wallet row yet) = 0, the rule
 * `postStoreWalletEntry` enforces with `enforceNegativeLimit` (D21). Display
 * only; the charge itself is checked again in the database.
 */
async function loadOverdraftCents(sellerId: string): Promise<number> {
  const [row] = await db.select({ limit: sellerWallet.negativeLimit }).from(sellerWallet).where(eq(sellerWallet.sellerId, sellerId));
  const limit = row?.limit == null ? 0 : Number(row.limit);
  return Number.isFinite(limit) && limit > 0 ? Math.round(limit * 100) : 0;
}

const FREE_PLAN_STATE: PlanLiveProps["planState"] = {
  plan: "free",
  planInterval: "monthly",
  planExpiresAt: null,
  planGraceUntil: null,
  planCancelAtPeriodEnd: false,
  planAdminGranted: false,
  planNext: null,
  planNextInterval: null,
};

/** Plan & usage once the new pricing is live (ROADMAP.md F-55e; Basic, yearly billing, local prices). */
async function LivePlanPage() {
  const seller = await requireSeller();
  const since = last30DaysStart();
  // A seller who isn't activated doesn't see order numbers (ROADMAP.md F-68), so this one isn't even read.
  const { ordersLocked: locked } = await loadOrderLock(seller.sellerId);
  const [[row], credits, wallet, orderCount, currency, overdraftCents] = await Promise.all([
    db
      .select({
        plan: sellers.plan,
        planInterval: sellers.planInterval,
        planExpiresAt: sellers.planExpiresAt,
        planGraceUntil: sellers.planGraceUntil,
        planCancelAtPeriodEnd: sellers.planCancelAtPeriodEnd,
        planAdminGranted: sellers.planAdminGranted,
        planNext: sellers.planNext,
        planNextInterval: sellers.planNextInterval,
      })
      .from(sellers)
      .where(eq(sellers.id, seller.sellerId)),
    getAiCreditStatus(seller.sellerId),
    getStoreWalletBalance(seller.sellerId),
    locked
      ? null
      : db
          .select({ count: sql<number>`count(DISTINCT ${orderItems.orderId})::int` })
          .from(orderItems)
          .where(and(eq(orderItems.sellerId, seller.sellerId), gte(orderItems.createdAt, since)))
          .then(([result]) => result?.count ?? 0),
    loadPriceCurrency(),
    loadOverdraftCents(seller.sellerId),
  ]);
  return (
    <PlanLive
      planState={row ?? FREE_PLAN_STATE}
      currency={currency}
      credits={credits}
      walletBalance={wallet?.balance ?? 0}
      overdraftCents={overdraftCents}
      ordersLast30Days={orderCount}
    />
  );
}

async function loadFeeTrial(sellerId: string): Promise<FeeTrialStatus> {
  const [row] = await db
    .select({
      feeTrialEligible: sellers.feeTrialEligible,
      feeTrialStartedAt: sellers.feeTrialStartedAt,
      feeTrialEndsAt: sellers.feeTrialEndsAt,
    })
    .from(sellers)
    .where(eq(sellers.id, sellerId))
    .limit(1);
  return row ? getFeeTrialStatus(row) : { state: "none" };
}
