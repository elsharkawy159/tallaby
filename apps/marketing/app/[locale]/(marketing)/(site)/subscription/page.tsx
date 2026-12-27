import type { Metadata } from "next";
import { LayoutTemplate, Percent, Sparkles, Truck, WalletCards, Wrench } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { PlanPageFaq } from "@/components/marketing/pricing/plan-page-faq";
import { SubscriptionPlans } from "@/components/marketing/pricing/subscription-plans";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { FaqJsonLd, JsonLd } from "@/components/marketing/site/json-ld";
import { Container, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { PageHero } from "@/components/marketing/site/page-hero";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { IconTile, SiteCard } from "@/components/marketing/site/site-card";
import { getMarketingPriceVars } from "@/lib/marketing/exchange-rate.server";
import { localizedUrl, pageMetadata } from "@/lib/marketing/metadata.lib";
import { breadcrumbSchema } from "@/lib/marketing/structured-data.lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "subscription", path: "/subscription", values: await getMarketingPriceVars(locale, { isolate: false }) });
}

const BENEFITS = [
  { key: "noCommission", icon: Percent },
  { key: "setup", icon: Wrench },
  { key: "shipping", icon: Truck },
  { key: "payments", icon: WalletCards },
  { key: "ai", icon: Sparkles },
  { key: "design", icon: LayoutTemplate },
] as const;

/** The paid monthly plans only (owner, 2026-12-27): Basic and Pro, never the Free plan, which has /free-plan. */
export default async function SubscriptionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const [t, tSite, tPlans] = await Promise.all([getTranslations("subscriptionPage"), getTranslations("site"), getTranslations("pricing.plans")]);
  const breadcrumbs = breadcrumbSchema([
    { name: tSite("home"), url: localizedUrl(locale, "/") },
    { name: t("hero.eyebrow"), url: localizedUrl(locale, "/subscription") },
  ]);

  return (
    <>
      <JsonLd data={breadcrumbs} />
      <FaqJsonLd namespace="subscriptionPage.faq" />
      <PageHero
        eyebrow={t("hero.eyebrow")}
        title={t.rich("hero.title", { em: (chunks) => <em className="whitespace-nowrap">{chunks}</em> })}
        lead={t("hero.lead")}
        centered
        className="pb-10 sm:pb-12"
      />
      <Container className="pb-14 min-[861px]:pb-[72px]">
        <h2 className="sr-only">{t("plans.heading")}</h2>
        <SubscriptionPlans />
      </Container>

      <Section id="benefits" aria-labelledby="benefits-title" className="pt-0 min-[861px]:pt-0">
        <Container>
          <Reveal>
            <SectionHeading id="benefits-title" kicker={t("benefits.kicker")} title={t("benefits.title")} centered />
          </Reveal>
          <div className="grid gap-4 min-[641px]:grid-cols-2 min-[1001px]:grid-cols-3">
            {BENEFITS.map((item) => (
              <Reveal key={item.key}>
                <SiteCard glass className="flex h-full flex-col gap-2.5 p-[26px]">
                  <IconTile className="mb-1">
                    <item.icon aria-hidden />
                  </IconTile>
                  <h3 className="text-[17px] leading-normal font-bold text-ink-900">{t(`benefits.items.${item.key}.title`)}</h3>
                  <p className="text-sm text-pretty text-[#5f7277] dark:text-ink-500">{t(`benefits.items.${item.key}.body`)}</p>
                </SiteCard>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      <PlanPageFaq namespace="subscriptionPage.faq" />

      <CtaBand title={t("final.title")} body={t("final.body")} action={<SignupTrigger plan="basic" size="lg">{tPlans("basicCta")}</SignupTrigger>} />
    </>
  );
}
