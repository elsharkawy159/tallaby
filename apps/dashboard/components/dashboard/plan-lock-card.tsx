import { useLocale, useTranslations } from "next-intl";
import { ChartLine, Code2, Sheet, type LucideIcon } from "lucide-react";
import { planPiastres } from "@workspace/lib/billing/plan-prices";
import { cheapestPlanWith } from "@workspace/lib/plans";
import { Note, SellerButton, SellerCard } from "@/components/seller-ui";
import { Link } from "@/i18n/navigation";
import { formatPiastres } from "@/lib/i18n/format";
import { PlanBadge } from "./plan-badge";

/** The features of ROADMAP.md F-204 that need a paid plan. */
export type LockedFeature = "developerApi" | "googleSheets" | "advancedReports";

const ICONS: Record<LockedFeature, LucideIcon> = { developerApi: Code2, googleSheets: Sheet, advancedReports: ChartLine };

/**
 * Shown in place of a feature the store owner's plan doesn't have: what it does,
 * the plan and price, and the way to it. Only the owner can change the plan, so
 * staff are told to ask. The server refuses on its own; this only explains.
 */
export function PlanLockCard({ feature, isOwner, paused = false }: { feature: LockedFeature; isOwner: boolean; /** Something made on a paid plan stopped with it. */ paused?: boolean }) {
  const t = useTranslations("planLock");
  const locale = useLocale();
  const plan = cheapestPlanWith(feature) === "pro" ? "pro" : "basic";
  const Icon = ICONS[feature];
  return (
    <SellerCard aria-labelledby={`plan-lock-${feature}`} className="flex flex-col items-start gap-3 p-(--s-pad-card)">
      <div className="flex flex-wrap items-center gap-2">
        <Icon className="size-5 shrink-0 text-(--s-primary)" aria-hidden />
        <h2 id={`plan-lock-${feature}`} className="text-(length:--s-fs-sub) font-bold text-(--s-ink)">
          {t(`${feature}.title`)}
        </h2>
        <PlanBadge plan={plan} />
      </div>
      <p className="max-w-prose text-pretty text-(length:--s-fs-md) text-(--s-muted)">
        {t(`${feature}.description`)} {t(`included.${plan}`, { price: formatPiastres(planPiastres(plan, "monthly"), locale) })}
      </p>
      {paused && feature !== "advancedReports" && <Note tone="amber">{t(`${feature}.paused`)}</Note>}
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
