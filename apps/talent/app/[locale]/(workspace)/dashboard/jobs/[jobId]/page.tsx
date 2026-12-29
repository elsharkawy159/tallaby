import { Suspense } from "react";
import { AlertCircle, Inbox, MapPin, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { freelancerImageUrl, WAITING_PROPOSAL } from "@workspace/lib/freelancers";
import { getOwnJob, listJobProposals, type JobProposal, type OwnJob } from "@workspace/lib/freelancers/server";
import { placeLabel } from "@workspace/lib/places";
import { decideProposal, shortlistProposal } from "@/actions/proposals";
import { ActionButton } from "@/components/action-button.client";
import { ChatLink } from "@/components/chat/chat-link";
import { FileList } from "@/components/file-list";
import { OfferTerms, PROPOSAL_TONES } from "@/components/proposals/proposal-summary";
import { Prose } from "@/components/public/detail-parts";
import { Rating } from "@/components/service-card";
import { Button, Card, EmptyState, Note, PageContainer, PageHeader, StatusBadge } from "@/components/ui";
import { Avatar } from "@/components/ui/avatar";
import { CardsSkeleton } from "@/components/ui/cards-skeleton";
import { WhatsappForm } from "@/components/whatsapp-form";
import { Link } from "@/i18n/navigation";
import { requireClient } from "@/lib/auth/session.server";
import { JobButtons, JobState } from "../jobs.data";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("jobs");
  return { title: t("proposalsTitle") };
}

type Props = { params: Promise<{ jobId: string }> };

export default function JobPage({ params }: Props) {
  return (
    <PageContainer>
      <Suspense fallback={<CardsSkeleton />}>
        <JobData params={params} />
      </Suspense>
    </PageContainer>
  );
}

