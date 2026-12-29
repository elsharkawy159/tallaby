import { cache, Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { jobSlug, talentCategoryName } from "@workspace/lib/freelancers";
import { filesIn, getPublicJob, type PublicJobCard } from "@workspace/lib/freelancers/server";
import { FileList } from "@/components/file-list";
import { Crumbs, DETAIL_HEADING, JsonLd, Prose } from "@/components/public/detail-parts";
import { jobTerms } from "@/components/public/job-card";
import { Card } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { signInHref } from "@/lib/auth/next-path.lib";
import { sessionUserId } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";
import { jobsHref } from "@/lib/public/jobs.lib";
import { excerpt, pageLanguages, publicMetadata } from "@/lib/public/public.lib";
import { getCategories } from "@/lib/talent.server";
import { ProposalBox } from "./proposal-box";

/** Waits for the job, so a closed or ended one is a real 404 and leaves search engines. */
export const instant = false;

type Props = { params: Promise<{ slug: string }> };

const readJob = cache(getPublicJob);
const pathOf = (job: PublicJobCard) => `/jobs/${jobSlug(job.title, job.shortId)}`;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [job, t, locale] = await Promise.all([params.then(({ slug }) => readJob(slug)), getTranslations("public.job"), getLocale()]);
  if (!job) notFound();
  return publicMetadata({ path: pathOf(job), locale: resolveLocale(locale), title: t("metaTitle", { title: job.title }), description: excerpt(job.description), index: true });
}

export default async function JobPage({ params }: Props) {
  const [job, t, tJobs, locale, categories] = await Promise.all([params.then(({ slug }) => readJob(slug)), getTranslations("public"), getTranslations("jobs"), getLocale(), getCategories()]);
  if (!job) notFound();
  const terms = await jobTerms(job);
  const category = categories.find(({ key }) => key === job.category);
  const crumbs = [{ href: "/jobs", name: t("nav.jobs") }, ...(category ? [{ href: jobsHref({ category: category.slug }), name: talentCategoryName(category, locale) }] : [])];
  const facts = [
    { label: tJobs("duration"), value: terms.duration },
    { label: tJobs("level"), value: terms.level },
    { label: tJobs("place"), value: terms.place },
    { label: tJobs("applyUntil"), value: terms.until },
    { label: tJobs("client"), value: job.client },
    { label: tJobs("published"), value: formatDate(job.openedAt, locale) },
  ].filter(({ value }) => value);

  return (
    <>
      <JsonLd data={{ "@type": "BreadcrumbList", itemListElement: crumbs.map(({ href, name }, index) => ({ "@type": "ListItem", position: index + 1, name, item: pageLanguages(href)[resolveLocale(locale)] })) }} />
      <header>
        <Crumbs label={t("crumbs")} items={crumbs} />
        <h1 className="max-w-[820px] text-[clamp(24px,3vw,34px)] leading-[1.4] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          <bdi>{job.title}</bdi>
        </h1>
      </header>

      <div className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-x-8 gap-y-7 max-[960px]:grid-cols-1">
        <Card className="flex flex-col gap-4 p-(--s-pad-card) min-[961px]:sticky min-[961px]:top-6 min-[961px]:col-start-2 min-[961px]:row-start-1">
          <b className="text-xl font-bold text-(--s-ink)">{terms.budget}</b>
          <dl className="flex flex-col gap-2 text-sm">
            {facts.map(({ label, value }) => (
              <div key={label} className="flex items-baseline justify-between gap-4">
                <dt className="shrink-0 text-(--s-muted)">{label}</dt>
                <dd className="min-w-0 text-end font-semibold [overflow-wrap:anywhere] text-(--s-ink)">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
          <p className="border-t border-(--s-line-soft) pt-3 text-[13px] text-(--s-muted)">{tJobs("proposalsCount", { count: job.proposals })}</p>
        </Card>

        <div className="flex min-w-0 flex-col gap-9 min-[961px]:col-start-1 min-[961px]:row-start-1">
          <section className="flex flex-col gap-2.5">
            <h2 className={DETAIL_HEADING}>{t("job.about")}</h2>
            <Prose>{job.description}</Prose>
          </section>
          {job.skills.length > 0 && (
            <section className="flex flex-col gap-3">
              <h2 className={DETAIL_HEADING}>{t("job.skills")}</h2>
              <ul className="flex flex-wrap gap-2">
                {job.skills.map((skill) => (
                  <li key={skill} className="max-w-full truncate rounded-full bg-(--s-fill) px-3.5 py-1.5 text-[13px] text-(--s-body)">
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <Suspense fallback={null}>
            <JobFiles jobId={job.id} page={`/jobs/${job.shortId}`} />
          </Suspense>
          <ProposalBox job={job} />
        </div>
      </div>
    </>
  );
}

/** Anyone sees that a job has files; someone signed in opens them. */
async function JobFiles({ jobId, page }: { jobId: string; page: string }) {
  const files = (await filesIn("job", [jobId])).get(jobId) ?? [];
  if (files.length === 0) return null;
  const [t, userId] = await Promise.all([getTranslations("files"), sessionUserId()]);
  return (
    <section className="flex flex-col gap-3">
      <h2 className={DETAIL_HEADING}>{t("title")}</h2>
      {userId ? (
        <FileList files={files} />
      ) : (
        <Link href={signInHref("/login", page)} rel="nofollow" prefetch={false} className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-(--s-link) hover:underline">
          {t("signIn", { count: files.length })}
        </Link>
      )}
    </section>
  );
}
