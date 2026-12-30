import type { Metadata } from "next";
import { CheckCircle2, FileText } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { say } from "@workspace/lib/careers";
import { listOwnApplications } from "@workspace/lib/careers/server";
import { FreshPage } from "@/components/fresh-page.client";
import { Button, Card, EmptyState, Note, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { currentCandidate } from "@/lib/auth/session.server";
import { formatDate } from "@/lib/i18n/format.lib";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { CodeForm } from "./code-form.client";
import { EraseButton, LeaveButton } from "./own-actions.client";

/** Waits for the session: nothing of an applicant's is shown before it is known. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("own");
  return { title: t("title") };
}

export default async function MyApplicationsPage({ searchParams }: { searchParams: Promise<AddressParams> }) {
  const [t, candidate, { notice }] = await Promise.all([getTranslations("own"), currentCandidate(), searchParams]);
  if (!candidate)
    return (
      <FreshPage>
        <Card className="mx-auto mt-[4vh] flex w-full max-w-[460px] flex-col gap-5 p-6 max-[600px]:p-4">
          <header>
            <h1 className="text-[22px] font-bold text-(--s-ink)">{t("title")}</h1>
            <p className="mt-1 text-sm leading-[1.8] text-(--s-muted)">{t("lead")}</p>
          </header>
          {notice === "erased" && (
            <Note role="status" tone="success" icon={CheckCircle2}>
              {t("erased")}
            </Note>
          )}
          <CodeForm />
        </Card>
      </FreshPage>
    );
  const [locale, applications] = await Promise.all([getLocale(), listOwnApplications(candidate.id)]);
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[clamp(24px,3vw,32px)] leading-[1.4] font-bold text-(--s-ink)">{t("title")}</h1>
          <p className="truncate text-sm text-(--s-muted)" dir="ltr">
            {candidate.email}
          </p>
        </div>
        <LeaveButton />
      </header>
      {applications.length === 0 ? (
        <Card>
          <EmptyState
            icon={FileText}
            title={t("none")}
            action={
              <Button asChild variant="solid">
                <Link href="/jobs">{t("jobs")}</Link>
              </Button>
            }
          />
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {applications.map(({ id, job, createdAt, withdrawn }) => (
            <li key={id}>
              <Card className="relative flex items-center justify-between gap-4 p-5 hover:border-(--s-outline-hover) max-[600px]:p-4">
                <div className="min-w-0">
                  <h2 className="text-[15px] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
                    <Link href={`/my-applications/${id}`} className="after:absolute after:inset-0">
                      <bdi>{say(job, locale)}</bdi>
                    </Link>
                  </h2>
                  <p className="text-[13px] text-(--s-muted)">{t("sentOn", { date: formatDate(createdAt, locale) })}</p>
                </div>
                <StatusBadge tone={withdrawn ? "muted" : "success"}>{t(withdrawn ? "withdrawn" : "sent")}</StatusBadge>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <section className="flex flex-col items-start gap-2 border-t border-(--s-line) pt-6">
        <h2 className="text-[15px] font-bold text-(--s-ink)">{t("eraseTitle")}</h2>
        <p className="max-w-[60ch] text-sm leading-[1.8] text-(--s-muted)">{t("eraseBody")}</p>
        <EraseButton />
      </section>
    </div>
  );
}
