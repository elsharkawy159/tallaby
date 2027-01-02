import { careersOrigin, chatOrigin, partnersOrigin, souqOrigin, talentOrigin } from "@workspace/lib/storefront/platform-hosts";
import { appsUrl } from "@/lib/apps-site/apps-urls.lib";
import { docsUrl } from "@/lib/docs/docs-urls.lib";

/**
 * Tallaby's products as coloured cards, on the home page and /ecosystem
 * (owner, 2027-01-02). Words are `ecosystem.products.<id>`, pictures are
 * public/marketing/ecosystem/<id>.webp. A card keeps its own colours in dark
 * mode: `ink` must read on `bg` (4.5:1, tested).
 */
export const ECOSYSTEM_PRODUCTS = [
  { id: "store", bg: "#145163", ink: "#ffffff", dark: true },
  { id: "pay", bg: "#fdb640", ink: "#3a2400" },
  { id: "ship", bg: "#bfe5d2", ink: "#0f3d2c" },
  { id: "confirmation", bg: "#1f6b4a", ink: "#ffffff", dark: true },
  { id: "funnel", bg: "#f8ac98", ink: "#4a1508" },
  { id: "domain", bg: "#abdae8", ink: "#0d3743" },
  { id: "souq", bg: "#f5dc7c", ink: "#3d3000" },
  { id: "careers", bg: "#cfc0f3", ink: "#2c1a5c" },
  { id: "chat", bg: "#4b2f6b", ink: "#ffffff", dark: true },
  { id: "partners", bg: "#eee3cd", ink: "#45310f" },
] as const satisfies readonly { id: string; bg: string; ink: string; dark?: boolean }[];

export type EcosystemProduct = (typeof ECOSYSTEM_PRODUCTS)[number];
export type EcosystemProductId = EcosystemProduct["id"];

/** Every card, without Tallaby Pay while its switch is off. */
export function ecosystemProducts(payLive: boolean): EcosystemProduct[] {
  return ECOSYSTEM_PRODUCTS.filter((product) => product.id !== "pay" || payLive);
}

/** The home page of a Tallaby site whose Arabic is unprefixed. */
const siteHome = (origin: string, locale: string) => (locale === "ar" ? origin : `${origin}/${locale}`);

/** Where a card leads: a tallaby.com path, or another Tallaby site in the visitor's language. */
export function ecosystemHref(id: EcosystemProductId, locale: string): string {
  switch (id) {
    case "store":
      return "/features/store-design";
    case "pay":
      return appsUrl(locale, "/tallaby-pay");
    case "ship":
      return "/features/shipping";
    case "confirmation":
      return appsUrl(locale, "/whatsapp");
    case "funnel":
      return "/features/offers-and-coupons";
    case "domain":
      return "/features/custom-domain";
    case "souq":
      return siteHome(souqOrigin(), locale);
    case "careers":
      return siteHome(careersOrigin(), locale);
    case "chat":
      return siteHome(chatOrigin(), locale);
    case "partners":
      return siteHome(partnersOrigin(), locale);
  }
}

/** One order's way through the products, in order. Words are `ecosystem.journey.steps.<id>`. */
export const ECOSYSTEM_JOURNEY = [
  { id: "find", products: ["store", "domain", "souq"] },
  { id: "order", products: ["funnel", "pay"] },
  { id: "confirm", products: ["confirmation"] },
  { id: "deliver", products: ["ship"] },
] as const satisfies readonly { id: string; products: readonly EcosystemProductId[] }[];

/** The other Tallaby sites a seller uses. Words are `ecosystem.more.items.<id>`. */
export function ecosystemMore(locale: string) {
  return [
    { id: "themes", href: "/themes" },
    { id: "apps", href: appsUrl(locale, "/") },
    { id: "freelancers", href: `${siteHome(talentOrigin(), locale)}/freelancers` },
    { id: "developers", href: docsUrl(locale, "/developers/overview") },
    { id: "docs", href: docsUrl(locale, "/") },
    { id: "changelog", href: "/changelog" },
  ] as const;
}
