import type { Metadata } from "next";
import { ArrowUpRight, Check, Code, Megaphone, TrendingUp, UserRound, Video } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { BASIC_MONTHLY_PIASTRES, PRO_MONTHLY_PIASTRES } from "@workspace/lib/billing";
import { planName } from "@workspace/lib/plans";
import { REFERRAL_EARN_MONTHS, REFERRAL_MIN_PAYOUT_PIASTRES, REFERRAL_RATE_PERCENT, commissionPiastres, fromPiastres } from "@workspace/lib/referrals";
import { partnersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { PageTrail, faqSchema } from "@/components/marketing/pages/content-blocks";
import { PartnerDashboardMock } from "@/components/marketing/partners/partner-dashboard-mock";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { FaqAccordion } from "@/components/marketing/site/faq-accordion";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container, Num, Section, SectionHeading } from "@/components/marketing/site/layout-primitives";
import { PageHero } from "@/components/marketing/site/page-hero";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { IconTile } from "@/components/marketing/site/site-card";
import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/marketing/metadata.lib";
import { formatEgpPrice } from "@/lib/marketing/pricing.lib";

/**
 * /partners: the partner program (ROADMAP.md F-218), in place of /affiliates,
 * which redirects here. Its terms were approved in F-37a, 20 % for a year since
 * 2026-12-29 (F-37i). Every amount is computed from the program's own rate and
 * the plan prices; there are no levels or bonuses. Anyone joins at
 * partners.tallaby.com, where the link is (F-202).
 */

const RATE = `${REFERRAL_RATE_PERCENT}%`;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "partners", path: "/partners" });
}

/** What one seller on a plan is worth to a partner, in piastres. */
const monthlyCommission = (pricePiastres: number) => commissionPiastres(fromPiastres(pricePiastres));
const PLAN_ROWS = [
  { id: "basic", price: BASIC_MONTHLY_PIASTRES },
  { id: "pro", price: PRO_MONTHLY_PIASTRES },
] as const;
const SELLER_COUNTS = [1, 5, 10, 30, 50];

const PEOPLE = [
  { id: "agencies", icon: Megaphone },
  { id: "freelancers", icon: UserRound },
  { id: "mediaBuyers", icon: TrendingUp },
  { id: "developers", icon: Code },
  { id: "creators", icon: Video },
] as const;
const DASHBOARD_POINTS = ["link", "sellers", "followUp", "money"] as const;

