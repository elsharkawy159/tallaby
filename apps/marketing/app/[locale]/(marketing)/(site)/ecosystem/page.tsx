import type { Metadata } from "next";
import { AppWindow, BookOpen, Code, History, LayoutTemplate, UserSearch } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { EcosystemCards, EcosystemChip } from "@/components/marketing/ecosystem/ecosystem-cards";
import { PageTrail } from "@/components/marketing/pages/content-blocks";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { Container, Num, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { PageHero } from "@/components/marketing/site/page-hero";
import { PageLink } from "@/components/marketing/site/page-link";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { IconTile } from "@/components/marketing/site/site-card";
import { ECOSYSTEM_JOURNEY, ecosystemMore, ecosystemProducts } from "@/lib/marketing/ecosystem.lib";
import { pageMetadata } from "@/lib/marketing/metadata.lib";
import { getTallabyPayFacts } from "@/lib/marketing/tallaby-pay.server";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "ecosystem", path: "/ecosystem" });
}

const MORE_ICONS = { themes: LayoutTemplate, apps: AppWindow, freelancers: UserSearch, developers: Code, docs: BookOpen, changelog: History } as const;

/** /ecosystem: every Tallaby product, how one order moves through them, and Tallaby's other sites (owner, 2027-01-02). */
export default async function EcosystemPage() {
  const [t, locale, pay] = await Promise.all([getTranslations("ecosystem"), getLocale(), getTallabyPayFacts("tenMinutes")]);
  const payLive = pay?.live ?? false;
  const products = ecosystemProducts(payLive);

  return (
    <>
      <PageTrail items={[{ label: t("crumb") }]} path="/ecosystem" />
      <PageHero
        centered
        eyebrow={t("hero.eyebrow")}
        title={t.rich("hero.title", { em: (chunks) => <em>{chunks}</em> })}
        lead={t("hero.lead")}
        className="pb-10 sm:pt-12 sm:pb-14"
      >
        <SignupTrigger className="mt-7" />
      </PageHero>

      <section aria-labelledby="products-title" className="pb-14 min-[861px]:pb-[72px]">
        <Container>
          <h2 id="products-title" className="sr-only">
            {t("productsTitle")}
          </h2>
          <EcosystemCards payLive={payLive} />
        </Container>
      </section>

      <Section aria-labelledby="journey-title">
        <Container>
          <Reveal>
            <SectionHeading id="journey-title" title={t("journey.title")} description={t("journey.lead")} />
          </Reveal>
          <ol className="m-0 grid list-none gap-8 p-0 min-[641px]:grid-cols-2 min-[1081px]:grid-cols-4 min-[1081px]:gap-6">
            {ECOSYSTEM_JOURNEY.map((step, index) => (
              <li key={step.id} className="border-t-2 border-line-strong pt-5">
                <Num className="text-sm font-bold text-ink-accent">{index + 1}</Num>
                <h3 className="mt-1 text-[19px] leading-snug font-bold text-ink-900">{t(`journey.steps.${step.id}.title`)}</h3>
                <p className="mt-1.5 text-[15px] text-pretty text-ink-500">{t(`journey.steps.${step.id}.body`)}</p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {products
                    .filter((product) => (step.products as readonly string[]).includes(product.id))
                    .map((product) => (
                      <EcosystemChip key={product.id} product={product} name={t(`products.${product.id}.name`)} />
                    ))}
                </div>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <Section aria-labelledby="more-title">
        <Container>
          <Reveal>
            <SectionHeading id="more-title" title={t("more.title")} description={t("more.lead")} />
          </Reveal>
          <ul className="m-0 grid list-none gap-3 p-0 min-[641px]:grid-cols-2 min-[641px]:gap-4 min-[1081px]:grid-cols-3">
            {ecosystemMore(locale).map((item) => {
              const Icon = MORE_ICONS[item.id];
              return (
                <li key={item.id}>
                  <PageLink
                    href={item.href}
                    className="flex h-full items-start gap-4 rounded-card border border-line bg-surface p-5 transition-[border-color,box-shadow] duration-200 hover:border-line-strong hover:no-underline hover:shadow-soft"
                  >
                    <IconTile>
                      <Icon aria-hidden />
                    </IconTile>
                    <span className="min-w-0">
                      <b className="block text-[17px] text-ink-900">{t(`more.items.${item.id}.title`)}</b>
                      <span className="mt-0.5 block text-sm text-pretty text-ink-500">{t(`more.items.${item.id}.body`)}</span>
                    </span>
                  </PageLink>
                </li>
              );
            })}
          </ul>
        </Container>
      </Section>

      <CtaBand title={t("band.title")} body={t("band.body")} action={<SignupTrigger tone="dark" />} />
    </>
  );
}
