import type { MetadataRoute } from "next";
import { landingLanguages } from "./[locale]/(landing)/landing.lib";

export default function sitemap(): MetadataRoute.Sitemap {
  const languages = landingLanguages();
  return [languages.ar, languages.en].map((url) => ({ url, alternates: { languages } }));
}
