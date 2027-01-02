import type { Metadata } from "next";
import {
  FinalCta,
  HomeFaq,
  HomeHero,
  PricingTeaser,
  TemplatesSection,
  TopStoresSection,
} from "@/components/marketing/home/home-sections";
import { HomeBento } from "@/components/marketing/home/home-bento";
// HomeTallabyPay and HomeApps are hidden for now (owner, 2026-12-24); add them back here and in the page.
import { HomeBuilder, HomeCustomers, HomeTallabyAi } from "@/components/marketing/home/home-product-sections";
import { HomeEcosystem } from "@/components/marketing/home/home-ecosystem";
import { HomePartners } from "@/components/marketing/home/home-partners";
import { HomeStats } from "@/components/marketing/home/home-stats";
import { HomeSteps } from "@/components/marketing/home/home-steps";
import { PauseOffscreen } from "@/components/marketing/home/pause-offscreen.client";
import { StickyCta } from "@/components/marketing/home/sticky-cta.client";
import { FaqJsonLd, ProductJsonLd } from "@/components/marketing/site/json-ld";
import { pageMetadata } from "@/lib/marketing/metadata.lib";
import { getMarketingPriceVars } from "@/lib/marketing/exchange-rate.server";

// Static HTML, rebuilt at most once a minute: the hero's live store line, Tallaby Pay's switch and the
// phone's templates are cached reads with `cacheLife("minute")`; the stats daily.

/** The home page's share image: the owner's 3D art with the white wordmark (public/marketing/home, 2026-11-16). */
const HOME_OG_IMAGE = { url: "/marketing/home/og-home.jpg", width: 1200, height: 630 };

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({ locale, page: "home", path: "/", absoluteTitle: true, values: await getMarketingPriceVars(locale, { isolate: false }), image: HOME_OG_IMAGE });
}

/** Section order: the owner's list (2026-11-25, kept 2027-01-02, when the product cards joined). */
export default function HomePage() {
  return (
    <>
      <ProductJsonLd page="home" path="/" />
      {/* The same questions as <HomeFaq />. */}
      <FaqJsonLd namespace="home.faq" />
      <HomeHero />
      <HomeStats />
      <HomePartners />
      {/* The store logos (TrustedStoresSection) are hidden for now (owner, 2026-11-25); add it back here and to the import. */}
      <HomeBento />
      <HomeSteps />
      <HomeEcosystem />
      {/* <HomeTallabyPay /> hidden (owner, 2026-12-24) */}
      <HomeBuilder />
      <HomeCustomers />
      <HomeTallabyAi />
      <TemplatesSection />
      <TopStoresSection />
      {/* <HomeApps /> hidden (owner, 2026-12-24) */}
      <PricingTeaser />
      <HomeFaq />
      <FinalCta />
      <StickyCta />
      <PauseOffscreen />
    </>
  );
}
