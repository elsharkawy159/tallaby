import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listOpenJobs } from "@workspace/lib/careers/server";
import { pageLanguages } from "@/lib/site/site.lib";

/** The pages, and every open job that isn't unlisted. Read when asked for: the site is built without a database. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const entry = (path: string, lastModified?: string) => {
    const languages = pageLanguages(path);
    return [languages.ar, languages.en].map((url) => ({ url, alternates: { languages }, ...(lastModified && { lastModified: new Date(lastModified) }) }));
  };
  return [...["/", "/jobs", "/privacy"].flatMap((path) => entry(path)), ...(await listOpenJobs()).flatMap(({ slug, publishedAt }) => entry(`/jobs/${slug}`, publishedAt))];
}
