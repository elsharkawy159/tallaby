import type { Metadata } from "next";
import { Rss } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { cn } from "@workspace/ui/lib/utils";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { ChangelogArt, ChangelogKindBadge } from "@/components/marketing/changelog/changelog-parts";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { PageHero } from "@/components/marketing/site/page-hero";
import { richTags } from "@/components/marketing/site/rich-text";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { changelogMonths, formatChangelogMonth } from "@/lib/changelog/changelog.lib";
import { getChangelogEntries } from "@/lib/changelog/changelog.server";
import { formatLongDate } from "@/lib/marketing/format.lib";
import { localizedUrl, pageMetadata } from "@/lib/marketing/metadata.lib";
import { breadcrumbSchema, organizationReference } from "@/lib/marketing/structured-data.lib";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const [base, t] = await Promise.all([pageMetadata({ locale, page: "changelog", path: "/changelog" }), getTranslations({ locale, namespace: "changelog" })]);
  return {
    ...base,
    alternates: {
      ...base.alternates,
      types: { "application/rss+xml": [{ url: localizedUrl(locale, "/changelog/rss.xml"), title: t("rss") }] },
    },
  };
}

export default async function ChangelogPage({ params }: Props) {
  const { locale } = await params;
  const [t, tm] = await Promise.all([getTranslations("changelog"), getTranslations("meta")]);
  const entries = getChangelogEntries(locale);
  const pageUrl = localizedUrl(locale, "/changelog");

  const collection = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: tm("changelog.title"),
    description: tm("changelog.description"),
    url: pageUrl,
    inLanguage: locale,
    publisher: organizationReference(),
    mainEntity: {
      "@type": "ItemList",
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      numberOfItems: entries.length,
      itemListElement: entries.map((entry, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: localizedUrl(locale, `/changelog/${entry.slug}`),
        name: entry.title,
      })),
    },
  };
  const breadcrumbs = breadcrumbSchema([
    { name: tm("siteName"), url: localizedUrl(locale, "/") },
    { name: tm("changelog.title"), url: pageUrl },
  ]);

  let index = 0;

  return (
    <>
      <JsonLd data={collection} />
      <JsonLd data={breadcrumbs} />
      <PageHero eyebrow={t("eyebrow")} title={t.rich("title", richTags)} lead={t("lead")} centered>
        <a
          href={`${locale === routing.defaultLocale ? "" : `/${locale}`}/changelog/rss.xml`}
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-brand hover:text-ink-900"
        >
          <Rss className="size-4" aria-hidden />
          {t("rss")}
        </a>
      </PageHero>

      <Container className="pb-16">
        <ol aria-label={t("timeline")} className="relative mx-auto max-w-[1080px]">
          {/* The line: at the start edge on phones, in the middle from md. */}
          <span aria-hidden className="absolute inset-y-0 start-[11px] w-0.5 rounded-full bg-line-strong md:start-auto md:left-1/2 md:-translate-x-1/2" />
          {changelogMonths(entries).map(({ month, entries: inMonth }) => (
            <MonthGroup key={month} label={formatChangelogMonth(month, locale)}>
              {inMonth.map((entry, inMonthIndex) => {
                const i = index++;
                return (
                  // From md, an entry after the month's first rises beside the one before it, so the two sides interleave.
                  <li key={entry.slug} className={cn("relative ps-10 pb-8 md:grid md:grid-cols-2 md:gap-x-16 md:ps-0 md:pb-10", inMonthIndex > 0 && "md:-mt-24")}>
                    <span
                      aria-hidden
                      className="absolute top-7 start-1.5 size-3.5 rounded-full border-[3px] border-surface bg-amber-600 shadow-[0_0_0_2px_var(--color-amber-600)] md:start-auto md:left-1/2 md:-translate-x-1/2"
                    />
                    <article className={i % 2 === 1 ? "md:col-start-2" : "md:col-start-1"}>
                      <Link
                        href={`/changelog/${entry.slug}`}
                        className="group flex gap-4 rounded-card border border-line bg-surface p-3.5 text-body shadow-soft transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:text-body hover:no-underline hover:shadow-raise focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-4"
                      >
                        <ChangelogArt entry={entry} alt="" priority={i === 0} sizes="(min-width: 640px) 136px, 96px" className="w-24 flex-none self-start sm:w-[136px]" />
                        <div className="flex min-w-0 flex-col gap-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-400">
                            <ChangelogKindBadge kind={entry.kind} label={t(`kind.${entry.kind}`)} />
                            <time dateTime={entry.date}>{formatLongDate(entry.date, locale)}</time>
                          </div>
                          <h3 className="text-[17px] leading-[1.45] font-bold text-ink-900 group-hover:text-ink-brand sm:text-lg en:leading-[1.3]">{entry.title}</h3>
                          <p className="text-sm leading-[1.7] text-ink-500 en:leading-[1.55]">{entry.summary}</p>
                        </div>
                      </Link>
                    </article>
                  </li>
                );
              })}
            </MonthGroup>
          ))}
        </ol>
      </Container>

      <CtaBand title={t("band.title")} body={t("band.body")} action={<SignupTrigger tone="dark" />} />
    </>
  );
}

/** A month heading on the line, then that month's entries (still items of the one list). */
function MonthGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <li className="relative pb-6 ps-10 md:flex md:justify-center md:ps-0">
        <h2 className="relative inline-flex rounded-full border border-line-strong bg-surface px-4 py-1.5 text-sm font-bold text-ink-900 shadow-soft">{label}</h2>
      </li>
      {children}
    </>
  );
}