export default async function PartnersPage() {
  const [t, locale] = await Promise.all([getTranslations("partners"), getLocale()]);
  const egp = (piastres: number) => formatEgpPrice(piastres, locale);
  const em = { em: (chunks: React.ReactNode) => <em>{chunks}</em> };

  const facts = [t("hero.facts.0"), t("hero.facts.1"), t("hero.facts.2", { minimum: egp(REFERRAL_MIN_PAYOUT_PIASTRES) })];
  const steps = t.raw("how.steps") as { title: string; body: string }[];
  const terms = t.raw("terms.items") as string[];
  const faq = t.raw("faq.items") as { q: string; a: string }[];
  const plusShare = monthlyCommission(BASIC_MONTHLY_PIASTRES);

  const joinButton = (tone: "amber" | "dark") => (
    <CtaButton asChild tone={tone}>
      <a href={`${partnersOrigin()}${locale === "ar" ? "" : `/${locale}`}`}>
        {t("join")}
        <ArrowUpRight className="rtl:-scale-x-100" aria-hidden />
      </a>
    </CtaButton>
  );

  return (
    <>
      <JsonLd data={faqSchema(faq)} />
      <PageTrail items={[{ label: t("crumb") }]} path="/partners" />
      <PageHero
        eyebrow={t("hero.eyebrow")}
        title={t.rich("hero.title", { ...em, rate: RATE })}
        lead={t("hero.lead", { rate: RATE })}
        className="sm:pt-12"
        aside={
          <div className="rounded-band bg-teal-900 p-6 text-white shadow-stage sm:p-9">
            <p className="text-[15px] font-semibold text-mist">{t("card.title", { plan: planName("basic") })}</p>
            <dl className="m-0 mt-5 grid gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <dt className="text-[15px] text-white/80">{t("card.pays")}</dt>
                <dd className="m-0 text-lg font-bold tabular-nums">{egp(BASIC_MONTHLY_PIASTRES)}</dd>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/15 pt-4">
                <dt className="text-[15px] text-white/80">{t("card.share")}</dt>
                <dd className="m-0 text-lg font-bold text-amber-300 tabular-nums">{egp(plusShare)}</dd>
              </div>
            </dl>
            <div role="img" aria-label={t("card.months")} className="mt-7 grid grid-cols-12 gap-1 sm:gap-1.5">
              {Array.from({ length: REFERRAL_EARN_MONTHS }, (_, month) => (
                <span key={month} className="flex flex-col items-center gap-1.5">
                  <span className="h-12 w-full rounded-md bg-amber-500 sm:h-16" />
                  <Num className="text-[11px] text-white/70">{month + 1}</Num>
                </span>
              ))}
            </div>
            <div className="mt-6 flex flex-wrap items-baseline justify-between gap-x-4 border-t border-white/15 pt-5">
              <span className="text-[15px] font-semibold">{t("card.total")}</span>
              <b className="text-[clamp(26px,4vw,38px)] leading-tight text-amber-300 tabular-nums">{egp(plusShare * REFERRAL_EARN_MONTHS)}</b>
            </div>
          </div>
        }
      >
        <div className="mt-7 flex flex-wrap gap-2.5">
          {joinButton("amber")}
          <CtaButton asChild tone="outline">
            <a href="#how">{t("hero.how")}</a>
          </CtaButton>
        </div>
        <ul className="m-0 mt-6 flex list-none flex-wrap gap-x-5 gap-y-2 p-0 text-[15px] text-ink-700">
          {facts.map((fact) => (
            <li key={fact} className="flex items-center gap-2">
              <Check className="size-[18px] flex-none text-ink-accent" aria-hidden />
              {fact}
            </li>
          ))}
        </ul>
      </PageHero>

      <Section aria-labelledby="people-title">
        <Container className="grid gap-x-14 gap-y-2 min-[1081px]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
          <Reveal>
            <SectionHeading id="people-title" title={t("people.title")} description={t("people.lead")} className="mb-6" />
          </Reveal>
          <ul className="m-0 list-none divide-y divide-line border-y border-line p-0">
            {PEOPLE.map((person) => (
              <li key={person.id} className="flex items-start gap-4 py-5">
                <IconTile>
                  <person.icon aria-hidden />
                </IconTile>
                <div className="min-w-0">
                  <h3 className="text-[18px] leading-snug font-bold text-ink-900">{t(`people.items.${person.id}.title`)}</h3>
                  <p className="mt-1 text-[15px] text-pretty text-ink-500">{t(`people.items.${person.id}.body`)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section id="how" aria-labelledby="how-title" className="scroll-mt-20">
        <Container>
          <Reveal>
            <SectionHeading id="how-title" title={t("how.title")} />
          </Reveal>
          <ol className="m-0 grid list-none gap-8 p-0 min-[641px]:grid-cols-2 min-[1081px]:grid-cols-4 min-[1081px]:gap-6">
            {steps.map((step, index) => (
              <li key={step.title} className="border-t-2 border-line-strong pt-5">
                <Num className="text-sm font-bold text-ink-accent">{index + 1}</Num>
                <h3 className="mt-1 text-[19px] leading-snug font-bold text-ink-900">{step.title}</h3>
                <p className="mt-1.5 text-[15px] text-pretty text-ink-500">{step.body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      <Section aria-labelledby="earnings-title">
        <Container>
          <Reveal>
            <SectionHeading id="earnings-title" title={t("earnings.title")} description={t("earnings.lead")} />
          </Reveal>
          <div className="overflow-hidden rounded-card-lg border border-line bg-surface shadow-soft">
            <table aria-labelledby="earnings-title" className="w-full border-collapse text-start">
              <thead>
                <tr className="bg-tint text-ink-900">
                  <th scope="col" className="px-3 py-4 text-start text-sm font-bold sm:px-7">
                    {t("earnings.sellers")}
                  </th>
                  {PLAN_ROWS.map((plan) => (
                    <th key={plan.id} scope="col" className="px-3 py-4 text-start font-bold sm:px-7">
                      <span className="block font-latin text-[17px]">{planName(plan.id)}</span>
                      <span className="block text-[13px] font-medium text-ink-500">
                        {egp(plan.price)} {t("earnings.month")}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SELLER_COUNTS.map((count) => (
                  <tr key={count} className="border-t border-line">
                    <th scope="row" className="px-3 py-4 text-start text-[15px] font-semibold text-ink-900 sm:px-7">
                      {t("earnings.count", { count })}
                    </th>
                    {PLAN_ROWS.map((plan) => {
                      const month = monthlyCommission(plan.price) * count;
                      return (
                        <td key={plan.id} className="px-3 py-4 sm:px-7">
                          <span className="block text-[15px] font-bold text-ink-900 tabular-nums sm:text-lg">
                            {egp(month)} <span className="text-[13px] font-medium text-ink-500 max-[640px]:block">{t("earnings.month")}</span>
                          </span>
                          <span className="block text-[13px] text-ink-500 tabular-nums sm:text-sm">{t("earnings.year", { amount: egp(month * REFERRAL_EARN_MONTHS) })}</span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-[760px] text-sm text-pretty text-ink-500">{t("earnings.note")}</p>
        </Container>
      </Section>

      <Section aria-labelledby="dashboard-title">
        <Container className="grid items-center gap-10 min-[1081px]:grid-cols-2 min-[1081px]:gap-14">
          <Reveal>
            <SectionHeading id="dashboard-title" title={t("dashboard.title")} description={t("dashboard.lead")} className="mb-7" />
            <dl className="m-0 grid gap-x-8 gap-y-6 min-[641px]:grid-cols-2">
              {DASHBOARD_POINTS.map((point) => (
                <div key={point}>
                  <dt className="text-[17px] leading-snug font-bold text-ink-900">{t(`dashboard.items.${point}.title`)}</dt>
                  <dd className="m-0 mt-1 text-[15px] text-pretty text-ink-500">{t(`dashboard.items.${point}.body`)}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
          <PartnerDashboardMock />
        </Container>
      </Section>

      <Section aria-labelledby="terms-title">
        <Container>
          <Reveal>
            <SectionHeading id="terms-title" title={t("terms.title")} className="mb-8" />
          </Reveal>
          <ul className="m-0 list-none gap-x-14 p-0 min-[861px]:columns-2">
            {terms.map((term) => (
              <li key={term} className="flex break-inside-avoid gap-3 pb-5 text-[15px] text-pretty text-ink-700">
                <Check className="mt-1 size-[18px] flex-none text-ink-accent" aria-hidden />
                <span>{term}</span>
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section aria-labelledby="faq-title">
        <Container className="grid gap-x-14 gap-y-2 min-[1081px]:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
          <Reveal>
            <SectionHeading id="faq-title" title={t("faq.title")} className="mb-6" />
          </Reveal>
          <FaqAccordion items={faq} openFirst />
        </Container>
      </Section>

      <section aria-labelledby="company-title" className="pb-10">
        <Container>
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-card-lg border border-line bg-tint p-6 sm:p-8">
            <div className="max-w-[680px]">
              <h2 id="company-title" className="text-[22px] leading-snug font-bold text-ink-900">
                {t("company.title")}
              </h2>
              <p className="mt-1.5 text-[15px] text-pretty text-ink-700">{t("company.body")}</p>
            </div>
            <CtaButton asChild tone="outline">
              <Link href="/contact">{t("company.action")}</Link>
            </CtaButton>
          </div>
        </Container>
      </section>

      <CtaBand title={t("band.title")} body={t("band.body")} action={joinButton("dark")} />
    </>
  );
}
