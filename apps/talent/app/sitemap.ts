import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { jobSlug, serviceSlug } from "@workspace/lib/freelancers";
import { countFreelancerServices, listPublicJobPages, listPublicPages } from "@workspace/lib/freelancers/server";
import { categoryTotals, isIndexedCategory, isMarketplaceOpen, pageLanguages } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";
import { landingLanguages } from "./[locale]/(landing)/landing.lib";

/** What search engines may list, in both languages. Read when asked for: the site is built without a database. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const [pages, jobs, categories, counts] = await Promise.all([listPublicPages(), listPublicJobPages(), getCategories(), countFreelancerServices("")]);
  const totals = categoryTotals(categories, counts);
  const entry = (languages: ReturnType<typeof pageLanguages>, lastModified?: string) =>
    [languages.ar, languages.en].map((url) => ({ url, alternates: { languages }, ...(lastModified ? { lastModified: new Date(lastModified) } : {}) }));
  return [
    ...entry(landingLanguages()),
    ...(isMarketplaceOpen(counts) ? entry(pageLanguages("/")) : []),
    ...(pages.services.length > 0 ? ["/services", "/freelancers"].flatMap((path) => entry(pageLanguages(path))) : []),
    ...categories.filter(({ key }) => isIndexedCategory(totals[key])).flatMap(({ slug }) => entry(pageLanguages(`/categories/${slug}`))),
    ...pages.services.flatMap(({ title, shortId, updatedAt }) => entry(pageLanguages(`/services/${serviceSlug(title, shortId)}`), updatedAt)),
    ...(jobs.length > 0 ? entry(pageLanguages("/jobs")) : []),
    ...jobs.flatMap(({ title, shortId, updatedAt }) => entry(pageLanguages(`/jobs/${jobSlug(title, shortId)}`), updatedAt)),
    ...pages.freelancers.flatMap(({ username, updatedAt }) => entry(pageLanguages(`/freelancers/${username}`), updatedAt)),
  ];
}
