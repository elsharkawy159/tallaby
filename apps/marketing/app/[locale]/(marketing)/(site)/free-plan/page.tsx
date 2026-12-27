import type { Metadata } from "next";
import { FREE_ORDER_FEE_PIASTRES, TOP_UP_MIN_PIASTRES } from "@workspace/lib/billing";
import { getTranslations } from "next-intl/server";
import { FreePlanPanel } from "@/components/marketing/pricing/free-plan-panel";
import { PlanPageFaq } from "@/components/marketing/pricing/plan-page-faq";
import { SlugClaimForm } from "@/components/marketing/signup/signup-trigger.client";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { FaqJsonLd, JsonLd } from "@/components/marketing/site/json-ld";
import { Container, Num, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { PageHero } from "@/components/marketing/site/page-hero";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { SiteCard } from "@/components/marketing/site/site-card";
import { getMarketingPriceVars } from "@/lib/marketing/exchange-rate.server";
import { localizedUrl, pageMetadata } from "@/lib/marketing/metadata.lib";
import { estimatePlans, formatEgp, formatEgpPrice, formatNumber } from "@/lib/marketing/pricing.lib";
import { breadcrumbSchema } from "@/lib/marketing/structured-data.lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "freePlan", path: "/free-plan", values: await getMarketingPriceVars(locale, { isolate: false }) });
}

/** Months the page works out: orders a month, the commission comes from the billing module. */
const EXAMPLE_ORDERS = [10, 50, 100] as const;
/** Two order values, to show that the commission doesn't change with the order. Not prices of ours. */
const EXAMPLE_ORDER_PIASTRES = { small: 10_000, large: 500_000 } as const;

const STEPS = ["create", "topUp", "orders"] as const;

/** The Free plan only (owner, 2026-12-27): its commission per order beside what the seller gets, never the paid plans, which have /subscription. */
export default async function FreePlanPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const [t, tSite, tPlans, prices] = await Promise.all([
    getTranslations("freePlanPage"),
    getTranslations("site"),
    getTranslations("pricing.plans"),
    getMarketingPriceVars(locale),
  ]);
  const breadcrumbs = breadcrumbSchema([
    { name: tSite("home"), url: localizedUrl(locale, "/") },
    { name: t("hero.eyebrow"), url: localizedUrl(locale, "/free-plan") },
  ]);
  /** How many orders the smallest top-up pays for. */
  const topUpOrders = Math.floor(TOP_UP_MIN_PIASTRES / FREE_ORDER_FEE_PIASTRES);

  return (
    <>
      <JsonLd data={breadcrumbs} />
      <FaqJsonLd namespace="freePlanPage.faq" />
      <PageHero
        eyebrow={t("hero.eyebrow")}
        // The amount never splits over two lines.
        title={t.rich("hero.title", { orderFee: prices.orderFee.replace(" ", "\u00a0"), em: (chunks) => <em>{chunks}</em> })}
        lead={t("hero.lead")}
        centered
        className="pb-10 sm:pb-12"
      />
      <Container className="pb-14 min-[861px]:pb-[72px]">
        <FreePlanPanel />
      </Container>

      <Section id="examples" aria-labelledby="examples-title" className="pt-0 min-[861px]:pt-0">
        <Container>
          <Reveal>
            <SectionHeading
              id="examples-title"
              kicker={t("examples.kicker")}
              title={t("examples.title")}
              description={t("examples.desc", {
                ...prices,
                smallOrder: formatEgpPrice(EXAMPLE_ORDER_PIASTRES.small, locale),
                largeOrder: formatEgpPrice(EXAMPLE_ORDER_PIASTRES.large, locale),
              })}
              centered
            />
          </Reveal>
          <Reveal className="mx-auto grid max-w-[1120px] gap-4 min-[641px]:grid-cols-3">
            {EXAMPLE_ORDERS.map((orders) => (
              <SiteCard key={orders} className="flex flex-col items-center gap-2 p-[26px] text-center">
                <h3 className="text-[17px] leading-normal font-bold text-ink-900">{t("examples.orders", { n: orders, count: formatNumber(orders) })}</h3>
                <p className="m-0 flex flex-wrap items-baseline justify-center gap-x-2 text-ink-900">
                  <Num dir="ltr" className="text-[40px] leading-none font-extrabold">
                    {formatEgp(estimatePlans({ orders }).freePiastres / 100)}
                  </Num>
                  <span className="text-xl leading-none font-bold">{tPlans("currency")}</span>
                </p>
                <p className="m-0 text-sm text-ink-500">{t("examples.total")}</p>
              </SiteCard>
            ))}
          </Reveal>
        </Container>
      </Section>

      <Section id="how" aria-labelledby="how-title" className="pt-0 min-[861px]:pt-0">
        <Container>
          <Reveal>
            <SectionHeading id="how-title" kicker={t("steps.kicker")} title={t("steps.title")} description={t("steps.desc")} centered />
          </Reveal>
          <ol className="m-0 grid list-none gap-4 p-0 min-[861px]:grid-cols-3">
            {STEPS.map((step, index) => (
              <Reveal as="li" key={step}>
                <SiteCard glass className="flex h-full flex-col gap-2.5 p-[26px]">
                  <Num className="mb-1 grid size-11 flex-none place-items-center rounded-full bg-amber-600 text-lg font-extrabold text-teal-900">{index + 1}</Num>
                  <h3 className="text-[17px] leading-normal font-bold text-ink-900">{t(`steps.items.${step}.title`)}</h3>
                  <p className="text-sm text-pretty text-[#5f7277] dark:text-ink-500">
                    {t(`steps.items.${step}.body`, { ...prices, n: topUpOrders, count: formatNumber(topUpOrders) })}
                  </p>
                </SiteCard>
              </Reveal>
            ))}
          </ol>
        </Container>
      </Section>

      <PlanPageFaq namespace="freePlanPage.faq" />

      <CtaBand title={t("final.title")} body={t("final.body", prices)} action={<SlugClaimForm className="w-[calc(100vw-76px)] sm:w-[420px]" />} />
    </>
  );
}
