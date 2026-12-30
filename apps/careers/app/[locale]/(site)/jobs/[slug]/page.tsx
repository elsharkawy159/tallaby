import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { say } from "@workspace/lib/careers";
import { relatedJobs } from "@workspace/lib/careers/server";
import { RichTextContent } from "@workspace/tiptap/content";
import { jobPay, jobPlace, JobCard, JsonLd } from "@/components/site/job-parts";
import { ShareButton } from "@/components/site/share-button.client";
import { Button, Card, Note } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import { readSource, withSource, type AddressParams } from "@/lib/site/jobs.lib";
import { readJob } from "@/lib/site/read-job.server";
import { excerpt, jobPosting, pageLanguages, pageMetadata } from "@/lib/site/site.lib";

/** Waits for the job, so one that doesn't exist is a real 404. */
export const instant = false;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<AddressParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [job, t, locale] = await Promise.all([params.then(({ slug }) => readJob(slug)), getTranslations("job"), getLocale()]);
  if (!job) notFound();
  return pageMetadata({ path: `/jobs/${job.slug}`, locale: resolveLocale(locale), title: t("metaTitle", { job: say(job.title, locale) }), description: excerpt(say(job.description, locale)), index: job.open && !job.unlisted });
}

export default async function JobPage({ params, searchParams }: Props) {
  const [job, query, t, tTerms, locale] = await Promise.all([params.then(({ slug }) => readJob(slug)), searchParams, getTranslations("job"), getTranslations("terms"), getLocale()]);
  if (!job) notFound();
  const [place, pay, related] = await Promise.all([jobPlace(job), jobPay(job), relatedJobs(job)]);
  const appLocale = resolveLocale(locale);
  const title = say(job.title, locale);
  const posting = jobPosting(job, appLocale);
  const facts = [
    { label: t("department"), value: job.department && say(job.department.name, locale) },
    { label: t("employment"), value: tTerms(`employment.${job.employmentType}`) },
    { label: t("place"), value: place },
    { label: t("pay"), value: pay },
    { label: t("hours"), value: job.workingHours },
    { label: t("starts"), value: job.startsOn && formatDate(`${job.startsOn}T12:00:00Z`, locale) },
    { label: t("vacancies"), value: job.vacancies > 1 ? formatNumber(job.vacancies, locale) : null },
    { label: t("deadline"), value: job.deadline && formatDate(job.deadline, locale) },
  ].filter(({ value }) => value);
  const applyButton = job.open && (
    <Button asChild size="wide">
      <Link href={withSource(`/jobs/${job.slug}/apply`, readSource(query.source))} rel="nofollow">
        {t("apply")}
      </Link>
    </Button>
  );

  return (
    <article className="flex flex-col gap-8">
      {posting && <JsonLd data={posting} />}
      <header className="flex flex-col gap-2">
        <Link href="/jobs" className="inline-flex min-h-10 items-center self-start text-[13px] font-semibold text-(--s-link) hover:underline">
          {t("all")}
        </Link>
        <h1 className="max-w-[24ch] text-[clamp(27px,4vw,42px)] leading-[1.35] font-bold text-balance [overflow-wrap:anywhere] text-(--s-ink)">
          <bdi>{title}</bdi>
        </h1>
      </header>
      {!job.open && <Note tone="amber">{t("closed")}</Note>}
      <div className="grid grid-cols-[minmax(0,1fr)_320px] items-start gap-x-10 gap-y-7 max-[900px]:grid-cols-1">
        <Card className="flex flex-col gap-4 p-5 min-[901px]:sticky min-[901px]:top-6 min-[901px]:col-start-2 min-[901px]:row-start-1">
          <dl className="flex flex-col gap-2.5 text-sm">
            {facts.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-(--s-muted)">{label}</dt>
                <dd className="min-w-0 text-end font-semibold [overflow-wrap:anywhere] text-(--s-ink)">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          {applyButton}
          <ShareButton title={title} url={pageLanguages(`/jobs/${job.slug}`)[appLocale]} />
        </Card>
        <div className="flex min-w-0 flex-col gap-6 min-[901px]:col-start-1 min-[901px]:row-start-1">
          <RichTextContent html={say(job.description, locale)} dir="auto" tables className="max-w-[70ch] [overflow-wrap:anywhere] [&_:is(h1,h2)]:text-[20px]! [&_:is(h1,h2,h3)]:text-(--s-ink)! [&_h3]:text-[17px]!" />
          {applyButton && <div className="max-w-[320px] max-[900px]:max-w-none">{applyButton}</div>}
        </div>
      </div>
      {related.length > 0 && (
        <aside className="flex flex-col gap-4 border-t border-(--s-line) pt-8">
          <h2 className="text-lg font-bold text-(--s-ink)">{t("related")}</h2>
          <ul className="flex flex-col gap-3">
            {related.map((other) => (
              <li key={other.id}>
                <JobCard job={other} heading="h3" />
              </li>
            ))}
          </ul>
        </aside>
      )}
    </article>
  );
}
