import { MessageCircle, Plus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { listOwnJobs } from "@workspace/lib/freelancers/server";
import { SearchForm } from "@/components/public/list-parts";
import { SavedLists } from "@/components/public/saved-lists";
import { Button, Note, SectionCard } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireMember } from "@/lib/auth/session.server";
import { JobRows } from "./jobs/jobs.data";
import { OpenWork } from "./projects/projects.data";

const LATEST_JOBS = 3;

/** The overview of someone who hires: post a job, look for a service, and go back to what they saved. */
export async function HiringOverview() {
  const { userId } = await requireMember();
  const [t, tPublic, tJobs, jobs] = await Promise.all([getTranslations("hiring"), getTranslations("public"), getTranslations("jobs"), listOwnJobs(userId)]);
  return (
    <>
      <SectionCard
        title={t("post")}
        description={t("postBody")}
        action={
          <Button asChild className="max-[600px]:hidden">
            <Link href="/dashboard/jobs/new">
              <Plus aria-hidden />
              {tJobs("add")}
            </Link>
          </Button>
        }
      >
        <Button asChild className="min-[601px]:hidden">
          <Link href="/dashboard/jobs/new">{tJobs("add")}</Link>
        </Button>
      </SectionCard>
      {jobs.length > 0 && (
        <section aria-labelledby="jobs" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="jobs" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
              {t("jobs")}
            </h2>
            <Link href="/dashboard/jobs" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
              {t("allSaved")}
            </Link>
          </div>
          <JobRows jobs={jobs.slice(0, LATEST_JOBS)} />
        </section>
      )}
      <OpenWork />
      <SectionCard title={t("search")} description={t("searchBody")}>
        <SearchForm path="/services" placeholder={tPublic("services.search")} />
      </SectionCard>
      <section aria-labelledby="saved" className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <h2 id="saved" className="text-(length:--s-fs-section) font-bold text-(--s-ink)">
            {t("saved")}
          </h2>
          <Link href="/dashboard/saved" className="inline-flex min-h-9 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
            {t("allSaved")}
          </Link>
        </div>
        <SavedLists userId={userId} limit={3} />
      </section>
      <Note icon={MessageCircle}>{t("contact")}</Note>
    </>
  );
}
