import { BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES } from "@workspace/lib/billing";
import { getTranslations } from "next-intl/server";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { formatNumber } from "@/lib/marketing/pricing.lib";
import { PlanCard, type PlanLine, planLimitLines, planLine } from "./plan-card";
import { planCardLimits } from "./plan-cards.lib";
import { PlanPrice } from "./plan-price.client";

/**
 * The two paid plans on /subscription, monthly prices only. The same cards as
 * /pricing, without the lines that compare them with the Free plan: AI credits
 * show as a number, and Basic says "every store feature". The price is fixed to
 * the month, so a visitor who picked yearly on /pricing still sees it here.
 */
export async function SubscriptionPlans() {
  const [t, tPage] = await Promise.all([getTranslations("pricing.plans"), getTranslations("subscriptionPage.plans")]);
  const limitLines = (plan: "basic" | "pro"): PlanLine[] => {
    const lines = planLimitLines(t, plan);
    return [
      planLine(t, "featureOrdersNoFee"),
      lines.stores,
      lines.languages,
      lines.staff,
      planLine(tPage, "credits", { count: formatNumber(planCardLimits(plan).aiCreditsMonthly) }),
      lines.emails,
    ];
  };
  const price = (piastres: number, inverted: boolean) => (
    <PlanPrice piastres={piastres} label={t("currency")} per={t("perMonth")} note={t("paidNote")} inverted={inverted} />
  );

  return (
    <div className="mx-auto grid max-w-[520px] gap-5 min-[1001px]:max-w-[820px] min-[1001px]:grid-cols-2">
      <PlanCard
        reveal={false}
        featured
        ribbon={t("basicRibbon")}
        name={t("basicName")}
        tagline={t("basicTagline")}
        price={price(BASIC_MONTHLY_PIASTRES, true)}
        cta={
          <SignupTrigger plan="basic" className="w-full">
            {t("basicCta")}
          </SignupTrigger>
        }
        items={[...limitLines("basic"), planLine(tPage, "allFeatures"), planLine(t, "featureSetup"), planLine(t, "featureSupport")]}
      />
      <PlanCard
        reveal={false}
        featured={false}
        name={t("proName")}
        tagline={t("proTagline")}
        price={price(PRO_MONTHLY_PIASTRES, false)}
        cta={
          <SignupTrigger tone="teal" plan="pro" className="w-full">
            {t("proCta")}
          </SignupTrigger>
        }
        items={[...limitLines("pro"), planLine(t, "featureEverythingBasic"), planLine(t, "featureSupport")]}
      />
    </div>
  );
}
