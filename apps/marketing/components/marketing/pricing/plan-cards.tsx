import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { PriceCurrency } from "@workspace/lib/billing/plan-prices";
import { cn } from "@workspace/ui/lib/utils";
import { Num } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { PRICE_CURRENCIES } from "@/lib/marketing/currency.lib";
import { getTallabyPayFacts, type TallabyPayRefresh } from "@/lib/marketing/tallaby-pay.server";
import { formatNumber, usdPriceParts } from "@/lib/marketing/pricing.lib";
import { BillingSwitch } from "./billing-switch.client";
import { CurrencySwitch } from "./currency-switch.client";
import { type PlanCardId, planCardLimits } from "./plan-cards.lib";
import { PaidPlanPrice, PlanPrice } from "./plan-price.client";

/**
 * The StartUp, Plus and Pro cards, on the home page and /pricing. Every number
 * comes from the code (`@workspace/lib/plans`, `@workspace/lib/billing`).
 * Plus and Pro show the hand-set price of the visitor's currency
 * (`@workspace/lib/billing/plan-prices`), StartUp its order fee in the same
 * currency at the live rate. The currency and the monthly / yearly choice live
 * in `PlanPricingProvider` (the (site) layout), picked in the browser, so the
 * pages stay static.
 *
 * `switches`: the monthly / yearly and currency switches above the cards (/pricing).
 * `reveal={false}` where the cards are above the fold (/pricing): a `Reveal`
 * keeps them at opacity 0 until hydration, which made them the page's late LCP.
 * `payRefresh`: how long Tallaby Pay's switch is kept (the home page: a minute; /pricing: with its rates).
 */
export async function PlanCards({
  reveal = true,
  switches = false,
  payRefresh = "threeHours",
}: { reveal?: boolean; switches?: boolean; payRefresh?: TallabyPayRefresh } = {}) {
  const Card = reveal ? Reveal : "article";
  const [t, tallabyPay] = await Promise.all([getTranslations("pricing.plans"), getTallabyPayFacts(payRefresh)]);
  const labels = t.raw("currency") as Record<string, string>;
  const usd = (cents: number) => t.rich("usd", { ...usdPriceParts(cents), num: (chunks) => <Num>{chunks}</Num> });

  const limitRows = (plan: PlanCardId) => {
    const limits = planCardLimits(plan);
    return [
      [t("featureStores"), limits.stores],
      [t("featureStaff"), limits.staff],
      [t("featureLanguages"), limits.storeLanguages],
      [t("featureCredits"), limits.aiCreditsMonthly],
      [t("featureEmails"), limits.emailsMonthly],
    ] as const;
  };
  // On every card (owner, 2026-12-03). Tallaby Pay only while its switch is on (docs/marketing-site-rules.md).
  const shared = [t("featureCreditRenewal"), ...(tallabyPay?.live ? [t("featureTallabyPay")] : []), t("featureSupport")];
  const paidPrice = (plan: "growth" | "pro") => (
    <PaidPlanPrice plan={plan} inverted={plan === "growth"} labels={labels} perMonth={t("perMonth")} note={t("paidNote")} yearlyNote={t("yearlyNote", { price: "{price}" })} />
  );

  const freeFee = planCardLimits("free").orderFeeCents ?? 0;
  const cards = [
    {
      plan: "free" as const,
      name: t("freeName"),
      latinName: true,
      tagline: t("freeTagline"),
      price: <PlanPrice cents={freeFee} usd={usd(freeFee)} per={t("perOrder")} note={t("freeNote")} />,
      cta: t("freeCta"),
      tone: "outline" as const,
      featured: false,
      features: [t("featureProducts"), t("featureOrders"), t("featureOrderWhatsapp"), ...shared],
    },
    {
      plan: "growth" as const,
      name: t("growthName"),
      latinName: true,
      tagline: t("growthTagline"),
      price: paidPrice("growth"),
      cta: t("growthCta"),
      tone: "amber" as const,
      featured: true,
      features: [t("featureSetup"), t("featureEverything"), t("featureOrdersNoFee"), ...shared],
    },
    {
      plan: "pro" as const,
      name: t("proName"),
      latinName: true,
      tagline: t("proTagline"),
      price: paidPrice("pro"),
      cta: t("proCta"),
      tone: "teal" as const,
      featured: false,
      features: [t("featureEverythingGrowth"), t("featureOrdersNoFee"), ...shared],
    },
  ];

  const currencyNames = Object.fromEntries(PRICE_CURRENCIES.map((code) => [code, t(`currencyName.${code}`)])) as Record<PriceCurrency, string>;

  return (
    <>
      {switches ? (
        <div className="mb-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
          <BillingSwitch label={t("billingLabel")} monthly={t("monthly")} yearly={t("yearly")} badge={t("yearlyBadge")} />
          <CurrencySwitch label={t("currencyLabel")} names={currencyNames} />
        </div>
      ) : null}
      <div className="mx-auto grid max-w-[520px] gap-5 min-[1001px]:max-w-[1120px] min-[1001px]:grid-cols-3">
        {cards.map((card) => (
          <Card
            {...(reveal ? { as: "article" } : {})}
            key={card.plan}
            className={cn(
              "relative flex flex-col gap-3.5 rounded-card border p-6 min-[641px]:rounded-card-lg min-[641px]:p-8 min-[1001px]:row-span-5 min-[1001px]:grid min-[1001px]:grid-rows-subgrid min-[1001px]:p-7",
              card.featured ? "border-teal-900 bg-teal-900 text-white shadow-raise" : "border-line bg-surface shadow-soft",
            )}
          >
            {/* One child: Reveal passes its children on as a prop array, which made React ask for keys. */}
            <>
              {card.featured ? (
                <span className="absolute -top-3 start-6 max-w-[calc(100%-48px)] rounded-full bg-amber-500 px-3 py-0.5 text-xs font-bold text-teal-900 min-[641px]:start-8">
                  {t("growthRibbon")}
                </span>
              ) : null}
              <div>
                <h3 className={cn("text-[22px] font-bold", card.featured ? "text-white" : "text-ink-900", card.latinName && "font-latin")}>{card.name}</h3>
                <p className={cn("text-sm", card.featured ? "text-white/75" : "text-ink-500")}>{card.tagline}</p>
              </div>
              {card.price}
              <SignupTrigger tone={card.tone} plan={card.plan === "free" ? undefined : card.plan} className="w-full">
                {card.cta}
              </SignupTrigger>
              <dl className={cn("m-0 divide-y border-y text-sm", card.featured ? "divide-white/15 border-white/20 text-white/90" : "divide-line border-line text-ink-700")}>
                {limitRows(card.plan).map(([label, value]) => (
                  <div key={label} className="flex items-center justify-between gap-3 py-2">
                    <dt>{label}</dt>
                    <dd className={cn("m-0 shrink-0 font-bold leading-6", card.featured ? "text-amber-500" : "text-ink-900")}>
                      {value === null ? t("featureLanguagesUnlimited") : <Num dir="ltr" className="text-lg leading-6">{formatNumber(value)}</Num>}
                    </dd>
                  </div>
                ))}
              </dl>
              <ul className={cn("m-0 mt-1 flex list-none flex-col gap-2.5 p-0 text-[14.5px]", card.featured ? "text-white/90" : "text-ink-700")}>
                {card.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2.5">
                    <Check className={cn("mt-1 size-4 flex-none", card.featured ? "text-amber-500" : "text-[#16a34a]")} aria-hidden />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </>
          </Card>
        ))}
      </div>
    </>
  );
}
