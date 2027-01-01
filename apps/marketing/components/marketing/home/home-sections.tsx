import * as React from "react";
import {
  Activity,
  Banknote,
  Bot,
  Check,
  CreditCard,
  Globe,
  Headset,
  Import,
  LayoutTemplate,
  Mail,
  MousePointerClick,
  PackageOpen,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  TicketPercent,
  Truck,
  Wallet,
  WandSparkles,
  type LucideIcon,
} from "lucide-react";
import { WhatsAppIcon } from "@workspace/ui/components/whatsapp-icon";
import Image from "next/image";
import { getLocale, getTranslations } from "next-intl/server";
import { FREE_ORDER_FEE_PIASTRES } from "@workspace/lib/billing";
import { FaqAccordion, type FaqEntry } from "@/components/marketing/site/faq-accordion";
import { Container, Num, Section } from "@/components/marketing/site/layout-primitives";
import { Reveal } from "@/components/marketing/site/reveal.client";
import { richTags } from "@/components/marketing/site/rich-text";
import { SignupTrigger, SlugClaimForm } from "@/components/marketing/signup/signup-trigger.client";
import { PlanCards } from "@/components/marketing/pricing/plan-cards";
// Grid instead of carousel on the home page (owner, 2026-11-13); the carousel file stays so it can come back.
// import { TemplateCarousel } from "@/components/marketing/templates/template-carousel.client";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { withPrices } from "@/components/marketing/pricing/with-prices";
import { selectStoreLine } from "@/lib/marketing/recent-stores.lib";
import { CONTACT } from "@/lib/marketing/site.lib";
import { REAL_STORES_MAX, selectLogoStrip, selectTopStores } from "@/lib/marketing/store-directory.lib";
import { getDirectoryStores, getRecentStores } from "@/lib/marketing/stores.server";
import { getTemplateGallery } from "@/lib/marketing/templates.server";
import { themeDemoSrc } from "@workspace/lib/store-sites/theme-demo";
import type { GalleryEntry } from "@/lib/marketing/templates.lib";
import { themesUrl } from "@/lib/themes/themes-urls.lib";
import { Link } from "@/i18n/navigation";
import { HeroDemo } from "./hero-demo";
import { HomeHeading } from "./home-card";
import { homeThemeFilters, latestHomeTemplates } from "./home-templates.lib";
import { HomeThemes, type HomeThemeCard } from "./home-themes.client";
import { LiveStoreLine } from "./live-store-line.client";
import { NewOrderRow } from "./order-row";
import { StoreLogoStrip } from "./store-logo-strip";
import { RealStoresCarousel } from "./real-stores-carousel";
import { TopStoresGrid } from "./top-stores-grid";

/** One icon per `home.hero.marquee` item, by position (same order in ar and en; keep in step with the JSON). */
const MARQUEE_ICONS: readonly LucideIcon[] = [
  MousePointerClick, // Drag & Drop builder
  WandSparkles, // Tallaby AI writes your products
  Bot, // Claude and ChatGPT
  LayoutTemplate, // 100+ templates
  Banknote, // Cash on delivery
  CreditCard, // Paymob and Kashier
  Wallet, // InstaPay and wallets
  Truck, // Bosta
  Mail, // Email campaigns
  WhatsAppIcon, // WhatsApp follow-up
  ShoppingCart, // Unfinished orders
  ShieldCheck, // Fake order protection
  TicketPercent, // Discount codes
  Activity, // Meta Pixel and Conversions API
  PackageOpen, // Meta and Google catalogs
  Globe, // Your own domain
  Import, // Import from Shopify
  Headset, // 24-hour support
];

/** The "a new store opened … ago" badge above the hero title. Off for now (owner, 2026-12-05). */
const LIVE_STORE_LINE_ON: boolean = false;

