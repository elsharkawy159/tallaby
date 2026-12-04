import type { Metadata } from "next";
import { Infinity as InfinityIcon, ReceiptText, WalletCards } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { aiConfigured } from "@workspace/ai";
import { and, db, eq, isNull, sellers, stores } from "@workspace/db";
import { FREE_ORDER_FEE_USD_CENTS, formatEgpApprox } from "@workspace/lib/billing";
import { orderGraceDays } from "@workspace/lib/billing/order-grace";
import { FIRST_PRODUCT_PATH } from "@/app/[locale]/(main)/_components/setup-checklist.lib";
import { SignupPixelData } from "@/app/[locale]/(main)/_components/signup-pixel.data";
import { DEFAULT_TOP_UP_USD } from "@/app/[locale]/(main)/wallet/store-wallet.lib";
import { IconTile, SellerButton } from "@/components/seller-ui";
import { Link, redirect } from "@/i18n/navigation";
import { afterSignupPath, withQuery } from "@/lib/auth/after-signup.lib";
import { getSessionUser } from "@/lib/auth/session.server";
import { loadBillingState } from "@/lib/billing/billing-state.server";
import { formatUsdShort } from "@/lib/billing/order-lock-copy.lib";
import { storeProductsHref } from "@/lib/products/product-routes.lib";
import { AuthShell } from "../../login/auth-shell.client";
import { AuthHeading, OUTLINE_BUTTON, PRIMARY_BUTTON } from "../../login/auth-ui";
import { SignupProgress } from "../signup-progress.client";

// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("signup.ready");
  return { title: t("title"), robots: { index: false } };
}

/**
 * Signup's last step (owner, 2026-12-03), once the store exists: add the first
 * product with AI, which puts the store live with Tallaby Classic (owner,
 * 2026-12-04), or top up the wallet now. A seller who came for something else
 * (`next`) tops up or goes on to it.
 * The first page after signup, so it fires Meta's CompleteRegistration.
 */
export default async function SignupReadyPage({
  searchParams,
}: {
  searchParams: Promise<{ signup?: string | string[]; next?: string | string[] }>;
}) {
  const [{ signup, next }, user, locale] = await Promise.all([searchParams, getSessionUser(), getLocale()]);
  if (!user) return redirect({ href: "/login", locale });
  const [seller] = await db.select({ id: sellers.id, createdAt: sellers.createdAt }).from(sellers).where(eq(sellers.id, user.id)).limit(1);
  if (!seller) return redirect({ href: "/signup", locale });

  const [t, billing, [store]] = await Promise.all([
    getTranslations("signup.ready"),
    loadBillingState(),
    db
      .select({ id: stores.id })
      .from(stores)
      .where(and(eq(stores.sellerId, seller.id), eq(stores.isPrimary, true), isNull(stores.deletedAt)))
      .limit(1),
  ]);
  const afterSignup = afterSignupPath(next);
  const rate = billing.marketRate;
  const topUpCents = DEFAULT_TOP_UP_USD * 100;
  const usd = formatUsdShort(topUpCents, locale);

  const points = [
    { icon: ReceiptText, title: t("noSubscription"), body: t("noSubscriptionBody") },
    {
      icon: WalletCards,
      title: t("fee", { cents: FREE_ORDER_FEE_USD_CENTS }),
      body: rate ? t("feeBodyEgp", { egp: formatEgpApprox(FREE_ORDER_FEE_USD_CENTS, rate, locale) }) : t("feeBody"),
    },
    { icon: InfinityIcon, title: t("balance"), body: t("balanceBody") },
  ];

  return (
    <AuthShell steady>
      <SignupPixelData signup={signup} />
      <SignupProgress step={3} />
      <AuthHeading title={t("title")} subtitle={t("subtitle", { days: orderGraceDays(seller.createdAt) })} />
      <ul className="flex flex-col gap-4 rounded-[20px] border border-(--s-line) bg-(--s-surface) p-[18px]">
        {points.map(({ icon, title, body }) => (
          <li key={title} className="flex items-start gap-3">
            <IconTile icon={icon} tone="accent" />
            <div className="min-w-0">
              <p className="text-[15px] font-bold text-(--s-ink)">{title}</p>
              <p className="text-[13px] leading-[1.7] text-pretty text-(--s-muted)">{body}</p>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-col gap-2.5">
        {!afterSignup && (
          <SellerButton asChild className={PRIMARY_BUTTON}>
            <Link href={storeProductsHref(store?.id, FIRST_PRODUCT_PATH)}>{t(aiConfigured() ? "firstProductAi" : "firstProduct")}</Link>
          </SellerButton>
        )}
        <SellerButton asChild variant={afterSignup ? undefined : "outline"} className={afterSignup ? PRIMARY_BUTTON : OUTLINE_BUTTON}>
          <Link href="/wallet">
            {rate ? t("topUpEgp", { usd, egp: formatEgpApprox(topUpCents, rate, locale) }) : t("topUp", { usd })}
          </Link>
        </SellerButton>
        {afterSignup && (
          <SellerButton asChild variant="outline" className={OUTLINE_BUTTON}>
            <Link href={withQuery(afterSignup, { welcome: "1" })}>{t("skipNext")}</Link>
          </SellerButton>
        )}
      </div>
    </AuthShell>
  );
}
