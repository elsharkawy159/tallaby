import type { ReactNode } from "react";
import { ChevronDown, CircleCheck } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { RealStoresSection } from "@/components/marketing/home/home-sections";
import { BidiText, ClosingCta, FaqBlock, PageTrail, type FaqItem } from "@/components/marketing/pages/content-blocks";
import { withPrices } from "@/components/marketing/pricing/with-prices";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { ForwardArrow } from "@/components/marketing/site/direction-icons";
import { Container, Num } from "@/components/marketing/site/layout-primitives";
import { getPageNow } from "@/lib/marketing/clock.server";
import { alternativesLinkTargets, compareSlug, factsCheckedOn, isComparePublic, type Competitor } from "@/lib/marketing/compare.lib";
import { getMarketingPriceVars } from "@/lib/marketing/exchange-rate.server";
import { formatLongDate } from "@/lib/marketing/format.lib";
import { PRICE_TOKENS } from "@/lib/marketing/pricing.lib";
import { CONTACT } from "@/lib/marketing/site.lib";
import { cn } from "@workspace/ui/lib/utils";
import { CompareSources } from "./compare-table";
import { KeyTable } from "./key-table";
import { MonthReceipts } from "./month-receipts.client";

const H2 = "text-[clamp(24px,3.2vw,36px)] leading-[1.35] font-bold text-balance text-ink-900";

/**
 * /alternatives/<id> (owner, 2027-01-01: simple enough to decide on): a month's
 * cost as two receipts, the rows that settle the choice, who each platform
 * suits, real stores, how to move, a few questions. Every fact about the other
 * platform comes from `compare.lib.ts`, with its sources one click away.
 */
