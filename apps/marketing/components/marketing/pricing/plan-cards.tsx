import { getTranslations } from "next-intl/server";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { basicBreakEvenOrders } from "@/lib/marketing/pricing.lib";
import { BillingSwitch } from "./billing-switch.client";
import { PlanCard, type PlanLine, planLimitLines, planLine } from "./plan-card";
import { type PlanCardId, planCardLimits } from "./plan-cards.lib";
import { PaidPlanPrice, PlanPrice } from "./plan-price.client";

/**
 * The Starter (Free), Basic and Pro cards, on the home page and /pricing. Every number
 * comes from the code (`@workspace/lib/plans`, `@workspace/lib/billing`).
 * Every price is EGP (owner, 2026-12-22): Basic and Pro from
 * `@workspace/lib/billing/plan-prices`, Starter its order fee. The monthly /
 * yearly choice lives in `PlanPricingProvider` (the (site) layout), picked in
 * the browser, so the pages stay static.
 *
 * `switches`: the monthly / yearly switch above the cards (/pricing).
 * `reveal={false}` where the cards are above the fold (/pricing): a `Reveal`
 * keeps them at opacity 0 until hydration, which made them the page's late LCP.
 */
export async function PlanCards({
  reveal = true,
  switches = false,
}: { reveal?: boolean; switches?: boolean } = {}) {
  const t = await getTranslations("pricing.plans");
  const currency = t("currency");

  const rich = (key: string, values?: Record<string, string | number>) => planLine(t, key, values);
  /** The plan's limits, most important first. */
  const limitItems = (plan: PlanCardId): { stores: PlanLine[]; languages: PlanLine; staff: PlanLine; credits: PlanLine; emails: PlanLine } => {
    const limits = planCardLimits(plan);
    const base = planCardLimits("free");
    // Marketing multiple, rounded up to the nearest 5 (Basic 5x, Pro 16.7 -> 20x).
    const multiple = Math.ceil(limits.aiCreditsMonthly / base.aiCreditsMonthly / 5 - 1e-9) * 5;
    const lines = planLimitLines(t, plan);
    return {
      ...lines,
      // Free has one store: not worth a line.
      stores: limits.stores > 1 ? [lines.stores] : [],
      credits: limits.aiCreditsMonthly > base.aiCreditsMonthly ? rich("featureCreditsMultiple", { x: multiple }) : rich("featureCreditsBase"),
    };
  };
  const paidPrice = (plan: "basic" | "pro") => (
    <PaidPlanPrice plan={plan} inverted={plan === "basic"} label={currency} perMonth={t("perMonth")} note={plan === "basic" ? t("basicNote", { n: basicBreakEvenOrders() }) : t("paidNote")} yearlyNote={t("yearlyNote", { price: "{price}" })} />
  );

  const freeFee = planCardLimits("free").orderFeePiastres ?? 0;
  const cards = [
    {
      plan: "free" as const,
      name: t("freeName"),
      tagline: t("freeTagline"),
      price: <PlanPrice piastres={freeFee} label={currency} per={t("perOrder")} note={t("freeNote")} />,
      cta: t("freeCta"),
      tone: "outline" as const,
      featured: false,
      items: (() => {
        const l = limitItems("free");
        return [rich("featureUnlimited"), ...l.stores, l.languages, l.staff, l.credits, l.emails, rich("featureOrderWhatsapp"), rich("featureSupport")];
      })(),
    },
    {
      plan: "basic" as const,
      name: t("basicName"),
      tagline: t("basicTagline"),
      price: paidPrice("basic"),
      cta: t("basicCta"),
      tone: "amber" as const,
      featured: true,
      items: (() => {
        const l = limitItems("basic");
        return [rich("featureOrdersNoFee"), ...l.stores, l.languages, l.staff, l.credits, l.emails, rich("featureEverything"), rich("featureSetup"), rich("featureSupport")];
      })(),
    },
    {
      plan: "pro" as const,
      name: t("proName"),
      tagline: t("proTagline"),
      price: paidPrice("pro"),
      cta: t("proCta"),
      tone: "teal" as const,
      featured: false,
      items: (() => {
        const l = limitItems("pro");
        return [rich("featureOrdersNoFee"), ...l.stores, l.languages, l.staff, l.credits, l.emails, rich("featureEverythingBasic"), rich("featureSupport")];
      })(),
    },
  ];

  return (
    <>
      {switches ? (
        <div className="mb-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <BillingSwitch label={t("billingLabel")} monthly={t("monthly")} yearly={t("yearly")} badge={t("yearlyBadge")} />
        </div>
      ) : null}
      <div className="mx-auto grid max-w-[520px] gap-5 min-[1001px]:max-w-[1120px] min-[1001px]:grid-cols-3">
        {cards.map((card) => (
          <PlanCard
            key={card.plan}
            reveal={reveal}
            featured={card.featured}
            ribbon={t("basicRibbon")}
            name={card.name}
            tagline={card.tagline}
            price={card.price}
            cta={
              <SignupTrigger tone={card.tone} plan={card.plan === "free" ? undefined : card.plan} className="w-full">
                {card.cta}
              </SignupTrigger>
            }
            items={card.items}
          />
        ))}
      </div>
    </>
  );
}