/** One of the client's jobs, and the proposals to compare. */
async function JobData({ params }: Props) {
  const [{ jobId }, { userId }] = await Promise.all([params, requireClient()]);
  const job = await getOwnJob(userId, jobId);
  if (!job) notFound();
  const [t, proposals] = await Promise.all([getTranslations("jobs"), listJobProposals(userId, jobId)]);
  const waiting = job.status === "open" || job.status === "paused";
  return (
    <>
      <PageHeader back={{ href: "/dashboard/jobs", label: t("title") }} title={<bdi>{job.title}</bdi>} actions={<JobButtons job={job} />} />
      <div className="flex flex-wrap items-center gap-3">
        <JobState job={job} />
        <span className="text-[13px] text-(--s-muted)">{t("proposalsCount", { count: proposals.length })}</span>
      </div>
      {job.status === "removed" && job.adminReason && (
        <Note tone="danger" icon={AlertCircle}>
          <b className="block font-bold">{t("removedTitle")}</b>
          <span className="[overflow-wrap:anywhere] whitespace-pre-line">{job.adminReason}</span>
        </Note>
      )}
      {job.status === "needs_changes" && (
        <Note tone="danger" icon={AlertCircle}>
          {t("needsChangesNote")}
        </Note>
      )}
      {job.ended && waiting && <Note tone="amber">{t("endedNote")}</Note>}
      {proposals.length === 0 ? (
        waiting && (
          <Card>
            <EmptyState
              icon={Inbox}
              title={t("noProposalsTitle")}
              description={t("noProposalsBody")}
              action={
                <Button asChild variant="outline">
                  <Link href="/freelancers">{t("findPeople")}</Link>
                </Button>
              }
            />
          </Card>
        )
      ) : (
        <>
          {waiting && <Note>{t("dealNote")}</Note>}
          <ul className="grid grid-cols-2 items-start gap-(--s-gap-page) max-[1180px]:grid-cols-1">
            {proposals.map((proposal) => (
              <li key={proposal.id} className="min-w-0">
                <Proposal proposal={proposal} job={job} />
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

async function Proposal({ proposal, job }: { proposal: JobProposal; job: OwnJob }) {
  const [t, tPublic, locale] = await Promise.all([getTranslations("proposals"), getTranslations("public"), getLocale()]);
  const { freelancer, status } = proposal;
  const place = [freelancer.city, freelancer.country && placeLabel(freelancer.country, locale)].filter(Boolean).join(tPublic("comma"));
  const canAnswer = WAITING_PROPOSAL.includes(status) && (job.status === "open" || job.status === "paused");
  const picked = status === "shortlisted";
  return (
    <Card className="flex flex-col gap-4 p-(--s-pad-card) max-[600px]:p-4">
      <div className="flex items-start gap-3.5">
        <Avatar name={freelancer.name} src={freelancerImageUrl(freelancer.photoPath)} size={52} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-[15px] font-bold text-(--s-ink)">
            {freelancer.open ? (
              <Link href={`/freelancers/${freelancer.username}`} target="_blank" className="hover:underline">
                <bdi>{freelancer.name}</bdi>
              </Link>
            ) : (
              <bdi>{freelancer.name}</bdi>
            )}
          </h2>
          <p className="truncate text-[13px] text-(--s-muted)">
            <bdi>{freelancer.jobTitle}</bdi>
          </p>
          <p className="flex flex-wrap items-center gap-x-3 text-xs text-(--s-subtle)">
            {place && (
              <span className="inline-flex items-center gap-1">
                <MapPin aria-hidden className="size-3" />
                {place}
              </span>
            )}
            {freelancer.ratingCount > 0 && <Rating count={freelancer.ratingCount} sum={(freelancer.ratingAverage ?? 0) * freelancer.ratingCount} />}
          </p>
        </div>
        {status !== "submitted" && <StatusBadge tone={PROPOSAL_TONES[status]}>{t(`clientStates.${status as "accepted"}`)}</StatusBadge>}
      </div>
      <OfferTerms offer={proposal} />
      <Prose>{proposal.letter}</Prose>
      <FileList files={proposal.files} />
      {canAnswer && proposal.late && <p className="text-[13px] font-semibold text-destructive">{t("late")}</p>}
      {canAnswer && (
        <div className="flex flex-wrap items-center gap-2 border-t border-(--s-line-soft) pt-4">
          {!proposal.late && (
            <ActionButton
              size="sm"
              variant="solid"
              action={decideProposal.bind(null, proposal.id, true)}
              done={t("acceptedToast")}
              confirm={{ title: t("acceptTitle", { name: freelancer.name }), body: t("acceptBody"), submit: t("acceptConfirm") }}
            >
              {t("accept")}
            </ActionButton>
          )}
          <ChatLink about={{ kind: "proposal", id: proposal.id }} variant="mini" size="sm">
            {t("chat")}
          </ChatLink>
          <ActionButton size="sm" variant="mini" action={shortlistProposal.bind(null, proposal.id, !picked)} done={t(picked ? "unshortlistedToast" : "shortlistedToast")}>
            <Star aria-hidden />
            {t(picked ? "unshortlist" : "shortlist")}
          </ActionButton>
          <ActionButton size="sm" variant="mini" action={decideProposal.bind(null, proposal.id, false)} done={t("rejectedToast")} confirm={{ title: t("rejectTitle"), body: t("rejectBody"), submit: t("rejectConfirm"), danger: true }}>
            {t("reject")}
          </ActionButton>
        </div>
      )}
      {status === "accepted" && (
        <div className="flex flex-col items-start gap-2 border-t border-(--s-line-soft) pt-4">
          <p className="text-[13px] text-(--s-muted)">{t("clientAcceptedNote")}</p>
          <div className="flex flex-wrap gap-2">
            {proposal.projectId && (
              <Button asChild variant="solid" size="sm">
                <Link href={`/dashboard/projects/${proposal.projectId}`}>{t("project")}</Link>
              </Button>
            )}
            <ChatLink about={{ kind: "proposal", id: proposal.id }} variant={proposal.projectId ? "mini" : "solid"} size="sm">
              {t("chat")}
            </ChatLink>
            <WhatsappForm about="proposal" id={proposal.id} size="sm" message={t("clientMessage", { name: freelancer.name, title: job.title })} label={t("clientWhatsapp")} />
          </div>
        </div>
      )}
    </Card>
  );
}
