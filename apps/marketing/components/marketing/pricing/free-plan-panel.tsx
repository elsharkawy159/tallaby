import { FREE_ORDER_FEE_PIASTRES } from "@workspace/lib/billing";
import { getTranslations } from "next-intl/server";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { formatNumber } from "@/lib/marketing/pricing.lib";
import { PlanLines, planLimitLines, planLine } from "./plan-card";
import { planCardLimits } from "./plan-cards.lib";
import { PlanPrice } from "./plan-price.client";

/**
 * The Free plan on /free-plan: the commission per order on one side, what the
 * seller gets on the other. The fee comes from the billing module, the limits
 * from the plans module.
 */
export async function FreePlanPanel() {
  const [t, tPlans] = await Promise.all([getTranslations("freePlanPage.panel"), getTranslations("pricing.plans")]);
  const lines = planLimitLines(tPlans, "free");
  const groups = [
    {
      title: t("limits"),
      items: [lines.stores, lines.languages, lines.staff, planLine(t, "credits", { count: formatNumber(planCardLimits("free").aiCreditsMonthly) }), lines.emails],
    },
    {
      title: t("features"),
      items: [
        planLine(tPlans, "featureUnlimited"),
        planLine(t, "getItems.design"),
        planLine(t, "getItems.shipping"),
        planLine(t, "getItems.payments"),
        planLine(tPlans, "featureOrderWhatsapp"),
        planLine(tPlans, "featureSupport"),
      ],
    },
  ];

  return (
    <div className="mx-auto grid max-w-[520px] overflow-hidden rounded-card border border-line bg-surface shadow-soft min-[641px]:rounded-card-lg min-[861px]:max-w-[1120px] min-[861px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
      <h2 className="sr-only">{t("heading")}</h2>
      <div className="flex flex-col gap-4 bg-teal-900 p-6 text-white min-[641px]:p-9">
        <h3 className="text-xl font-bold text-white">{t("pay")}</h3>
        <PlanPrice inverted piastres={FREE_ORDER_FEE_PIASTRES} label={tPlans("currency")} per={t("perOrder")} note={t("payNote")} />
        <PlanLines inverted items={[planLine(t, "payItems.noMonthly"), planLine(t, "payItems.noPercent"), planLine(t, "payItems.noCard")]} />
        <SignupTrigger className="mt-auto w-full">{tPlans("freeCta")}</SignupTrigger>
      </div>
      <div className="p-6 min-[641px]:p-9">
        <h3 className="text-xl font-bold text-ink-900">{t("get")}</h3>
        <div className="mt-4 grid gap-6 min-[1001px]:grid-cols-2 min-[1001px]:gap-8">
          {groups.map((group) => (
            <div key={group.title}>
              <h4 className="mb-3 text-sm font-bold text-ink-500">{group.title}</h4>
              <PlanLines items={group.items} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
