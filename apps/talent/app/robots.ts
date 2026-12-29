import type { MetadataRoute } from "next";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";

/** Only the landing page is for search engines. Every other page is noindex, and the signed-in ones aren't worth a visit. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/en/dashboard"] }], sitemap: `${talentOrigin()}/sitemap.xml` };
}