export async function AlternativesPageView({ competitor }: { competitor: Competitor }) {
  const [locale, t, page, c, names, blocks, now] = await Promise.all([
    getLocale(),
    getTranslations("alternativesPage"),
    getTranslations("comparePage"),
    getTranslations(`competitors.${competitor.id}`),
    getTranslations("competitors"),
    getTranslations("contentPages"),
    getPageNow(),
  ]);
  const bidi = (part: string) => <BidiText text={part} />;
  const name = c("name");
  const dateOf = (iso: string) => formatLongDate(iso, locale);
  const date = dateOf(factsCheckedOn(competitor));
  const { receipt } = competitor;
  const saleFee = receipt?.saleFee ? (await getMarketingPriceVars(locale))[receipt.saleFee] : undefined;
  const others = alternativesLinkTargets(now).filter((other) => other.id !== competitor.id);
  const steps = [
    { title: t("steps.create.title"), body: t("steps.create.body", { name }) },
    { title: t("steps.products.title"), body: competitor.moveSteps === "shopify-import" ? t("steps.products.shopify") : t("steps.products.excel") },
    { title: t("steps.publish.title"), body: t("steps.publish.body") },
  ];
  const faq: FaqItem[] = [
    ...(c.raw("alternatives.faq") as FaqItem[]),
    { q: t("faq.free.q"), a: t("faq.free.a", PRICE_TOKENS) },
    { q: t("faq.how.q"), a: t("faq.how.a", { name, email: CONTACT.email }) },
  ];

  return (
    <>
      <PageTrail path={`/alternatives/${competitor.id}`} items={[{ label: t("crumb"), href: "/compare" }, { label: t("crumbEntry", { name }) }]} />

      <section className="pt-8 pb-14 min-[961px]:pt-14 min-[961px]:pb-20">
        <Container className="grid items-center gap-12 min-[961px]:grid-cols-2 min-[961px]:gap-16">
          <div>
            <h1 className="text-[clamp(32px,4.6vw,56px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.1] en:tracking-[-0.02em]">{t("title", { name })}</h1>
            <p className="mt-5 max-w-[560px] text-[clamp(16px,1.6vw,19px)] text-pretty text-ink-500">{withPrices(c("alternatives.intro", PRICE_TOKENS), bidi)}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <SignupTrigger>{blocks("createStore")}</SignupTrigger>
              <CtaButton asChild tone="outline">
                <a href="#differences">{t("seeDifferences")}</a>
              </CtaButton>
            </div>
            <p className="mt-5 max-w-[520px] text-[13.5px] text-pretty text-ink-500">{withPrices(t("topUpNote", PRICE_TOKENS))}</p>
          </div>
          {receipt ? (
            <MonthReceipts
              name={name}
              receipt={receipt}
              saleFee={saleFee}
              labels={{
                question: t("receipt.question"),
                subscription: t("receipt.subscription"),
                orderFees: t("receipt.orderFees"),
                saleFee: t("receipt.saleFee"),
                total: t("receipt.total"),
                free: t("receipt.free"),
                plus: t("receipt.plus"),
                competitorPlan: c("alternatives.plan"),
                note: t("receipt.note", { name, date }),
              }}
            />
          ) : null}
        </Container>
      </section>

      <section id="differences" className="scroll-mt-24 bg-stage py-14 min-[861px]:py-[72px] dark:bg-surface-muted">
        <Container className="max-w-[1120px]">
          <h2 className={cn(H2, "mb-6")}>{t("tableTitle", { name })}</h2>
          <KeyTable competitor={competitor} name={name} />
          {isComparePublic(competitor, undefined, now) ? (
            <Link href={`/compare/${compareSlug(competitor)}`} className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-[15px] font-bold text-ink-brand">
              {t("fullCompare", { name })}
              <ForwardArrow />
            </Link>
          ) : null}
        </Container>
      </section>

      <section className="py-14 min-[861px]:py-[72px]">
        <Container className="max-w-[1120px]">
          <h2 className={cn(H2, "mb-8")}>{t("fitTitle")}</h2>
          <div className="grid gap-10 min-[761px]:grid-cols-2 min-[761px]:gap-14">
            <FitList title={page("chooseTallaby")} items={c.raw("verdictTallaby") as string[]} ours />
            <FitList title={page("chooseCompetitor", { name })} items={c.raw("verdict") as string[]} />
          </div>
        </Container>
      </section>

      <RealStoresSection title={t("storesTitle")} />

      <section className="py-14 min-[861px]:py-[72px]">
        <Container className="max-w-[1120px]">
          <h2 className={cn(H2, "mb-8")}>{t("moveTitle", { name })}</h2>
          <ol className="grid gap-8 min-[861px]:grid-cols-3">
            {steps.map((step, i) => (
              <li key={step.title} className="border-t-2 border-tint-strong pt-5">
                <h3 className="mb-1.5 flex items-baseline gap-2.5 text-lg font-bold text-ink-900">
                  <Num className="text-ink-accent">{i + 1}</Num>
                  {step.title}
                </h3>
                <p className="text-[15px] text-pretty text-ink-500">
                  <BidiText text={step.body} />
                </p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <FaqBlock items={faq} />

      <Container className="max-w-[1120px] pb-14">
        {others.length ? (
          <nav aria-labelledby="other-alternatives" className="mb-8">
            <h2 id="other-alternatives" className="mb-4 text-xl font-bold text-ink-900">
              {t("othersTitle")}
            </h2>
            <ul className="flex flex-wrap gap-2.5">
              {others.map((other) => (
                <OtherLink key={other.id} href={`/alternatives/${other.id}`}>
                  {t("crumbEntry", { name: names(`${other.id}.name`) })}
                </OtherLink>
              ))}
              <OtherLink href="/compare">{t("allPlatforms")}</OtherLink>
            </ul>
          </nav>
        ) : null}
        <details className="group border-t border-line">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-[15px] font-bold text-ink-900 [&::-webkit-details-marker]:hidden">
            {t("sourcesSummary", { name, date })}
            <ChevronDown className="size-5 flex-none text-ink-500 transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <CompareSources competitor={competitor} name={name} dateOf={dateOf} />
        </details>
      </Container>

      <ClosingCta title={t("closingTitle")} body={t("closingBody")} />
    </>
  );
}

function FitList({ title, items, ours }: { title: string; items: string[]; ours?: boolean }) {
  return (
    <div>
      <h3 className="mb-4 text-[19px] font-bold text-ink-900">{title}</h3>
      <ul className="grid gap-3.5">
        {items.map((item) => (
          <li key={item} className="grid grid-cols-[24px_1fr] gap-2.5 text-[15.5px] text-pretty text-ink-700">
            <CircleCheck className={cn("mt-1 size-5", ours ? "text-ink-accent" : "text-ink-400")} aria-hidden />
            <span>{withPrices(item, (part) => <BidiText text={part} />)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function OtherLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className="inline-flex min-h-11 items-center rounded-full border border-tint-strong bg-surface px-4 text-sm font-semibold text-ink-900 transition-colors hover:border-ink-brand hover:no-underline">
        {children}
      </Link>
    </li>
  );
}
