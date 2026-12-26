import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { basicBreakEvenOrders, formatNumber } from "@/lib/marketing/pricing.lib";
import { BillingSwitch } from "./billing-switch.client";
import { type PlanCardId, planCardLimits } from "./plan-cards.lib";
import { PaidPlanPrice, PlanPrice } from "./plan-price.client";

/**
 * The StartUp, Basic and Pro cards, on the home page and /pricing. Every number
 * comes from the code (`@workspace/lib/plans`, `@workspace/lib/billing`).
 * Every price is EGP (owner, 2026-12-22): Basic and Pro from
 * `@workspace/lib/billing/plan-prices`, StartUp its order fee. The monthly /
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
  const Card = reveal ? Reveal : "article";
  const t = await getTranslations("pricing.plans");
  const currency = t("currency");

  type Item = { id: string; node: ReactNode };
  /** A message with <b>…</b> around the part that differs between the cards: only that part is bold. */
  const rich = (key: string, values: Record<string, string | number> = {}): Item => ({
    id: key + JSON.stringify(values),
    node: t.rich(key as never, { ...values, b: (chunks: ReactNode) => <strong className="font-bold">{chunks}</strong> } as never),
  });
  /** The plan's limits as plain sentences, most important first. */
  const limitItems = (plan: PlanCardId): { stores: Item[]; languages: Item; staff: Item; credits: Item; emails: Item } => {
    const limits = planCardLimits(plan);
    const base = planCardLimits("free");
    // Marketing multiple, rounded up to the nearest 5 (Basic 5x, Pro 16.7 -> 20x).
    const multiple = Math.ceil(limits.aiCreditsMonthly / base.aiCreditsMonthly / 5 - 1e-9) * 5;
    return {
      // Free has one store: not worth a line.
      stores: limits.stores > 1 ? [rich("featureStoresCount", { n: limits.stores })] : [],
      languages: limits.storeLanguages === null ? rich("featureLanguagesUnlimited") : rich("featureLanguagesCount", { n: limits.storeLanguages }),
      staff: rich("featureStaffCount", { n: limits.staff }),
      credits: limits.aiCreditsMonthly > base.aiCreditsMonthly ? rich("featureCreditsMultiple", { x: multiple }) : rich("featureCreditsBase"),
      emails: rich("featureEmailsCount", { count: formatNumber(limits.emailsMonthly) }),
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
      latinName: true,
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
      latinName: true,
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
      latinName: true,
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
                <span className="absolute -top-[17px] start-7 max-w-[calc(100%-56px)] rounded-full bg-amber-600 px-[18px] py-[3px] text-sm font-bold text-teal-900">
                  {t("basicRibbon")}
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
              {/* One checkmark list. Bold = what differs between the cards (limits, the no-fee and setup lines). */}
              <ul className={cn("m-0 mt-1 flex list-none flex-col gap-2.5 p-0 text-[15px]", card.featured ? "text-white/90" : "text-ink-700")}>
                {card.items.map((item) => (
                  <li key={item.id} className={cn("flex items-start gap-2.5", card.featured ? "[&_strong]:text-white" : "[&_strong]:text-ink-900")}>
                    <Check className={cn("mt-1 size-[18px] flex-none", card.featured ? "text-amber-500" : "text-ok")} aria-hidden />
                    <span>{item.node}</span>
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
