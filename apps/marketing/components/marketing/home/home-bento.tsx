import * as React from "react";
import { ArrowDown, Banknote, CircleCheck, LayoutDashboard, Lock, Megaphone, Package, ShoppingBag, Store, Truck } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@workspace/ui/lib/utils";
import { Container, Ltr, Section } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { Link } from "@/i18n/navigation";
import { getPageNow } from "@/lib/marketing/clock.server";
import { alternativesLinkTargets } from "@/lib/marketing/compare.lib";
import { HOME_BENTO_GRID, HOME_WIDE, HomeCard, HomeHeading, loop, MockChip, MockRow } from "./home-card";

/** "All in one": the dashboard's bar with the store's six parts under it. */
async function PlatformStage() {
  const t = await getTranslations("home.bento.mock");
  const parts = [
    { key: "store", icon: Store },
    { key: "products", icon: Package },
    { key: "orders", icon: ShoppingBag },
    { key: "payments", icon: Banknote },
    { key: "shipping", icon: Truck },
    { key: "marketing", icon: Megaphone },
  ] as const;
  return (
    <>
      <MockRow className="px-[18px] py-3.5 text-base">
        <LayoutDashboard className="size-5 text-ink-accent" />
        {t("dashboard")}
        <span className="ms-auto text-[13px] text-ok">{t("live")}</span>
      </MockRow>
      <div className="grid flex-1 auto-rows-fr grid-cols-2 gap-3">
        {parts.map((part) => (
          <div key={part.key} className="flex min-w-0 flex-col items-start gap-2 rounded-2xl border border-line bg-surface p-3.5 min-[901px]:flex-row min-[901px]:items-center min-[901px]:gap-3.5">
            <span className="grid size-11 flex-none place-items-center rounded-[13px] bg-tint-amber text-ink-accent">
              <part.icon className="size-5" />
            </span>
            <span className="min-w-0 leading-relaxed">
              <strong className="block text-base font-bold">{t(part.key)}</strong>
              <span className="text-[13px] text-ink-500">{t(`parts.${part.key}`)}</span>
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

/** Support: a question and the team's answer. */
async function SupportStage() {
  const t = await getTranslations("home.bento.mock");
  return (
    <>
      <span className="self-start rounded-[14px] rounded-ss-[4px] bg-teal-700 px-3.5 py-2 text-sm text-white">{t("supportAsk")}</span>
      <span className="self-end rounded-[14px] rounded-ee-[4px] border border-line bg-surface px-3.5 py-2 text-sm">{t("supportAnswer")}</span>
    </>
  );
}

/** Certified marketers: what they help with, no photos of people. */
async function MarketersStage() {
  const t = await getTranslations("home.bento.mock");
  return (
    <>
      {(["marketer1", "marketer2", "marketer3"] as const).map((key) => (
        <MockRow key={key}>
          {t(key)}
          <CircleCheck className="ms-auto size-5 flex-none text-ink-accent" />
        </MockRow>
      ))}
    </>
  );
}

/** Selling abroad: the store's currency. */
function WorldStage() {
  return (
    <div dir="ltr" className="grid grid-cols-2 gap-2.5 font-latin">
      {["EGP", "SAR", "AED", "USD"].map((currency, index) => (
        <MockChip key={currency} className={cn("justify-center py-2.5", index === 0 && "border-2 border-amber-600")}>
          {currency}
        </MockChip>
      ))}
    </div>
  );
}

/** Marketing: a campaign being sent. */
async function MarketingStage() {
  const t = await getTranslations("home.bento.mock");
  return (
    <MockRow className="flex-col items-stretch gap-0 p-4">
      <span className="flex justify-between gap-2">
        {t("campaign")}
        <Ltr className="font-latin">-10%</Ltr>
      </span>
      <span className="mt-3 mb-2 block h-2 rounded-full bg-bar">
        <span className="block h-full w-[72%]">
          <span style={loop(0, 5)} className="mk-fill block h-full rounded-full bg-amber-600" />
        </span>
      </span>
      <span className="text-[13px] font-medium text-ink-500">{t("sending")}</span>
    </MockRow>
  );
}

/** Import: three sources going into the store. */
async function ImportStage() {
  const t = await getTranslations("home.bento.mock");
  return (
    <>
      <div className="flex flex-wrap justify-center gap-1.5">
        {["Excel", "Shopify", t("productLink")].map((source) => (
          <MockChip key={source} className="px-[11px] py-1 text-[13px]">
            {source}
          </MockChip>
        ))}
      </div>
      <ArrowDown className="size-5 self-center text-ink-accent" />
      <span className="self-center rounded-full bg-teal-700 px-[22px] py-2 text-sm font-bold text-white">{t("yourStore")}</span>
    </>
  );
}

/** Ads: the pixel's events, fewer at each step. */
function AdsStage() {
  const events = [
    { name: "PageView", width: "w-24" },
    { name: "AddToCart", width: "w-[58px]" },
    { name: "Purchase", width: "w-[30px]" },
  ];
  return (
    <div dir="ltr" className="flex flex-col gap-2.5 font-latin">
      {events.map((event) => (
        <MockRow key={event.name}>
          <span className="size-2 flex-none rounded-full bg-ok" />
          {event.name}
          <span className={cn("ms-auto h-2 rounded-full bg-amber-600", event.width)} />
        </MockRow>
      ))}
    </div>
  );
}

/** Your own link: the store's address, then what makes it yours. */
async function DomainStage() {
  const t = await getTranslations("home.bento.mock");
  return (
    <>
      <MockRow dir="ltr" className="min-w-0 rounded-full px-5 py-3.5 font-latin text-[clamp(14px,1.4vw,18px)]">
        <Lock className="size-5 flex-none text-ok" />
        <span className="truncate">yourbrand.mytallaby.com</span>
      </MockRow>
      <div className="flex flex-wrap justify-center gap-2">
        <MockChip>{t("yourLogo")}</MockChip>
        <MockChip>
          {t("yourColors")}
          <span className="flex gap-[3px]">
            <i className="size-[13px] rounded-full bg-teal-700" />
            <i className="size-[13px] rounded-full bg-amber-600" />
            <i className="size-[13px] rounded-full bg-[#e2cbcb]" />
          </span>
        </MockChip>
        <MockChip>
          <Ltr className="font-latin">yourbrand.com</Ltr>
        </MockChip>
      </div>
    </>
  );
}

/**
 * "What is Tallaby?" as one bento of feature cards, each with a small coded
 * mock-up (redesigned 2026-12-26). Keeps the anchors #what-is-tallaby,
 * #features and #marketing (#ai is the Tallaby AI section).
 * The support and marketers cards are the owner's claims (2026-11-25).
 */
export async function HomeBento() {
  const [t, now] = await Promise.all([getTranslations("home.bento"), getPageNow()]);
  // A plain, server-rendered link to /alternatives/shopify, only while that page is public (#136).
  const shopifyAlternatives = alternativesLinkTargets(now).some((competitor) => competitor.id === "shopify");
  return (
    <Section id="what-is-tallaby" aria-labelledby="what-is-tallaby-title">
      <Container>
        <Reveal>
          <HomeHeading id="what-is-tallaby-title" kicker={t("kicker")} title={t("title")} description={t("lead")} centered />
        </Reveal>
        <div id="features" className={HOME_BENTO_GRID}>
          <HomeCard big title={t("platform.title")} body={t("platform.body")} stage={<PlatformStage />} />
          <HomeCard title={t("support.title")} body={t("support.body")} stage={<SupportStage />} />
          <HomeCard title={t("marketers.title")} body={t("marketers.body")} stage={<MarketersStage />} />
          <HomeCard title={t("world.title")} body={t("world.body")} stage={<WorldStage />} />
          <HomeCard id="marketing" title={t("marketing.title")} body={t("marketing.body")} stage={<MarketingStage />} />
          <HomeCard
            title={t("import.title")}
            body={
              <>
                {t("import.body")}
                {shopifyAlternatives ? (
                  <>
                    {" "}
                    <Link href="/alternatives/shopify" className="font-semibold text-ink-brand underline underline-offset-[5px]">
                      {t("import.shopifyLink")}
                    </Link>
                  </>
                ) : null}
              </>
            }
            stage={<ImportStage />}
          />
          <HomeCard title={t("ads.title")} body={t("ads.body")} stage={<AdsStage />} />
          <HomeCard
            title={t("domain.title")}
            body={t.rich("domain.body", { domain: (chunks) => <Ltr className="font-latin">{chunks}</Ltr> })}
            stage={<DomainStage />}
            className={HOME_WIDE}
          />
        </div>
      </Container>
    </Section>
  );
}
