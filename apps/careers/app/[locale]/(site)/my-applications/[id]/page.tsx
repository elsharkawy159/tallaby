import type { Metadata } from "next";
import { Download } from "lucide-react";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { questionsOf, say } from "@workspace/lib/careers";
import { getOwnApplication, listOwnInterviews } from "@workspace/lib/careers/server";
import { Card, StatusBadge } from "@/components/ui";
import { Link, redirect } from "@/i18n/navigation";
import { currentCandidate } from "@/lib/auth/session.server";
import { answerText } from "@/lib/i18n/answer.lib";
import { formatDate } from "@/lib/i18n/format.lib";
import { WithdrawButton } from "../own-actions.client";
import { OwnInterviews } from "./own-interviews";

/** Waits for the session: nothing of an applicant's is shown before it is known. */
export const instant = false;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("own");
  return { title: t("title") };
}

/** What they sent. Never the stage, a note or a score: `getOwnApplication` doesn't return them. */
export default async function MyApplicationPage({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, candidate, t, tAnswer, locale] = await Promise.all([params, currentCandidate(), getTranslations("own"), getTranslations("answer"), getLocale()]);
  if (!candidate) return redirect({ href: "/my-applications", locale });
  const [application, interviews] = await Promise.all([getOwnApplication(candidate.id, id), listOwnInterviews(candidate.id, id)]);
  if (!application) notFound();
  const words = { yes: tAnswer("yes"), no: tAnswer("no"), other: tAnswer("other"), comma: tAnswer("comma") };
  const rows = questionsOf(application.form).flatMap((question) => {
    const answer = application.answers[question.id];
    return answer ? [{ question, answer }] : [];
  });
  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-6">
      <header>
        <Link href="/my-applications" className="inline-flex min-h-10 items-center text-[13px] font-semibold text-(--s-link) hover:underline">
          {t("title")}
        </Link>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[clamp(22px,3vw,30px)] leading-[1.4] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
            <bdi>{say(application.job, locale)}</bdi>
          </h1>
          <StatusBadge tone={application.withdrawn ? "muted" : "success"}>{t(application.withdrawn ? "withdrawn" : "sent")}</StatusBadge>
        </div>
        <p className="text-sm text-(--s-muted)">{t("sentOn", { date: formatDate(application.createdAt, locale) })}</p>
      </header>
      <OwnInterviews interviews={interviews} />
      <Card className="p-5 max-[600px]:p-4">
        <dl className="flex flex-col divide-y divide-(--s-line-soft) text-sm [&>div]:py-3 [&>div:first-child]:pt-0 [&>div:last-child]:pb-0">
          <Row label={t("name")}>{application.name}</Row>
          <Row label={t("phone")}>
            <span dir="ltr">{application.phone}</span>
          </Row>
          {rows.map(({ question, answer }) => (
            <Row key={question.id} label={say(question.label, locale)}>
              {answer.fileId ? (
                <a href={`/api/files/${answer.fileId}?own=1`} className="inline-flex min-h-9 items-center gap-2 font-semibold text-(--s-link) hover:underline">
                  <Download aria-hidden className="size-4 shrink-0" />
                  <bdi>{application.files[answer.fileId]?.name}</bdi>
                </a>
              ) : (
                answerText(question, answer, words, locale)
              )}
            </Row>
          ))}
        </dl>
      </Card>
      {application.mayWithdraw && (
        <div>
          <WithdrawButton id={application.id} />
        </div>
      )}
    </div>
  );
}

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div>
    <dt dir="auto" className="text-[13px] text-(--s-muted)">
      {label}
    </dt>
    <dd className="mt-0.5 font-medium [overflow-wrap:anywhere] whitespace-pre-line text-(--s-ink)">
      <bdi>{children}</bdi>
    </dd>
  </div>
);
