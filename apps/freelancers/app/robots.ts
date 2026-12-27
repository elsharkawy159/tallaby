import type { MetadataRoute } from "next";

/** Only sellers see freelancers, inside their dashboard. Nothing here is for search engines. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", disallow: "/" }] };
}
