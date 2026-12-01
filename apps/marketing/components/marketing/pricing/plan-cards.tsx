import { Check, Info } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { PLANS } from "@workspace/lib/plans";
import { Num } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { PLAN_PRICES, PRICE_TOKENS, formatNumber, usdPriceParts } from "@/lib/marketing/pricing.lib";
import { PlanPrice } from "./plan-price.client";
import { withPrices } from "./with-prices";

type Feature = { text: string; /** Not live yet: shows the "Soon" tag (`home.common.soon`). */ soon?: boolean };

/**
 * The Free and Pro cards, on the home page and /pricing. Every number comes
 * from the code (`@workspace/lib/plans`, `@workspace/lib/billing`). Prices
 * show in the visitor's currency (owner, 2026-11-09), formatted by
 * `PlanPrice` from `VisitorPricesProvider`'s rates: EGP on the server render
 * (the dashboard wallet's live rate and rounding), then the visitor's own
 * currency when we have a rate for it. The billed USD price sits in small
 * text above it (owner, 2026-12-01). The pages stay static.
 *
 * `reveal={false}` where the cards are above the fold (/pricing): a `Reveal`
 * keeps them at opacity 0 until hydration, which made them the page's late LCP.
 */
export async function PlanCards({ reveal = true }: { reveal?: boolean } = {}) {
  const Card = reveal ? Reveal : "article";
  const [t, tCommon, locale] = await Promise.all([getTranslations("pricing.plans"), getTranslations("home.common"), getLocale()]);
  const { free, pro } = PLAN_PRICES;
  const usd = (cents: number) => t.rich("usd", { ...usdPriceParts(cents), num: (chunks) => <Num>{chunks}</Num> });

  // F-84i: stores take orders from day one (orders are never hidden, 525c12b4); a first
  // top-up keeps the store online, and every store goes offline when the trial days end without one.
  // EGP at the live rate. `{days}` (ORDER_GRACE_DAYS_SHORT) comes with PRICE_TOKENS.
  const activation = withPrices(t("freeActivation", PRICE_TOKENS));

  const cards = [
    {
      plan: "free" as const,
      name: t("freeName"),
      latinName: false,
      tagline: t("freeTagline"),
      cents: free.orderFeeCents,
      usd: usd(free.orderFeeCents),
      per: t("perOrder"),
      note: t("freeNote"),
      activation,
      cta: t("freeCta"),
      // The most used plan (owner, 2026-11-16): the highlighted card, in the brand colour.
      tone: "amber" as const,
      featured: true,
      ribbon: t("freeRibbon"),
      features: [
        { text: t("featureUnlimited") },
        { text: t("featureVisits") },
        { text: t("featureCredits", { count: formatNumber(free.aiCredits) }) },
        { text: t("featureEmails", { count: formatNumber(free.emails) }) },
        { text: t("featureOrderEmail") },
      ] as Feature[],
    },
    {
      plan: "pro" as const,
      name: t("proName"),
      latinName: locale === "en",
      tagline: t("proTagline"),
      cents: pro.monthlyCents,
      usd: usd(pro.monthlyCents),
      per: t("perMonth"),
      note: t("proNote"),
      activation: null,
      cta: t("proCta"),
      tone: "teal" as const,
      featured: false,
      ribbon: t("proRibbon"),
      features: [
        { text: t("featureEverything") },
        { text: t("featureSetup") },
        { text: t("featureCredits", { count: formatNumber(pro.aiCredits) }) },
        { text: t("featureEmails", { count: formatNumber(pro.emails) }) },
        { text: t("featureStores", { count: formatNumber(PLANS.pro.maxStores), stores: PLANS.pro.maxStores }) },
        { text: t("featureNoFee") },
        // Shipped, delivered, cancelled and refund emails need the Order notifications app (`customer_notifications`, per order on every plan).
        { text: t("featureStatusEmails") },
        // WhatsApp order updates (ROADMAP.md F-109) ship off until the Meta account exists and 0180 is applied.
        { text: t("featureWhatsapp"), soon: true },
      ] as Feature[],
    },
  ];

  return (
    <>
      <div className="mx-auto grid max-w-[520px] gap-5 min-[861px]:max-w-[880px] min-[861px]:grid-cols-2">
        {cards.map((card) => (
          <Card
            {...(reveal ? { as: "article" } : {})}
            key={card.name}
            className={cn(
              "relative flex flex-col gap-3.5 rounded-card border p-6 min-[641px]:rounded-card-lg min-[641px]:p-8",
              card.featured ? "border-teal-900 bg-teal-900 text-white shadow-raise" : "border-line bg-surface shadow-soft",
            )}
          >
            {/* One child: Reveal passes its children on as a prop array, which made React ask for keys. */}
            <>
              {card.ribbon ? (
                <span
                  className={cn(
                    "absolute -top-3 start-6 max-w-[calc(100%-48px)] rounded-full px-3 py-0.5 text-xs font-bold min-[641px]:start-8",
                    card.featured ? "bg-amber-600 text-teal-900" : "bg-teal-900 text-white",
                  )}
                >
                  {card.ribbon}
                </span>
              ) : null}
              <div>
                <h3 className={cn("text-[22px] font-bold", card.featured ? "text-white" : "text-ink-900", card.latinName && "font-latin")}>{card.name}</h3>
                <p className={cn("text-sm", card.featured ? "text-white/75" : "text-ink-500")}>{card.tagline}</p>
              </div>
              <PlanPrice cents={card.cents} usd={card.usd} per={card.per} note={card.note} inverted={card.featured} />
              {card.activation ? (
                <p className={cn("m-0 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-pretty", card.featured ? "text-white/75" : "text-ink-500")}>
                  <Info className="mt-0.5 size-3.5 flex-none" aria-hidden />
                  <span>{card.activation}</span>
                </p>
              ) : null}
              <SignupTrigger tone={card.tone} plan={card.plan === "pro" ? "pro" : undefined} className="w-full">
                {card.cta}
              </SignupTrigger>
              <ul className={cn("m-0 mt-1 flex list-none flex-col gap-2.5 p-0 text-[14.5px]", card.featured ? "text-white/90" : "text-ink-700")}>
                {card.features.map((feature) => (
                  <li key={feature.text} className="flex items-start gap-2.5">
                    <Check className={cn("mt-1 size-4 flex-none", card.featured ? "text-amber-500" : "text-[#16a34a]")} aria-hidden />
                    <span>
                      {feature.text}
                      {feature.soon ? (
                        <span className="ms-2 inline-block rounded-full bg-amber-100 px-2 py-0.5 align-middle text-[11px] font-bold text-amber-ink">{tCommon("soon")}</span>
                      ) : null}
                    </span>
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
