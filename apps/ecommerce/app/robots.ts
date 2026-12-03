import type { MetadataRoute } from "next";
import { accountRobots } from "@/lib/sitemap/robots.lib";

/**
 * account.<root>'s robots.txt: it also keeps crawlers off the one-time
 * download links (F-108c). Store hosts never reach this file: proxy.ts
 * rewrites their /robots.txt to the store's own (P5-04,
 * app/[locale]/storefront/[subdomain]/robots.txt).
 */
export default function robots(): MetadataRoute.Robots {
  return accountRobots();
}
