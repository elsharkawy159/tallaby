import type { Metadata } from "next";
import { HeartPulse, House, Laptop, MessagesSquare, Search, UserRound, GraduationCap } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { connection } from "next/server";
import { say } from "@workspace/lib/careers";
import { listOpenJobs } from "@workspace/lib/careers/server";
import { JobCard, JsonLd } from "@/components/site/job-parts";
import { Button, Card, EmptyState, IconTile } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { mailTo, pageMetadata } from "@/lib/site/site.lib";

/** Reads the open jobs on each visit: one that closed must be gone at once. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const [t, locale] = await Promise.all([getTranslations("home"), getLocale()]);
  return { ...pageMetadata({ path: "/", locale: resolveLocale(locale), title: t("metaTitle"), description: t("metaDescription") }), title: { absolute: t("metaTitle") } };
}

/* What tallaby.com already says about working here (messages/marketing/careers). Nothing else may be promised. */
const REASONS = [
  { key: "sellers", icon: MessagesSquare },
  { key: "hybrid", icon: House },
  { key: "health", icon: HeartPulse },
  { key: "learning", icon: GraduationCap },
  { key: "setup", icon: Laptop },
] as const;
const BELIEFS = ["brand", "local", "simple"] as const;
const STEPS = ["apply", "call", "sample", "team"] as const;
const QUESTIONS = ["account", "several", "after", "data"] as const;

const H2 = "text-[clamp(21px,2.4vw,28px)] leading-[1.45] font-bold text-balance text-(--s-ink)";
const LEAD = "max-w-[62ch] text-[15px] leading-[1.9] text-pretty text-(--s-muted)";

export default async function HomePage() {
  await connection();
  const [t, locale, jobs] = await Promise.all([getTranslations("home"), getLocale(), listOpenJobs()]);
  const teams = [...new Map(jobs.flatMap(({ department }) => (department ? [[department.id, department]] : []))).values()].map((team) => ({ ...team, jobs: jobs.filter(({ department }) => department?.id === team.id).length }));
  return (
    <div className="flex flex-col gap-[clamp(48px,7vw,88px)]">
      <section className="flex flex-col items-start gap-5 pt-[clamp(16px,5vw,56px)]">
        <h1 className="max-w-[18ch] text-[clamp(32px,5.4vw,58px)] leading-[1.25] font-bold text-balance text-(--s-ink)">{t("title")}</h1>
        <p className="max-w-[56ch] text-[clamp(15px,1.5vw,18px)] leading-[1.9] text-pretty text-(--s-muted)">{t("lead")}</p>
        <Button asChild className="h-12 px-6 text-[15px]">
          <Link href="/jobs">
            <Search aria-hidden />
            {jobs.length > 0 ? t("seeJobs", { count: jobs.length }) : t("jobs")}
          </Link>
        </Button>
      </section>

      <section className="grid grid-cols-2 gap-x-12 gap-y-8 max-[800px]:grid-cols-1">
        <div className="flex flex-col gap-3">
          <h2 className={H2}>{t("buildTitle")}</h2>
          <p className={LEAD}>{t("buildBody")}</p>
          <p className={LEAD}>{t("buildWhy")}</p>
        </div>
        <ul className="flex flex-col gap-4">
          {BELIEFS.map((key) => (
            <li key={key} className="border-s-[3px] border-accent ps-4">
              <h3 className="text-[15px] font-bold text-(--s-ink)">{t(`beliefs.${key}.title`)}</h3>
              <p className="text-sm leading-[1.8] text-pretty text-(--s-muted)">{t(`beliefs.${key}.body`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-5">
        <h2 className={H2}>{t("reasonsTitle")}</h2>
        <ul className="grid grid-cols-6 gap-3.5 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
          {REASONS.map(({ key, icon }, index) => (
            <li key={key} className={index < 2 ? "col-span-3 max-[900px]:col-span-1" : "col-span-2 max-[900px]:col-span-1"}>
              <Card className="flex h-full flex-col gap-2.5 p-5">
                <IconTile icon={icon} tone={index === 0 ? "accent" : "primary"} />
                <h3 className="text-[15px] font-bold text-(--s-ink)">{t(`reasons.${key}.title`)}</h3>
                <p className="text-sm leading-[1.8] text-pretty text-(--s-muted)">{t(`reasons.${key}.body`)}</p>
              </Card>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className={H2}>{t("openTitle")}</h2>
          {jobs.length > 5 && (
            <Button asChild variant="outline">
              <Link href="/jobs">{t("all")}</Link>
            </Button>
          )}
        </div>
        {teams.length > 1 && (
          <ul aria-label={t("teams")} className="flex flex-wrap gap-2">
            {teams.map(({ id, name, jobs: count }) => (
              <li key={id}>
                <Link href={`/jobs?department=${id}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-(--s-field) bg-(--s-surface) px-4 text-[13px] font-semibold text-(--s-body) hover:border-(--s-outline-hover)">
                  <bdi>{say(name, locale)}</bdi>
                  <span className="text-(--s-subtle)">{count}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {jobs.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {jobs.slice(0, 5).map((job) => (
              <li key={job.id}>
                <JobCard job={job} heading="h3" />
              </li>
            ))}
          </ul>
        ) : (
          <NoJobs />
        )}
      </section>

      <section className="flex flex-col gap-5">
        <h2 className={H2}>{t("stepsTitle")}</h2>
        <ol className="grid grid-cols-4 gap-x-6 gap-y-5 max-[900px]:grid-cols-2 max-[560px]:grid-cols-1">
          {STEPS.map((key, index) => (
            <li key={key} className="flex flex-col gap-1.5 border-t-2 border-(--s-field-strong) pt-4">
              <span aria-hidden className="text-sm font-bold text-(--s-link)">
                {index + 1}
              </span>
              <h3 className="text-[15px] font-bold text-(--s-ink)">{t(`steps.${key}.title`)}</h3>
              <p className="text-sm leading-[1.8] text-pretty text-(--s-muted)">{t(`steps.${key}.body`)}</p>
            </li>
          ))}
        </ol>
        <p className="text-[13px] text-(--s-subtle)">{t("stepsNote")}</p>
      </section>

      <section className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] gap-x-12 gap-y-5 max-[800px]:grid-cols-1">
        <h2 className={H2}>{t("faqTitle")}</h2>
        <div className="flex flex-col divide-y divide-(--s-line) border-y border-(--s-line)">
          {QUESTIONS.map((key) => (
            <details key={key} className="group py-1">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-bold text-(--s-ink) [&::-webkit-details-marker]:hidden">
                {t(`faq.${key}.q`)}
                <span aria-hidden className="text-xl font-normal text-(--s-subtle) group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="pb-4 text-sm leading-[1.9] text-pretty text-(--s-muted)">{t(`faq.${key}.a`)}</p>
            </details>
          ))}
        </div>
      </section>
      <JsonLd data={{ "@type": "FAQPage", mainEntity: QUESTIONS.map((key) => ({ "@type": "Question", name: t(`faq.${key}.q`), acceptedAnswer: { "@type": "Answer", text: t(`faq.${key}.a`) } })) }} />
    </div>
  );
}

/** Nothing is open: they can still write to us, as on tallaby.com. */
async function NoJobs() {
  const t = await getTranslations("jobs");
  return (
    <Card>
      <EmptyState
        icon={UserRound}
        title={t("noneTitle")}
        description={t("noneBody")}
        action={
          <Button asChild variant="solid">
            <a href={mailTo(t("mailSubject"))}>{t("write")}</a>
          </Button>
        }
      />
    </Card>
  );
}
