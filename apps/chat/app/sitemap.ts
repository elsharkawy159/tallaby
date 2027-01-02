import type { MetadataRoute } from "next";
import { chatOrigin } from "@workspace/lib/storefront/platform-hosts";

/** The landing page, in both languages: the only page search engines are asked to show. */
export default function sitemap(): MetadataRoute.Sitemap {
  const ar = `${chatOrigin()}/start`;
  const en = `${chatOrigin()}/en/start`;
  return [ar, en].map((url) => ({ url, alternates: { languages: { ar, en } } }));
}
