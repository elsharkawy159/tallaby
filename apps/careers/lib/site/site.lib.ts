import type { Metadata } from "next";
import { say, type EmploymentType } from "@workspace/lib/careers";
import type { PublicJobPage } from "@workspace/lib/careers/server";
import { careersOrigin } from "@workspace/lib/storefront/platform-hosts";
import { localePath, type AppLocale } from "@/i18n/routing";

/** Addresses, and what search engines and link previews get. Pure. */

/** The address on tallaby.com's contact page. */
export const CONTACT_EMAIL = "omar@tallaby.com";
export const mailTo = (subject: string) => `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}`;

const url = (path: string, locale: AppLocale) => `${careersOrigin()}${localePath(path, locale)}`;

/** The page in each language, for hreflang and the sitemap. */
export const pageLanguages = (path: string) => ({ ar: url(path, "ar"), en: url(path, "en"), "x-default": url(path, "ar") });

/** Text without its tags, on one line. For descriptions only: it isn't safe HTML. */
export function excerpt(html: string, max = 155): string {
  const line = html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  if (line.length <= max) return line;
  const cut = line.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max - 30)).trimEnd()}…`;
}

export function pageMetadata({ path, locale, title, description, index = true }: { path: string; locale: AppLocale; title: string; description: string; index?: boolean }): Metadata {
  const languages = pageLanguages(path);
  return {
    title,
    description,
    robots: { index, follow: index },
    alternates: { canonical: languages[locale], ...(index && { languages }) },
    openGraph: { type: "website", url: languages[locale], title, description, siteName: locale === "ar" ? "وظائف طلبي" : "Tallaby Careers", locale: locale === "ar" ? "ar_EG" : "en_US" },
    twitter: { card: "summary", title, description },
  };
}

/** JSON for a script tag. `<` is escaped, so a text can't close the tag. */
export const jsonLd = (data: object) => JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c");

const GOOGLE_TYPES: Record<EmploymentType, string> = { full_time: "FULL_TIME", part_time: "PART_TIME", contract: "CONTRACTOR", freelance: "CONTRACTOR", hourly: "PART_TIME", internship: "INTERN" };
/** Google has no unit for a whole project, so that pay is left out. */
const GOOGLE_UNITS = { hour: "HOUR", day: "DAY", month: "MONTH", year: "YEAR", project: null } as const;

/** schema.org JobPosting for an open, listed job, else null. Says only what the page says. */
export function jobPosting(job: PublicJobPage, locale: AppLocale) {
  if (!job.open || job.unlisted) return null;
  const unit = job.pay && GOOGLE_UNITS[job.pay.period];
  const country = { "@type": "Country", name: job.country };
  return {
    "@type": "JobPosting",
    title: say(job.title, locale),
    description: say(job.description, locale),
    identifier: { "@type": "PropertyValue", name: "Tallaby", value: job.id },
    datePosted: job.publishedAt,
    ...(job.deadline && { validThrough: job.deadline }),
    employmentType: GOOGLE_TYPES[job.employmentType],
    hiringOrganization: { "@type": "Organization", name: "Tallaby", sameAs: "https://tallaby.com", logo: "https://tallaby.com/logo-primary.png" },
    // Only a job that is remote every day may say so.
    ...(job.workplaceType === "remote"
      ? { jobLocationType: "TELECOMMUTE", applicantLocationRequirements: country }
      : { jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", ...(job.location && { addressLocality: job.location }), addressCountry: job.country } } }),
    ...(job.vacancies > 1 && { totalJobOpenings: job.vacancies }),
    ...(job.pay && unit && { baseSalary: { "@type": "MonetaryAmount", currency: job.pay.currency, value: { "@type": "QuantitativeValue", ...(job.pay.min !== null && { minValue: job.pay.min }), ...(job.pay.max !== null && { maxValue: job.pay.max }), unitText: unit } } }),
    directApply: true,
    url: pageLanguages(`/jobs/${job.slug}`)[locale],
  };
}
