import type { Metadata } from "next";
import { Handshake, MessageCircle, Tag } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { MediaBuyersPanel } from "@/components/marketing/media-buyers/media-buyers-panel.client";
import { Container, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { PageHero } from "@/components/marketing/site/page-hero";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { richTags } from "@/components/marketing/site/rich-text";
import { SiteCard } from "@/components/marketing/site/site-card";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { pageMetadata } from "@/lib/marketing/metadata.lib";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "mediaBuyers", path: "/media-buyers" });
}

const BENEFITS = [
  { key: "one", icon: Handshake },
  { key: "two", icon: MessageCircle },
  { key: "three", icon: Tag },
] as const;
const STEPS = ["one", "two", "three", "four"] as const;

/** Where media buyers make their profile for Tallaby sellers (ROADMAP.md F-149). No buyer data is rendered here: the form loads after sign-in. */
export default async function MediaBuyersPage() {
  const t = await getTranslations("mediaBuyers");
  return (
    <>
      <PageHero eyebrow={t("eyebrow")} title={t.rich("title", richTags)} lead={t("lead")}>
        <CtaButton asChild tone="amber" className="mt-7">
          <a href="#profile">{t("cta")}</a>
        </CtaButton>
      </PageHero>

      <Section className="pt-0">
        <Container>
          <SectionHeading title={t("benefits.title")} />
          <div className="grid gap-4 md:grid-cols-3">
            {BENEFITS.map(({ key, icon: Icon }) => (
              <Reveal key={key}>
                <SiteCard className="h-full p-6">
                  <span className="mb-4 grid size-12 place-items-center rounded-[14px] bg-tint text-ink-brand">
                    <Icon className="size-[22px]" aria-hidden />
                  </span>
                  <h3 className="m-0 text-lg font-bold text-ink-900">{t(`benefits.${key}.title`)}</h3>
                  <p className="mt-2 mb-0 text-slate-ink">{t(`benefits.${key}.body`)}</p>
                </SiteCard>
              </Reveal>
            ))}
          </div>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container>
          <SectionHeading title={t("how.title")} />
          <ol className="m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((key, index) => (
              <li key={key} className="rounded-card border border-line bg-surface p-6">
                <span className="mb-3 grid size-9 place-items-center rounded-full bg-teal-900 font-latin font-bold text-white">{index + 1}</span>
                <b className="block text-ink-900">{t(`how.${key}.title`)}</b>
                <span className="mt-1 block text-sm text-slate-ink">{t(`how.${key}.body`)}</span>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <Section className="pt-0">
        <Container className="max-w-[900px]">
          <MediaBuyersPanel />
        </Container>
      </Section>
    </>
  );
}
