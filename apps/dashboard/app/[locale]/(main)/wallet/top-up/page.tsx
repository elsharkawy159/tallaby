import { Suspense } from "react";
import { Link, redirect } from "@/i18n/navigation";
import { Skeleton } from "@workspace/ui/components/skeleton";
import { CheckCircle2, Clock, LockKeyhole, XCircle } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { PLAN_NAMES } from "@workspace/lib/plans";
import { getStoreTopUp, reconcilePaymobTopUp } from "@workspace/lib/store-wallet/server";
import { IconTile, PageContainer, SellerButton, SellerCard } from "@/components/seller-ui";
import { PaymentMethodLogos, topUpLogos } from "@/components/payments/payment-method-logos";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { walletMoney } from "../store-wallet.lib";
import { TOP_UP_RETURN_PARAM, safeTopUpReturnPath } from "@/lib/wallet/top-up-return.lib";
import { loadSetupNextStep } from "../../_components/setup-next-step.server";
import { TopUpAutoRefresh } from "./auto-refresh.client";

export const instant = true;

type SearchParams = { topUp?: string | string[]; [TOP_UP_RETURN_PARAM]?: string | string[] };

/**
 * Kashier or Paymob sends the seller back here (PLAN.md P6-09). The status shown is the
 * stored one, set only by the signed webhook or, for Paymob, by asking Paymob's
 * API directly (reconcilePaymobTopUp); the redirect's query string is never trusted. A money page: the result streams in, never cached (rule 8).
 * After a top-up that went through, the main button goes back to the page the
 * seller came from (`from`, checked again here), else to the next open setup
 * step, else Home (F-145g). Navigation only.
 */
export default function TopUpReturnPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <Suspense
      fallback={
        <PageContainer className="max-w-[480px]">
          <Skeleton className="h-[340px] rounded-(--s-r-card)" />
        </PageContainer>
      }
    >
      <TopUpReturnContent searchParams={searchParams} />
    </Suspense>
  );
}

async function TopUpReturnContent({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [query, seller] = await Promise.all([searchParams, requireSeller().catch((error) => error)]);
  const { topUp } = query;
  if (isAccessError(seller)) redirect({ href: seller.code === "no_seller" ? "/signup" : "/login", locale: await getLocale() });
  if (seller instanceof Error) throw seller;

  let row = typeof topUp === "string" ? await getStoreTopUp(seller.sellerId, topUp) : null;
  if (!row) redirect({ href: "/wallet", locale: await getLocale() });
  // Paymob's callback can arrive after the seller is back (or get lost): ask Paymob directly,
  // server to server, and settle it the same idempotent way. Only this seller's own top-up.
  if (row.provider === "paymob" && row.status !== "succeeded" && row.status !== "cancelled") {
    const outcome = await reconcilePaymobTopUp(row.id);
    if (outcome !== "not_paid" && outcome !== "skipped" && outcome !== "not_configured" && outcome !== "error") {
      row = (await getStoreTopUp(seller.sellerId, row.id)) ?? row;
    }
  }

  const state = row.status === "succeeded" ? "succeeded" : row.status === "failed" || row.status === "cancelled" ? "failed" : "processing";
  const back = safeTopUpReturnPath(query[TOP_UP_RETURN_PARAM]);
  const from = state === "succeeded" ? back : null;
  const [t, tPanel, tHeader, tSteps, locale, nextStep] = await Promise.all([
    getTranslations("storeWallet.topUp"),
    getTranslations("storeWallet.manualTopUp.panel"),
    getTranslations("header"),
    getTranslations("home.setup.tasks"),
    getLocale(),
    state === "succeeded" && !from ? loadSetupNextStep(seller.sellerId).catch(() => null) : null,
  ]);
  // Where the main button goes once the money is in.
  const onward =
    state !== "succeeded"
      ? null
      : from
        ? { href: from, label: t("backToPage") }
        : nextStep && !nextStep.done
          ? { href: nextStep.href, label: tHeader("nextStep", { step: tSteps(`${nextStep.key}.title`) }) }
          : { href: "/", label: t("goHome") };
  // What the wallet gets: the EGP paid (no tax, owner 2026-12-22).
  const creditText = walletMoney(Number(row.amount), "EGP", locale);
  // A payment for a plan (F-161): the plan started with it, or the money is in the wallet.
  const result = !row.plan
    ? (`result.${state}` as const)
    : state === "succeeded" && row.plan.result !== "started"
      ? ("planResult.notStarted" as const)
      : (`planResult.${state}` as const);
  const resultValues = { amount: creditText, plan: PLAN_NAMES[row.plan?.plan ?? "basic"] };

  return (
    <PageContainer data-clarity-mask="true" className="max-w-[480px]">
      <SellerCard>
        <div className="flex flex-col items-center gap-2.5 px-(--s-pad-card) py-8 text-center">
          <IconTile
            icon={state === "succeeded" ? CheckCircle2 : state === "failed" ? XCircle : Clock}
            tone={state === "succeeded" ? "success" : state === "failed" ? "danger" : "accent"}
            size="lg"
          />
          <h1 className="text-lg font-bold text-(--s-ink)">{t(`${result}.title`, resultValues)}</h1>
          <p className="text-pretty text-[13px] text-(--s-muted)">
            {t(`${result}.description`, resultValues)}
          </p>
          <div className="mt-1.5 flex flex-wrap justify-center gap-2">
            {state === "processing" && <TopUpAutoRefresh />}
            {state === "processing" && (
              <SellerButton asChild variant="outline">
                <Link href={`/wallet/top-up?${new URLSearchParams({ topUp: row.id, ...(back && { [TOP_UP_RETURN_PARAM]: back }) })}`}>{t("refresh")}</Link>
              </SellerButton>
            )}
            {state === "failed" && (
              <SellerButton asChild variant="outline">
                <Link href={row.plan ? "/wallet#plans" : "/wallet?topup=1#topup"}>{t("tryAgain")}</Link>
              </SellerButton>
            )}
            <SellerButton asChild variant={onward ? "outline" : "solid"}>
              <Link href="/wallet">{t("backToWallet")}</Link>
            </SellerButton>
            {onward && (
              <SellerButton asChild variant="solid">
                <Link href={onward.href}>{onward.label}</Link>
              </SellerButton>
            )}
          </div>
        </div>
        <div className="flex flex-col items-center gap-2.5 border-t border-(--s-line-soft) px-(--s-pad-card) py-4">
          <PaymentMethodLogos size="sm" only={topUpLogos(row.provider)} className="justify-center" />
          <p className="flex items-center gap-1.5 text-xs font-semibold text-(--s-muted)">
            <LockKeyhole className="size-3.5 shrink-0 text-success" aria-hidden />
            {tPanel(row.provider === "paymob" ? "securePaymob" : "secure")}
          </p>
        </div>
      </SellerCard>
    </PageContainer>
  );
}
