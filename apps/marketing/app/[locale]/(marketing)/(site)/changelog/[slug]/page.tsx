import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { ShareBar } from "@/components/marketing/blog/article-tools.client";
import { ChangelogArt, ChangelogKindBadge } from "@/components/marketing/changelog/changelog-parts";
import { Breadcrumb } from "@/components/marketing/site/breadcrumb";
import { CtaBand } from "@/components/marketing/site/cta-band";
import { CtaButton } from "@/components/marketing/site/cta-button";
import { BackArrow, ForwardArrow } from "@/components/marketing/site/direction-icons";
import { JsonLd } from "@/components/marketing/site/json-ld";
import { Container } from "@/components/marketing/site/layout-primitives";
import { SignupTrigger } from "@/components/marketing/signup/signup-trigger.client";
import { docsUrl } from "@/lib/docs/docs-urls.lib";
import { changelogNeighbours } from "@/lib/changelog/changelog.lib";
import { getChangelogEntries, getChangelogEntry, renderChangelogMarkdown } from "@/lib/changelog/changelog.server";
import { formatLongDate } from "@/lib/marketing/format.lib";
import { localizedUrl, pageMetadata } from "@/lib/marketing/metadata.lib";
import { breadcrumbSchema, organizationReference } from "@/lib/marketing/structured-data.lib";

type Props = { params: Promise<{ locale: string; slug: string }> };

/** Every entry exists in both languages (changelog.test.ts), so the Arabic list names them all. */
export function generateStaticParams() {
  return getChangelogEntries(routing.defaultLocale).map(({ slug }) => ({ slug }));
}

/** The card is 1080×1080; with none yet, the site's default share image. */
const CARD_SIZE = 1080;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const entry = getChangelogEntry(locale, slug);
  if (!entry) return {};
  const image = entry.image ? { url: entry.image, width: CARD_SIZE, height: CARD_SIZE } : undefined;
  const base = await pageMetadata({ locale, page: "changelog", path: `/changelog/${slug}`, image });
  const { title, summary: description } = entry;
  return {
    ...base,
    title,
    description,
    openGraph: { ...base.openGraph, type: "article", title, description, publishedTime: entry.date },
    twitter: { ...base.twitter, title, description },
  };
}

const PROSE =
  "text-[17px] leading-[1.95] text-ink-700 en:leading-[1.75] [&_a]:font-semibold [&_a]:text-ink-brand [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-10 [&_h2]:mb-3 [&_h2]:text-[24px] [&_h2]:leading-[1.4] [&_h2]:font-bold [&_h2]:text-ink-900 [&_h2:first-child]:mt-0 [&_li]:mb-1.5 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:ps-6 [&_p]:mb-4 [&_strong]:text-ink-900 [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:ps-6";

export default async function ChangelogEntryPage({ params }: Props) {
  const { locale, slug } = await params;
  const entry = getChangelogEntry(locale, slug);
  if (!entry) notFound();

  const [t, tm] = await Promise.all([getTranslations("changelog"), getTranslations("meta")]);
  const { newer, older } = changelogNeighbours(getChangelogEntries(locale), slug);
  const url = localizedUrl(locale, `/changelog/${slug}`);
  const imageAlt = t("entry.imageAlt", { title: entry.title });

  const posting = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: entry.title,
    description: entry.summary,
    ...(entry.image ? { image: [localizedUrl(routing.defaultLocale, entry.image)] } : {}),
    datePublished: entry.date,
    dateModified: entry.date,
    inLanguage: locale,
    author: organizationReference(),
    publisher: organizationReference(),
    mainEntityOfPage: url,
  };
  const breadcrumbs = breadcrumbSchema([
    { name: tm("siteName"), url: localizedUrl(locale, "/") },
    { name: tm("changelog.title"), url: localizedUrl(locale, "/changelog") },
    { name: entry.title, url },
  ]);

  return (
    <>
      <JsonLd data={posting} />
      <JsonLd data={breadcrumbs} />

      <Container className="pt-11 pb-16 sm:pt-14">
        <Breadcrumb items={[{ label: t("eyebrow"), href: "/changelog" }, { label: entry.title }]} className="mb-8" />
        <article className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
          <div className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center gap-2.5 text-sm text-ink-400">
              <ChangelogKindBadge kind={entry.kind} label={t(`kind.${entry.kind}`)} />
              <time dateTime={entry.date}>{formatLongDate(entry.date, locale)}</time>
            </div>
            <h1 className="max-w-[820px] text-[clamp(30px,4.4vw,50px)] leading-[1.35] font-bold text-balance text-ink-900 en:leading-[1.1] en:tracking-[-0.02em]">
              {entry.title}
            </h1>
            <p className="mt-5 max-w-[700px] text-[19px] leading-[1.8] text-pretty text-ink-500 en:leading-[1.6]">{entry.summary}</p>

            <ChangelogArt entry={entry} alt={imageAlt} priority sizes="(min-width: 640px) 380px, 100vw" className="mt-8 max-w-[380px] shadow-raise lg:hidden" />

            <div className={`mt-10 max-w-[700px] ${PROSE}`} dangerouslySetInnerHTML={{ __html: renderChangelogMarkdown(entry.body) }} />

            {entry.docs ? (
              <CtaButton asChild tone="outline" className="mt-4">
                <a href={docsUrl(locale, entry.docs)}>
                  <BookOpen aria-hidden />
                  {t("entry.guide")}
                </a>
              </CtaButton>
            ) : null}

            <div className="mt-10 border-t border-line pt-6">
              <ShareBar title={entry.title} layout="row" />
            </div>
          </div>

          <aside className="hidden lg:block">
            <ChangelogArt entry={entry} alt={imageAlt} sizes="380px" className="sticky top-[110px] shadow-raise" />
          </aside>
        </article>

        <nav aria-label={t("entry.more")} className="mt-14 grid gap-4 sm:grid-cols-2">
          {newer ? <NeighbourLink href={`/changelog/${newer.slug}`} label={t("entry.newer")} title={newer.title} direction="back" /> : <span className="hidden sm:block" />}
          {older ? <NeighbourLink href={`/changelog/${older.slug}`} label={t("entry.older")} title={older.title} direction="forward" /> : null}
        </nav>
        <p className="mt-6 text-center">
          <Link href="/changelog" className="text-sm font-semibold text-ink-brand hover:text-ink-900">
            {t("entry.all")}
          </Link>
        </p>
      </Container>

      <CtaBand title={t("band.title")} body={t("band.body")} action={<SignupTrigger tone="dark" />} />
    </>
  );
}

function NeighbourLink({ href, label, title, direction }: { href: string; label: string; title: string; direction: "back" | "forward" }) {
  const Arrow = direction === "back" ? BackArrow : ForwardArrow;
  return (
    <Link
      href={href}
      className={`flex flex-col gap-1 rounded-card border border-line bg-surface p-5 text-body shadow-soft hover:border-line-strong hover:text-body hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring-focus)] ${direction === "forward" ? "sm:col-start-2 sm:items-end sm:text-end" : ""}`}
    >
      <span className="flex items-center gap-1.5 text-xs font-semibold text-ink-400">
        {direction === "back" ? <Arrow className="size-3.5" /> : null}
        {label}
        {direction === "forward" ? <Arrow className="size-3.5" /> : null}
      </span>
      <span className="font-bold text-ink-900">{title}</span>
    </Link>
  );
}
