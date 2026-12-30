import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { say } from "@workspace/lib/careers";
import { getPublicForm } from "@workspace/lib/careers/server";
import { jobPlace } from "@/components/site/job-parts";
import { FreshPage } from "@/components/fresh-page.client";
import { Link, redirect } from "@/i18n/navigation";
import { readSource, type AddressParams } from "@/lib/site/jobs.lib";
import { readJob } from "@/lib/site/read-job.server";
import { ApplyForm } from "./apply-form.client";

/** Waits for the job: a closed one leads back to its page, which says so. */
export const instant = false;

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<AddressParams> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [job, t, locale] = await Promise.all([params.then(({ slug }) => readJob(slug)), getTranslations("apply"), getLocale()]);
  return { title: job ? t("title", { job: say(job.title, locale) }) : undefined };
}

export default async function ApplyPage({ params, searchParams }: Props) {
  const [{ slug }, query, t, tJob, locale] = await Promise.all([params, searchParams, getTranslations("apply"), getTranslations("job"), getLocale()]);
  const job = await readJob(slug);
  if (!job) notFound();
  if (!job.open) return redirect({ href: `/jobs/${job.slug}`, locale });
  const [form, place] = await Promise.all([getPublicForm(job.id), jobPlace(job)]);
  if (!form) notFound();
  return (
    <FreshPage>
      <div className="mx-auto flex w-full max-w-[680px] flex-col gap-6">
        <header>
          <Link href={`/jobs/${job.slug}`} className="inline-flex min-h-10 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
            {tJob("back")}
          </Link>
          <h1 className="text-[clamp(24px,3.2vw,32px)] leading-[1.4] font-bold text-balance [overflow-wrap:anywhere] text-(--s-ink)">{t("title", { job: say(job.title, locale) })}</h1>
          <p className="mt-1 text-sm text-(--s-muted)">{place}</p>
        </header>
        <ApplyForm slug={job.slug} versionId={form.versionId} form={form.form} source={readSource(query.source)} country={job.country} />
      </div>
    </FreshPage>
  );
}
