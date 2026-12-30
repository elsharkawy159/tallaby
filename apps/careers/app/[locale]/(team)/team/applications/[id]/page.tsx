import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, ClipboardList, FileText, History, Layers, ListChecks, Star } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { END_STAGES, interviewTime, mayErase, mayHire, readApplicationsQuery, say, TEAM_ZONE, writeApplicationsQuery, type Access } from "@workspace/lib/careers";
import { getApplication, getComposer, getOwnReview, interviewsOf, listTags, messagesOf, neighbours, type ApplicationDetail } from "@workspace/lib/careers/server";
import { buildWhatsAppUrl } from "@workspace/ui/lib/contact";
import { Compose } from "@/components/team/compose.client";
import { Interviews } from "@/components/team/interviews";
import { MatchCount, MatchIcon } from "@/components/team/matches";
import { Messages } from "@/components/team/messages";
import { IconButton, PageContainer, PageHeader, SectionCard, StatusBadge } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import { requireAccess } from "@/lib/auth/session.server";
import { answerText } from "@/lib/i18n/answer.lib";
import { formatDate, formatNumber } from "@/lib/i18n/format.lib";
import type { AddressParams } from "@/lib/site/jobs.lib";
import { toUrlParams } from "@/lib/site/params.lib";
import { listReviewers, recruitersFor } from "@/lib/team/people.server";
import { stageTone } from "@/lib/team/stage.lib";
import { Contact, EraseCandidate, Notes, Responsible, Reviewers } from "./tools.client";
import { ReviewForm } from "./review-form.client";

export const instant = false;

type Props = { params: Promise<{ id: string }>; searchParams: Promise<AddressParams> };
const read = cache((access: Access, id: string) => getApplication(access, id));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [{ id }, access, t] = await Promise.all([params, requireAccess(), getTranslations("team")]);
  return { title: (await read(access, id))?.name ?? t("nav.applications") };
}