export async function HomeHero() {
  // Prices in the home copy (and the hero demo's wallet) are `{orderFee}`-style tokens, in EGP.
  const [t, locale, recent] = await Promise.all([getTranslations("home.hero"), getLocale(), getRecentStores()]);
  const features = t.raw("marquee") as string[];
  // The second check is the Free plan's per-order fee in EGP, from the billing constant (owner, 2026-12-22),
  // and links to the pricing section below.
  const checks: { key: string; label: React.ReactNode; href?: string }[] = [
    { key: "check1", label: t("check1") },
    { key: "check2", label: t.rich("check2", { fee: FREE_ORDER_FEE_PIASTRES / 100, num: (chunks) => <Num>{chunks}</Num> }), href: "#pricing" },
    { key: "check3", label: t("check3") },
  ];
  const checkIcon = <Check className="size-5 shrink-0 text-ok" aria-hidden />;
  // Hidden for now (owner, 2026-12-05): flip LIVE_STORE_LINE_ON back to true to show it again.
  const showLine = LIVE_STORE_LINE_ON && selectStoreLine(recent.stores, recent.readAt).kind !== "none";

  return (
    // `data-home-hero`: marketing.css keeps the page's fog behind this section only.
    <section id="top" data-home-hero="" aria-labelledby="home-h1" className="relative overflow-hidden pt-10 pb-14 min-[641px]:pt-14 min-[641px]:pb-[72px]">
      <Container className="relative flex flex-col items-center text-center">
        {/* First thing in the hero, above the title (owner, 2026-11-06; was after the call to action),
            in a slot of fixed height so nothing moves when it changes. */}
        {showLine ? (
          <div className="mb-5 flex h-[38px] max-w-full justify-center min-[641px]:mb-6">
            <LiveStoreLine stores={recent.stores} readAt={recent.readAt} />
          </div>
        ) : null}
        <h1
          id="home-h1"
          className="max-w-[980px] text-[clamp(36px,4.8vw,68px)] leading-[1.3] font-bold text-balance text-ink-900 en:leading-[1.1] en:tracking-[-0.02em]"
        >
          {t.rich("title", { ...richTags, em: (chunks) => <em className="text-ink-accent not-italic">{chunks}</em> })}
        </h1>
        <p className="mx-auto mt-[18px] mb-[30px] max-w-[640px] text-[18px] text-balance text-ink-500">{t("lead")}</p>
        {/* A plain signup button; the AI composer that stood here is no longer shown (owner, 2026-11-10). */}
        <SignupTrigger className="h-[58px] max-w-full px-6 text-lg min-[400px]:px-10">{t("cta")}</SignupTrigger>
        <ul className="m-0 mt-6 flex list-none flex-wrap justify-center gap-x-7 gap-y-2 p-0 text-[16px] text-ink-700">
          {checks.map((check) => (
            <li key={check.key} className="flex items-center gap-2">
              {check.href ? (
                <a
                  href={check.href}
                  className="flex items-center gap-2 rounded-sm underline-offset-2 hover:text-ink-brand hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink-brand"
                >
                  {checkIcon}
                  <span>{check.label}</span>
                </a>
              ) : (
                <>
                  {checkIcon}
                  {check.label}
                </>
              )}
            </li>
          ))}
        </ul>
      </Container>

      <Container>
        <HeroDemo />
      </Container>

      {/* The first copy is a real list (visible text for readers and search engines); the second only closes the loop.
          Arabic pages move right, English left (owner, F-73). 120s (was the 60s default) so each item is easy to read. */}
      <div
        className="store-marquee mt-8 overflow-hidden min-[641px]:mt-10"
        dir="ltr"
        data-direction={locale === "ar" ? "rtl" : "ltr"}
        style={{ "--marquee-duration": "120s" } as React.CSSProperties}
      >
        <div className="store-marquee-track flex w-max">
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              aria-label={copy === 0 ? t("marqueeLabel") : undefined}
              aria-hidden={copy === 1 ? true : undefined}
              data-marquee-copy={copy === 1 ? "" : undefined}
              className="m-0 flex flex-none list-none gap-3 p-0 pe-3"
            >
              {features.map((label, index) => {
                const Icon = MARQUEE_ICONS[index] ?? Sparkles;
                return (
                  <li key={label} dir={locale === "ar" ? "rtl" : "ltr"} className="inline-flex h-[38px] items-center gap-2 rounded-full border border-line bg-surface px-3.5 text-sm whitespace-nowrap text-ink-900">
                    <Icon aria-hidden className="size-[17px] shrink-0 text-ink-accent" strokeWidth={2} />
                    {label}
                  </li>
                );
              })}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}

/** Real store logos right after the hero (owner, 2026-11-14); hidden until enough stores qualify (selectLogoStrip). */
export async function TrustedStoresSection() {
  const stores = selectLogoStrip(await getDirectoryStores());
  if (stores.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("home.trusted"), getLocale()]);
  return <StoreLogoStrip stores={stores} labels={{ title: t("title"), listLabel: t("listLabel") }} locale={locale} />;
}

