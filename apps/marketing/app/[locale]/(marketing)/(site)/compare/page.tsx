import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PlatformsTable } from "@/components/marketing/compare/platforms-table";
import { RealStoresSection } from "@/components/marketing/home/home-sections";
import { BidiText, ClosingCta, FaqBlock, PageTrail, type FaqItem } from "@/components/marketing/pages/content-blocks";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { Link } from "@/i18n/navigation";
import { getPageNow } from "@/lib/marketing/clock.server";
import { alternativesLinkTargets, alternativesPath, compareRobots, compareSlug, factsCheckedOn, publicCompetitors } from "@/lib/marketing/compare.lib";
import { formatLongDate } from "@/lib/marketing/format.lib";
import { localizedUrl, pageMetadata } from "@/lib/marketing/metadata.lib";

// Rebuilt daily (`getPageNow`), so a comparison whose facts pass MAX_FACT_AGE_DAYS turns noindex without a deploy (compare.lib.ts).
export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const [meta, now] = await Promise.all([pageMetadata({ locale, page: "compare", path: "/compare" }), getPageNow()]);
  const robots = compareRobots(undefined, now);
  return robots ? { ...meta, robots } : meta;
}

const H2 = "text-[clamp(24px,3.2vw,36px)] leading-[1.35] font-bold text-balance text-ink-900";

/** /compare (owner, 2027-01-01): every platform in one table, then how to choose, real stores and questions. */
export default async function ComparePlatformsPage() {
  const [locale, t, page, names, blocks, now] = await Promise.all([
    getLocale(),
    getTranslations("compareHub"),
    getTranslations("comparePage"),
    getTranslations("competitors"),
    getTranslations("contentPages"),
    getPageNow(),
  ]);
  const competitors = alternativesLinkTargets(now);
  const detailed = publicCompetitors(undefined, undefined, now);
  const checkedOn = competitors.map(factsCheckedOn).sort()[0];
  const tips = t.raw("tips") as { title: string; body: string }[];

  return (
    <>
      <PageTrail path="/compare" items={[{ label: t("crumb") }]} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: t("crumb"),
          url: localizedUrl(locale, "/compare"),
          itemListElement: competitors.map((competitor, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: names(`${competitor.id}.name`),
            url: localizedUrl(locale, alternativesPath(competitor, now) ?? "/compare"),
          })),
        }}
      />

      <section className="pt-8 pb-14 min-[861px]:pt-14 min-[861px]:pb-[72px]">
        <Container>
          <div className="mb-10 flex flex-col gap-7 min-[961px]:mb-14 min-[961px]:flex-row min-[961px]:items-end min-[961px]:justify-between">
            <div className="max-w-[720px]">
              <h1 className="text-[clamp(32px,4.6vw,56px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.1] en:tracking-[-0.02em]">{t("title")}</h1>
              <p className="mt-5 text-[clamp(16px,1.6vw,19px)] text-pretty text-ink-500">
                <BidiText text={t("lead")} />
              </p>
            </div>
            <div className="flex flex-none flex-col gap-3 sm:flex-row">
              <SignupTrigger>{blocks("createStore")}</SignupTrigger>
              <CtaButton asChild tone="outline">
                <Link href="/pricing">{blocks("pricing")}</Link>
              </CtaButton>
            </div>
          </div>
          <PlatformsTable competitors={competitors} now={now} />
          <p className="mt-4 text-[13.5px] text-pretty text-ink-500">{t("table.note", { date: checkedOn ? formatLongDate(checkedOn, locale) : "" })}</p>
          {detailed.length ? (
            <p className="mt-6 flex flex-wrap items-center gap-x-5 text-[15px] text-ink-700">
              <span>{t("detailed")}</span>
              {detailed.map((competitor) => (
                <Link key={competitor.id} href={`/compare/${compareSlug(competitor)}`} className="inline-flex min-h-11 items-center font-bold text-ink-brand">
                  {page("vsLabel", { name: names(`${competitor.id}.name`) })}
                </Link>
              ))}
            </p>
          ) : null}
        </Container>
      </section>

      <section className="bg-stage py-14 min-[861px]:py-[72px] dark:bg-surface-muted">
        <Container>
          <h2 className={`${H2} mb-8`}>{t("tipsTitle")}</h2>
          <dl className="grid gap-x-14 gap-y-8 min-[761px]:grid-cols-2">
            {tips.map((tip) => (
              <div key={tip.title}>
                <dt className="mb-1.5 text-lg font-bold text-ink-900">{tip.title}</dt>
                <dd className="text-[15.5px] text-pretty text-ink-500">
                  <BidiText text={tip.body} />
                </dd>
              </div>
            ))}
          </dl>
          <Link href="/blog/best-ecommerce-platforms-egypt" className="mt-8 inline-flex min-h-11 items-center font-bold text-ink-brand">
            {t("guide")}
          </Link>
        </Container>
      </section>

      <RealStoresSection title={t("storesTitle")} />
      <FaqBlock items={t.raw("faq") as FaqItem[]} />
      <ClosingCta title={t("closingTitle")} body={t("closingBody")} secondary="pricing" />
    </>
  );
}
