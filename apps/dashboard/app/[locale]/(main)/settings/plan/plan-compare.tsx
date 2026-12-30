import { useLocale, useTranslations } from "next-intl";
import { Check, Minus } from "lucide-react";
import { FREE_ORDER_FEE_PIASTRES } from "@workspace/lib/billing";
import { planPiastres } from "@workspace/lib/billing/plan-prices";
import { PLANS, aiCreditsMonthlyShown, type PlanId } from "@workspace/lib/plans";
import { SellerCard, SellerCardHeader } from "@/components/seller-ui";
import { formatNumber, formatPiastres } from "@/lib/i18n/format";
import { cn } from "@/lib/utils";

const PLAN_IDS = ["free", "basic", "pro"] as const satisfies readonly PlanId[];

/** Every difference between the plans, one line each; the numbers come from the plans module. Server-safe. */
export function PlanCompare({ current }: { current: PlanId }) {
  const t = useTranslations("planLive");
  const locale = useLocale();
  const count = (value: number | null) => (value === null ? t("compare.noLimit") : formatNumber(value, locale));
  const rows: { key: string; value: (plan: PlanId) => React.ReactNode | boolean }[] = [
    { key: "monthlyPrice", value: (plan) => formatPiastres(plan === "free" ? 0 : planPiastres(plan, "monthly"), locale) },
    { key: "orderFee", value: (plan) => (plan === "free" ? formatPiastres(FREE_ORDER_FEE_PIASTRES, locale) : t("compare.none")) },
    { key: "stores", value: (plan) => count(PLANS[plan].maxStores) },
    { key: "languages", value: (plan) => count(PLANS[plan].maxStoreLanguages) },
    { key: "staff", value: (plan) => count(PLANS[plan].maxStaff) },
    { key: "credits", value: (plan) => count(aiCreditsMonthlyShown(plan)) },
    { key: "emails", value: (plan) => count(PLANS[plan].emailsMonthly) },
    { key: "tallabyPay", value: (plan) => PLANS[plan].tallabyPay },
    { key: "affiliates", value: (plan) => PLANS[plan].affiliates },
    { key: "sheets", value: (plan) => PLANS[plan].googleSheets },
    { key: "advancedReports", value: (plan) => PLANS[plan].advancedReports },
    { key: "developerApi", value: (plan) => PLANS[plan].developerApi },
    { key: "setup", value: (plan) => plan !== "free" },
    { key: "unlimited", value: () => true },
    { key: "domain", value: (plan) => PLANS[plan].customDomain },
    { key: "whatsapp", value: () => true },
  ];
  const cell = "px-3 py-3 text-center max-[600px]:px-1.5";

  return (
    <SellerCard aria-labelledby="plan-compare-title">
      <SellerCardHeader id="plan-compare-title" className="pb-4" title={t("compare.title")} description={t("compare.description")} />
      <table className="w-full table-fixed border-collapse text-[13px] max-[600px]:text-xs">
        <colgroup>
          <col className="w-[40%] max-[600px]:w-[37%]" />
        </colgroup>
        <thead>
          <tr className="border-y border-(--s-line-soft) bg-(--s-surface-2) text-(--s-ink)">
            <td />
            {PLAN_IDS.map((plan) => (
              <th key={plan} scope="col" className={cn(cell, "font-bold", plan === current && "text-(--s-primary)")}>
                {t(`plans.${plan}`)}
                {plan === current && <span className="sr-only"> ({t("current")})</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-(--s-line-soft) last:border-b-0">
              <th scope="row" className="px-(--s-pad-card) py-3 text-start font-medium text-(--s-text) max-[600px]:px-3">
                {t(`compare.rows.${row.key}`)}
              </th>
              {PLAN_IDS.map((plan) => {
                const value = row.value(plan);
                return (
                  <td key={plan} className={cn(cell, "tabular-nums text-(--s-body)", plan === current && "bg-(--s-tint) font-semibold")}>
                    {typeof value !== "boolean" ? (
                      <bdi>{value}</bdi>
                    ) : value ? (
                      <Check role="img" aria-label={t("compare.yes")} className="mx-auto size-4 text-success" />
                    ) : (
                      <Minus role="img" aria-label={t("compare.no")} className="mx-auto size-4 text-(--s-subtle)" />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </SellerCard>
  );
}
