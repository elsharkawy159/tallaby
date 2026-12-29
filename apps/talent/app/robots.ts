import type { MetadataRoute } from "next";
import { talentOrigin } from "@workspace/lib/storefront/platform-hosts";

/** Each public page says itself whether it may be listed. The signed-in ones aren't worth a visit. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/dashboard", "/en/dashboard", "/chat", "/en/chat"] }], sitemap: `${talentOrigin()}/sitemap.xml` };
}
