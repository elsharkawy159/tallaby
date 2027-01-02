import type { MetadataRoute } from "next";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";

/** Signed-in pages and the chat's frame say `noindex` themselves, so they aren't blocked here. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: `${chatOrigin()}/sitemap.xml` };
}
