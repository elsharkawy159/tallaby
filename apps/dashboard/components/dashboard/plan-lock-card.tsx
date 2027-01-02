import { useLocale, useTranslations } from "next-intl";
import { ChartLine, Code2, Sheet, UserPlus, type LucideIcon } from "lucide-react";
import { planPiastres } from "@workspace/lib/billing/plan-prices";
import { PLAN_NAMES } from "@workspace/lib/plans";
import { Note, SellerButton, SellerCard } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { formatPiastres } from "@/lib/i18n/format";
import { lockPlan, type LockedFeature } from "./plan-lock.lib";

const ICONS: Record<LockedFeature, LucideIcon> = { developerApi: Code2, googleSheets: Sheet, advancedReports: ChartLine, affiliates: UserPlus };

/**
 * Shown in place of a feature, or over its page (`PlanGate`), the store owner's plan doesn't have: what it does,
 * the plan and price, and the way to it. Only the owner can change the plan, so
 * staff are told to ask. The server refuses on its own; this only explains.
 */
export function PlanLockCard({ feature, isOwner, paused = false, note }: { feature: LockedFeature; isOwner: boolean; /** Something made on a paid plan stopped with it. */ paused?: boolean; /** One more line under the price. */ note?: string }) {
  const t = useTranslations("planLock");
  const locale = useLocale();
  const plan = lockPlan(feature);
  const Icon = ICONS[feature];
  return (
    <SellerCard aria-labelledby={`plan-lock-${feature}`} className="flex flex-col items-start gap-3 p-(--s-pad-card)">
      <div className="flex flex-wrap items-center gap-2">
        <Icon className="size-5 shrink-0 text-(--s-primary)" aria-hidden />
        <h2 id={`plan-lock-${feature}`} className="text-(length:--s-fs-sub) font-bold text-(--s-ink)">
          {t(`${feature}.title`, { plan: PLAN_NAMES[plan] })}
        </h2>
      </div>
      <p className="max-w-prose text-pretty text-(length:--s-fs-md) text-(--s-muted)">
        {t(`${feature}.description`)} {t(`included.${plan}`, { price: formatPiastres(planPiastres(plan, "monthly"), locale) })}
      </p>
      {note && <p className="text-(length:--s-fs-md) text-(--s-muted)">{note}</p>}
      {paused && (feature === "developerApi" || feature === "googleSheets") && <Note tone="amber">{t(`${feature}.paused`)}</Note>}
      {isOwner ? (
        <SellerButton asChild>
          <Link href="/settings/plan">{t("cta")}</Link>
        </SellerButton>
      ) : (
        <p className="text-(length:--s-fs-md) font-bold text-(--s-text)">{t("askOwner")}</p>
      )}
    </SellerCard>
  );
}
