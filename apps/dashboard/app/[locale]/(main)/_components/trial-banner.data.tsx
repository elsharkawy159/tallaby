import { Gift } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { getFeeTrialStatus } from "@workspace/lib/sellers";
import { FEE_PER_ORDER_USD } from "../wallet/store-wallet.lib";
import { formatDate, formatWalletMoney } from "@/lib/i18n/format";
import { shellEgpRate } from "@/components/layout/shell.server";
import { getHomeSnapshot } from "./home.queries";
import { IconTile, SellerCard } from "@/components/seller-ui";

/**
 * Platform fee trial (PLAN.md §13.5, P6-07): days left while it runs, or how
 * it starts for new sellers. Nothing for old sellers or after it ended.
 */
export async function TrialBannerData() {
  const [snapshot, t, locale, egpRate] = await Promise.all([
    getHomeSnapshot(),
    getTranslations("home.trial"),
    getLocale(),
    shellEgpRate(),
  ]);
  if (!snapshot) return null;

  const status = getFeeTrialStatus(snapshot.feeTrial);
  if (status.state !== "active" && status.state !== "not_started") return null;

  const active = status.state === "active";
  const endingSoon = active && status.daysLeft <= 7;

  return (
    <SellerCard aria-labelledby="trial-title" className="flex items-center gap-3.5 px-5 py-4 max-[600px]:gap-3 max-[600px]:px-4 max-[600px]:py-3">
      <IconTile icon={Gift} tone={endingSoon ? "accent" : "success"} />
      <div className="min-w-0 flex-1">
        <h2 id="trial-title" className="text-[15px] font-bold leading-normal text-(--s-ink)">
          {active ? t("activeTitle", { days: status.daysLeft }) : t("notStartedTitle")}
        </h2>
        <p className="text-pretty text-[13px] text-(--s-muted)">
          {!active
            ? t("notStarted")
            : snapshot.walletCurrency === "USD"
              ? t("activeUsd", { date: formatDate(status.endsAt, locale), fee: formatWalletMoney(FEE_PER_ORDER_USD, "USD", locale, egpRate) })
              : t("active", { date: formatDate(status.endsAt, locale) })}
        </p>
      </div>
    </SellerCard>
  );
}