/** The home page's top stores: hero photo cards with the store logo; hidden until enough stores qualify (selectTopStores). */
export async function TopStoresSection() {
  const stores = selectTopStores(await getDirectoryStores());
  if (stores.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("home.topStores"), getLocale()]);
  return (
    <TopStoresGrid
      stores={stores}
      labels={{ title: t("title"), body: t("body"), visit: t("visit") }}
      locale={locale}
    />
  );
}

/** The same stores as a full-width moving carousel, and more of them (alternatives pages, /compare, the platforms article). */
export async function RealStoresSection({ title }: { title: string }) {
  const stores = selectTopStores(await getDirectoryStores(), REAL_STORES_MAX);
  if (stores.length === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("home.topStores"), getLocale()]);
  return <RealStoresCarousel stores={stores} labels={{ kicker: t("kicker"), title, body: t("body"), visit: t("visit"), pause: t("pause"), play: t("play") }} locale={locale} />;
}

/**
 * Themes (owner's redesign, 2026-12-26): filter chips and a grid of cards, the 9 last added or
 * updated themes first (latestHomeTemplates; owner, 2026-12-08), then a link to the full gallery.
 * The heading keeps the old builder section's id for the "/#builder" links in the footer and feature pages.
 */
export async function TemplatesSection() {
  const locale = await getLocale();
  const [t, tt, entries] = await Promise.all([getTranslations("home.templates"), getTranslations("templates"), getTemplateGallery(locale)]);
  const latest = latestHomeTemplates(entries);
  const groups = homeThemeFilters(entries);
  const toCard = (entry: GalleryEntry): HomeThemeCard => ({
    id: entry.id,
    href: themesUrl(locale, `/themes/${entry.id}`),
    name: entry.name,
    tag: tt(`categories.${entry.category}`),
    linkLabel: tt("previewNamed", { name: entry.name }),
    badge: entry.price ? null : tt("detail.free"),
    shot: entry.shot,
    liveSrc: themeDemoSrc({ locale, key: entry.id, thumb: true, edition: entry.shot?.edition }),
  });
  const cards = [...new Map([...latest, ...groups.flatMap((group) => group.entries)].map((entry) => [entry.id, toCard(entry)])).values()];
  const filters = [
    { id: "all", label: t("all"), cardIds: latest.map((entry) => entry.id) },
    ...groups.map((group) => ({ id: group.category, label: tt(`categories.${group.category}`), cardIds: group.entries.map((entry) => entry.id) })),
  ];

  return (
    <Section id="templates" aria-labelledby="templates-title">
      <Container>
        <Reveal id="builder">
          <HomeHeading id="templates-title" title={t("title")} description={t("body", { count: entries.length })} centered className="mb-[26px]" />
        </Reveal>
        {latest.length ? <HomeThemes cards={cards} filters={filters} label={t("filter")} /> : null}
        <div className="mt-9 flex justify-center">
          <CtaButton asChild tone="outline" size="lg">
            <a href={themesUrl(locale, "/themes")} aria-label={t("moreCount", { count: entries.length })}>
              {t("more")}
            </a>
          </CtaButton>
        </div>
      </Container>
    </Section>
  );
}

