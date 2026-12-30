import type { MetadataRoute } from "next";
import { careersOrigin } from "@workspace/lib/storefront/platform-hosts";

/** Each page says itself whether it may be listed. The signed-in ones aren't worth a visit. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/team", "/en/team", "/login", "/en/login"] }], sitemap: `${careersOrigin()}/sitemap.xml` };
}
