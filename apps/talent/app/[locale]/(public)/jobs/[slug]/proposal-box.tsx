import { Clock, MailOpen } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ProposalStatus } from "@workspace/lib/freelancers";
import { getJobViewer, getOwnFreelancer, getOwnProposal, lastBlocked, type PublicJobCard } from "@workspace/lib/freelancers/server";
import { askProposalReview } from "@/actions/proposals";
import { ChatLink } from "@/components/chat/chat-link";
import { ProposalSummary } from "@/components/proposals/proposal-summary";
import { DETAIL_HEADING } from "@/components/public/detail-parts";
import { RefusedText } from "@/components/refused-text.client";
import { Button, Note, SectionCard } from "@/components/ui";
import { WhatsappForm } from "@/components/whatsapp-form";
import { Link } from "@/i18n/navigation";
import { signInHref } from "@/lib/auth/next-path.lib";
import { sessionUserId } from "@/lib/auth/session.server";
import { ProposalForm } from "./proposal-form.client";

/** The author can still write or change it. */
const WRITING: ProposalStatus[] = ["needs_changes", "in_review", "withdrawn"];

/** What this visitor can do about the job: sign in, write a proposal, or see the one they sent. */
export async function ProposalBox({ job }: { job: PublicJobCard }) {
  const [t, userId] = await Promise.all([getTranslations("proposals"), sessionUserId()]);
  const page = `/jobs/${job.shortId}`;
  if (!userId) return <Step title={t("send")} body={t("signInBody")} href={signInHref("/login", page)} action={t("signIn")} />;

  const [viewer, freelancer, proposal] = await Promise.all([getJobViewer(userId, job.id), getOwnFreelancer(userId), getOwnProposal(userId, job.id)]);
  if (viewer.owner) return <Step title={t("ownTitle")} body={t("ownBody")} href={`/dashboard/jobs/${job.id}`} action={t("ownAction")} />;
  if (!freelancer) return <Step title={t("send")} body={t("profileBody")} href="/welcome?as=work" action={t("profileAction")} />;

  const contact = viewer.whatsapp && <WhatsappForm about="job" id={job.id} message={t("jobMessage", { title: job.title })} label={t("askWhatsapp")} />;
  if (proposal && !WRITING.includes(proposal.status)) {
    return (
      <section className="flex flex-col gap-4">
        <h2 className={DETAIL_HEADING}>{t("yours")}</h2>
        <ProposalSummary proposal={proposal} full />
        {contact}
      </section>
    );
  }
  if (freelancer.status !== "active") return <Step title={t("send")} body={t(freelancer.pausedBy === "admin" ? "pausedByAdmin" : "paused")} href="/dashboard/settings" action={t("pausedAction")} />;
  if (!freelancer.photoPath) return <Step title={t("send")} body={t("photoBody")} href="/dashboard/profile" action={t("photoAction")} />;

  const draft = proposal?.status === "withdrawn" ? null : proposal;
  const refused = draft?.status === "needs_changes";
  return (
    <section id="proposal" className="flex flex-col gap-4">
      <h2 className={DETAIL_HEADING}>{t("send")}</h2>
      {viewer.invited && !draft && (
        <Note tone="info" icon={MailOpen}>
          {t("invited", { client: job.client })}
          <span className="mt-2 block">
            <ChatLink about={{ kind: "job", id: job.id }} variant="mini" size="sm">
              {t("chat")}
            </ChatLink>
          </span>
        </Note>
      )}
      {refused && <RefusedText problem={await lastBlocked({ proposalId: draft.id })} reason={draft.adminReason} ask={askProposalReview.bind(null, draft.id)} />}
      {draft?.status === "in_review" && (
        <Note tone="amber" icon={Clock}>
          {t("inReviewNote")}
        </Note>
      )}
      <ProposalForm jobId={job.id} currency={job.currency} proposal={draft} />
      {contact && (
        <div className="flex flex-col gap-2">
          <p className="text-[13px] text-(--s-muted)">{t("whatsappNote")}</p>
          {contact}
        </div>
      )}
    </section>
  );
}

function Step({ title, body, href, action }: { title: string; body: string; href: string; action: string }) {
  return (
    <SectionCard title={title} description={body}>
      <Button asChild className="self-start max-[600px]:w-full">
        <Link href={href} rel="nofollow" prefetch={false}>
          {action}
        </Link>
      </Button>
    </SectionCard>
  );
}
