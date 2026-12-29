import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, freelancerPrice } from "@workspace/lib/freelancers";
import { getTalentProject, type ProjectDetail } from "@workspace/lib/freelancers/server";
import { PROJECT_TONES } from "@/components/deals/deal-states";
import { FileList } from "@/components/file-list";
import { Prose } from "@/components/public/detail-parts";
import { Reviews } from "@/components/reviews";
import { Button, Card, Note, PageContainer, PageHeader, SectionCard, StatusBadge } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { Link } from "@/i18n/navigation";
import { requireMember } from "@/lib/auth/session.server";
import { formatDate, formatDay, formatTime } from "@/lib/i18n/format.lib";
import { ProjectActions } from "./project-actions.client";
import { ReplyForm, ReportReview, ReviewForm } from "./review.client";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("deals");
  return { title: t("one") };
}

type Props = { params: Promise<{ id: string }> };

export default function ProjectPage({ params }: Props) {
  return (
    <PageContainer>
      <Suspense fallback={<CardsSkeleton />}>
        <ProjectData params={params} />
      </Suspense>
    </PageContainer>
  );
}

/** One agreement: its terms, what happened, and what the reader can do next. */
async function ProjectData({ params }: Props) {
  const [{ id }, { userId }] = await Promise.all([params, requireMember()]);
  const project = await getTalentProject(userId, id);
  if (!project) notFound();
  const [t, tChat, locale] = await Promise.all([getTranslations("deals"), getTranslations("chat"), getLocale()]);
  const { person, side, status, events } = project;
  const name = person.name ?? tChat("someone");
  return (
    <>
      <PageHeader back={{ href: "/dashboard/projects", label: t("title") }} title={<bdi>{project.title}</bdi>} />
      <div className="grid grid-cols-[minmax(0,1fr)_330px] items-start gap-(--s-gap-page) max-[1100px]:grid-cols-1">
        <div className="flex min-w-0 flex-col gap-(--s-gap-page)">
          <Card className="flex flex-col items-start gap-3 p-(--s-pad-card) max-[600px]:p-4">
            <StatusBadge tone={PROJECT_TONES[status]}>{t(`states.${status}`)}</StatusBadge>
            <p className="text-sm leading-[1.8] text-(--s-text)">{t(`next.${side}.${status}`, { name })}</p>
            <ProjectActions id={project.id} side={side} status={status} name={name} />
          </Card>
          {status === "completed" && <Review project={project} name={name} />}
          <SectionCard title={t("history")}>
            <ol className="flex flex-col divide-y divide-(--s-line-soft)">
              {events.map((event) => (
                <li key={event.id} className="flex flex-col gap-1.5 py-3.5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <b className="text-sm font-bold text-(--s-ink)">{t(`events.${event.kind}_${event.mine ? "me" : "them"}`, { name })}</b>
                    <time dateTime={event.at} className="text-xs text-(--s-subtle)">
                      {formatDate(event.at, locale)}, {formatTime(event.at, locale)}
                    </time>
                  </div>
                  {event.note && <Prose>{event.note}</Prose>}
                  <FileList files={event.files} />
                </li>
              ))}
            </ol>
          </SectionCard>
          <SectionCard title={t("scope")}>
            <Prose>{project.description}</Prose>
          </SectionCard>
        </div>
        <Card className="flex flex-col gap-4 p-(--s-pad-card) max-[600px]:p-4">
          <div className="flex items-center gap-3">
            <Avatar name={name} src={freelancerImageUrl(person.photoPath)} size={44} />
            <div className="min-w-0">
              <b className="block truncate text-sm font-bold text-(--s-ink)">
                {person.username ? (
                  <Link href={`/freelancers/${person.username}`} className="hover:underline">
                    <bdi>{name}</bdi>
                  </Link>
                ) : (
                  <bdi>{name}</bdi>
                )}
              </b>
              <span className="text-xs text-(--s-subtle)">{t(side === "hire" ? "theFreelancer" : "theClient")}</span>
            </div>
          </div>
          <dl className="flex flex-col gap-2 border-t border-(--s-line-soft) pt-4 text-sm">
            <Fact label={t("price")}>{freelancerPrice(project.price, project.currency, locale)}</Fact>
            <Fact label={t("dueOn")}>{formatDay(project.dueOn, locale)}</Fact>
            <Fact label={t("agreedOn")}>{formatDate(project.createdAt, locale)}</Fact>
          </dl>
          {project.conversationId && (
            <Button asChild variant="outline">
              <Link href={`/dashboard/messages/${project.conversationId}`}>{t("messages")}</Link>
            </Button>
          )}
          {!project.conversationId && project.proposalId && person.name && (
            <Button asChild variant="outline">
              <Link href={`/chat/proposal/${project.proposalId}`} prefetch={false}>
                {t("messages")}
              </Link>
            </Button>
          )}
          <p className="text-xs leading-[1.7] text-(--s-subtle)">{t("direct")}</p>
        </Card>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-(--s-muted)">{label}</dt>
      <dd className="text-end font-semibold text-(--s-ink)">{children}</dd>
    </div>
  );
}

async function Review({ project: { id, side, person, review }, name }: { project: ProjectDetail; name: string }) {
  const [t, tNav] = await Promise.all([getTranslations("deals.review"), getTranslations("chat")]);
  const you = tNav("you").replace(/:$/, "");
  if (side === "hire" && (!review || (!review.reply && !review.hidden))) {
    // Someone who deleted their profile has no page a review could show on.
    return (
      <SectionCard title={t(review ? "yours" : "title", { name })} description={t("body")}>
        <ReviewForm key={review?.id} projectId={id} saved={review} />
      </SectionCard>
    );
  }
  if (!review) return null;
  return (
    <SectionCard title={t(side === "hire" ? "yours" : "theirs", { name })}>
      <div className="flex flex-col gap-4">
        {review.hidden && <Note>{t("hidden")}</Note>}
        <Reviews reviews={[{ ...review, name: side === "hire" ? you : name }]} freelancer={side === "hire" ? (person.name ?? name) : you} />
        {side === "work" && !review.hidden && (
          <>
            <ReplyForm key={review.reply} reviewId={review.id} reply={review.reply} />
            {review.reported ? <p className="text-xs text-(--s-subtle)">{t("reported")}</p> : <ReportReview reviewId={review.id} />}
          </>
        )}
      </div>
    </SectionCard>
  );
}
