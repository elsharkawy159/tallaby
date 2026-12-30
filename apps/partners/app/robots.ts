import type { MetadataRoute } from "next";

/** Each page says itself whether it may be listed: only the landing page may, once joining is open. */
export default function robots(): MetadataRoute.Robots {
  return { rules: [{ userAgent: "*", allow: "/", disallow: ["/api/"] }] };
}