export default async function ApplicationPage({ params, searchParams }: Props) {
  const [{ id }, address, access] = await Promise.all([params, searchParams, requireAccess()]);
  if (!mayHire(access)) notFound();
  const application = await read(access, id);
  if (!application) notFound();
  const { rights } = application;
  const query = readApplicationsQuery(toUrlParams(address));
  const [t, tAnswer, locale, around, review, tags, people, reviewers, interviews, composer, messages] = await Promise.all([
    getTranslations("team.application"),
    getTranslations("answer"),
    getLocale(),
    neighbours(access, query, id),
    rights.review ? getOwnReview(access, id) : null,
    rights.manage ? listTags(access) : [],
    rights.manage ? recruitersFor(access) : [],
    rights.manage ? listReviewers(access) : [],
    interviewsOf(access, id),
    getComposer(access, id),
    messagesOf(access, id),
  ]);
  const back = writeApplicationsQuery(query).toString();
  const words = { yes: tAnswer("yes"), no: tAnswer("no"), other: tAnswer("other"), comma: tAnswer("comma") };
  const job = say(application.job, locale);
  const questions = application.form.sections.flatMap((section) => section.questions).filter(({ type }) => type !== "info");
  const results = new Map(application.matches.map((match) => [match.questionId, match.result]));
  const asked = new Map(questions.map((question) => [question.id, question]));
  const next = (to: string | null, label: string, Icon: typeof ArrowLeft) =>
    to ? (
      <IconButton asChild>
        <Link href={`/team/applications/${to}${back ? `?${back}` : ""}`} aria-label={label} title={label}>
          <Icon aria-hidden className="ltr:rotate-180" />
        </Link>
      </IconButton>
    ) : (
      <IconButton aria-label={label} disabled>
        <Icon aria-hidden className="ltr:rotate-180" />
      </IconButton>
    );

  return (
    <PageContainer>
      <PageHeader
        back={{ href: `/team/applications${back ? `?${back}` : ""}`, label: t("back") }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            <bdi className="[overflow-wrap:anywhere]">{application.name}</bdi>
            <StatusBadge tone={stageTone(application.stage.kind)}>{say(application.stage.name, locale)}</StatusBadge>
          </span>
        }
        description={
          <>
            <bdi>{job}</bdi> · {t("sentOn", { date: formatDate(application.createdAt, locale) })}
          </>
        }
        actions={
          <>
            {next(around.previous, t("previous"), ArrowRight)}
            {next(around.next, t("next"), ArrowLeft)}
          </>
        }
      />
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-(--s-gap-page) max-[1020px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-(--s-gap-page) max-[1020px]:order-2">
          <SectionCard icon={FileText} title={t("answers")}>
            {questions.length === 0 && <p className="text-[13px] text-(--s-subtle)">{t("noAnswers")}</p>}
            <dl className="flex flex-col">
              {questions.map((question) => {
                const answer = application.answers[question.id];
                const file = answer?.fileId ? application.files[answer.fileId] : null;
                const text = answerText(question, answer, words, locale);
                const result = results.get(question.id);
                return (
                  <div key={question.id} className="flex flex-col gap-1 border-b border-(--s-line-soft) py-3 first:pt-0 last:border-b-0 last:pb-0">
                    <dt className="flex items-start justify-between gap-3 text-[13px] text-(--s-subtle)">
                      <bdi>{say(question.label, locale)}</bdi>
                      {result && <MatchIcon result={result} />}
                    </dt>
                    <dd className="text-sm leading-[1.8] text-(--s-text)">
                      {file ? (
                        <a href={`/api/files/${answer!.fileId}`} target="_blank" rel="noreferrer" className="inline-flex min-h-9 items-center gap-2 font-semibold text-(--s-link) hover:underline">
                          <FileText aria-hidden className="size-4" />
                          <bdi className="[overflow-wrap:anywhere]">{file.name}</bdi>
                        </a>
                      ) : text ? (
                        <bdi className="[overflow-wrap:anywhere] whitespace-pre-wrap">{text}</bdi>
                      ) : (
                        <span className="text-(--s-subtle)">{t("notAnswered")}</span>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </SectionCard>
          <Interviews applicationId={id} interviews={interviews} mayAdd={rights.manage && !END_STAGES.includes(application.stage.kind)} people={reviewers} />
          <Messages messages={messages} />
          {review && <ReviewForm key={`${id}${review.sent}`} id={id} review={review} />}
          <Reviews application={application} />
          {rights.notes && <Notes id={id} notes={application.notes.map((note) => ({ ...note, date: formatDate(note.createdAt, locale) }))} />}
          {rights.notes && <Events application={application} />}
        </div>

        <aside className="flex min-w-0 flex-col gap-(--s-gap-page)">
          {rights.contact && application.email !== undefined && (
            <Contact email={application.email} phone={application.phone ?? ""}>
              {composer && application.email && <Compose applicationId={id} channel="email" to={application.email} composer={composer} />}
              {composer && application.phone && buildWhatsAppUrl(application.phone) && <Compose applicationId={id} channel="whatsapp" to={application.phone} composer={composer} />}
            </Contact>
          )}
          {rights.manage && (
            <Responsible
              key={`${id}${application.stage.id}${application.recruiterId}`}
              id={id}
              stage={application.stage}
              stages={application.stages}
              since={formatDate(application.stageEnteredAt, locale)}
              recruiter={application.recruiterId ? { id: application.recruiterId, label: application.recruiter ?? "" } : null}
              people={people}
              tags={application.tags}
              known={tags}
            />
          )}
          {application.matches.length > 0 && (
            <SectionCard icon={ListChecks} title={<MatchCount matches={application.matches} />} description={t("matchesNote")}>
              <ul className="flex flex-col gap-2">
                {application.matches.map(({ questionId, result }) => (
                  <li key={questionId} className="flex items-start justify-between gap-3 text-[13px]">
                    <bdi>{say(asked.get(questionId)?.label ?? { ar: "—", en: "—" }, locale)}</bdi>
                    <MatchIcon result={result} />
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
          {rights.manage && <Reviewers key={`${id}${application.reviewers.length}`} id={id} chosen={application.reviewers} people={reviewers} />}
          {application.others.length > 0 && (
            <SectionCard icon={Layers} title={t("others")}>
              <ul className="flex flex-col">
                {application.others.map((other) => (
                  <li key={other.id} className="text-[13px]">
                    <Link href={`/team/applications/${other.id}`} className="flex min-h-10 flex-wrap items-center gap-x-2 font-semibold text-(--s-link) hover:underline">
                      <bdi>{say(other.job, locale)}</bdi>
                      <span className="font-normal text-(--s-subtle)">
                        {say(other.stage, locale)} · {formatDate(other.createdAt, locale)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}
          {mayErase(access) && <EraseCandidate candidateId={application.candidateId} name={application.name} />}
        </aside>
      </div>
    </PageContainer>
  );
}

async function Reviews({ application }: { application: ApplicationDetail }) {
  const { reviews, reviewsHidden, score } = application;
  if (reviews.length === 0 && reviewsHidden === 0) return null;
  const [t, locale] = await Promise.all([getTranslations("team.application"), getLocale()]);
  return (
    <SectionCard icon={Star} title={t("reviews")} description={score === null ? undefined : t("average", { score: formatNumber(score, locale, { maximumFractionDigits: 0 }) })}>
      {reviewsHidden > 0 && <p className="text-[13px] text-(--s-subtle)">{t("hidden", { count: reviewsHidden })}</p>}
      {reviews.map((review) => (
        <article key={review.id} className="rounded-(--s-r-field) border border-(--s-line) p-3.5">
          <h3 className="flex flex-wrap items-baseline justify-between gap-2 text-sm font-bold text-(--s-ink)">
            <span>
              <bdi>{review.reviewer}</bdi> <small className="font-normal text-(--s-subtle)">{formatDate(review.submittedAt, locale)}</small>
            </span>
            <span dir="ltr">{formatNumber(review.score, locale, { maximumFractionDigits: 0 })}%</span>
          </h3>
          <ul className="mt-2 flex flex-col gap-1.5 text-[13px]">
            {review.criteria.map(({ id, name }) => (
              <li key={id}>
                <span className="flex justify-between gap-3">
                  <bdi>{name}</bdi>
                  <b dir="ltr">{review.ratings[id]?.rating ?? "—"} / 5</b>
                </span>
                {review.ratings[id]?.note && <bdi className="block [overflow-wrap:anywhere] text-(--s-subtle)">{review.ratings[id].note}</bdi>}
              </li>
            ))}
          </ul>
          {review.notes && <p className="mt-2 text-[13px] leading-[1.8] [overflow-wrap:anywhere] whitespace-pre-wrap" dir="auto">{review.notes}</p>}
        </article>
      ))}
    </SectionCard>
  );
}

const wordsIn = (value: unknown, locale: string) => {
  const words = value as { ar?: unknown; en?: unknown } | null | undefined;
  return say({ ar: String(words?.ar ?? ""), en: String(words?.en ?? "") }, locale);
};

async function Events({ application }: { application: ApplicationDetail }) {
  const [t, locale] = await Promise.all([getTranslations("team.events"), getLocale()]);
  const line = ({ type, data }: ApplicationDetail["events"][number]): string => {
    if (type === "stage") return t("stage", { from: wordsIn(data.from, locale), to: wordsIn(data.to, locale) });
    if (type === "tags") return data.added ? t("tagAdded", { tag: String(data.added) }) : t("tagRemoved", { tag: String(data.removed) });
    if (type.startsWith("interview") && typeof data.at === "string") {
      const { day, time } = interviewTime(data.at, TEAM_ZONE, locale);
      return t(type as "interview", { when: `${day} · ${time}` });
    }
    return t.has(type as "applied") ? t(type as "applied") : type;
  };
  return (
    <SectionCard icon={History} title={t("title")}>
      <ol className="flex flex-col gap-2.5">
        {application.events.map((event) => (
          <li key={event.id} className="flex flex-wrap justify-between gap-x-3 text-[13px]">
            <span className="[overflow-wrap:anywhere]">
              {line(event)}
              {event.actor && <span className="text-(--s-subtle)"> · {event.actor}</span>}
            </span>
            <time dateTime={event.createdAt} className="text-(--s-subtle)">
              {formatDate(event.createdAt, locale)}
            </time>
          </li>
        ))}
        {application.events.length === 0 && (
          <li className="flex items-center gap-2 text-[13px] text-(--s-subtle)">
            <ClipboardList aria-hidden className="size-4" />
            {t("none")}
          </li>
        )}
      </ol>
    </SectionCard>
  );
}