/** The plan cards with their monthly / yearly switch, what a new seller worries about, then the links to the full comparisons. */
export async function PricingTeaser() {
  const t = await getTranslations("home.pricing");
  const linkClass = "text-ink-brand underline underline-offset-[6px] hover:text-ink-900";
  return (
    <Section id="pricing" data-home-scale aria-labelledby="pricing-title">
      <Container>
        <Reveal>
          <HomeHeading id="pricing-title" title={t("title")} description={t("body")} centered className="mb-9" />
        </Reveal>
        <PlanCards switches />
        <ul className="m-0 mt-8 flex list-none flex-wrap justify-center gap-x-7 gap-y-2.5 p-0 text-[16px]">
          {(["noCard", "switch", "noPercent"] as const).map((key) => (
            <li key={key} className="flex items-center gap-2">
              <Check className="size-5 flex-none text-ok" aria-hidden />
              {t(`calm.${key}`)}
            </li>
          ))}
        </ul>
        <p className="mt-4 flex flex-wrap justify-center gap-x-7 gap-y-2 text-[16px]">
          <Link href="/pricing" className={linkClass}>
            {t("comparePlans")}
          </Link>
          <Link href="/compare" className={linkClass}>
            {t("comparePlatforms")}
          </Link>
        </p>
      </Container>
    </Section>
  );
}

export async function HomeFaq() {
  const t = await getTranslations("home.faq");
  const items = (t.raw("items") as FaqEntry[]).map((item) => ({ q: item.q, a: withPrices(String(item.a)) }));
  return (
    <Section id="faq" data-home-scale aria-labelledby="faq-title">
      <Container className="grid gap-9 min-[901px]:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)] min-[901px]:gap-[72px]">
        <Reveal className="flex flex-col">
          <HomeHeading id="faq-title" title={t("title")} className="mb-0 max-[901px]:mb-0" description={t.rich("desc", { link: (chunks) => <a href={CONTACT.whatsapp} target="_blank" rel="noopener noreferrer" className="text-ink-brand underline-offset-2 hover:underline">{chunks}</a> })} />
          {/* Fills the empty height under the heading on wide screens only. */}
          <Image src="/marketing/home/home-faq.webp" alt="" width={440} height={440} unoptimized className="mt-7 hidden h-auto w-[210px] self-center min-[901px]:block" />
        </Reveal>
        <Reveal>
          <FaqAccordion items={items} openFirst />
        </Reveal>
      </Container>
    </Section>
  );
}

/** The closing band: the picture, then one message and the link field. Same verb as the hero's button: one call to action on the page. */
export async function FinalCta() {
  const t = await getTranslations("home.final");
  return (
    <section id="final" data-home-scale aria-labelledby="final-title" className="pt-4 pb-20">
      <Container>
        <Reveal className="flex flex-col items-center gap-7 rounded-card bg-teal-900 p-7 text-ink-on-dark min-[901px]:flex-row min-[901px]:gap-11 min-[901px]:p-[52px]">
          <div aria-hidden className="flex w-full max-w-[300px] flex-none flex-col items-center gap-4">
            <Image src="/marketing/home/home-cta.webp" alt="" width={440} height={325} unoptimized className="h-auto w-[210px]" />
            <NewOrderRow className="w-full rounded-xl" />
          </div>
          <div className="w-full min-w-0 flex-1">
            <h2 id="final-title" className="text-[clamp(28px,4vw,44px)] leading-[1.4] font-bold text-balance text-white en:leading-[1.2]">
              {t("title")}
            </h2>
            <p className="mt-1.5 mb-6 text-[18px]">{t("body")}</p>
            <SlugClaimForm className="max-w-none [&_label]:text-[16px]" submitLabel={t("cta")} />
          </div>
        </Reveal>
      </Container>
    </section>
  );
}
