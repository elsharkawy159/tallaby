import { getLocale, getTranslations } from "next-intl/server";
import { freelancerPrice, jobSlug, type JobStatus, type ProposalStatus } from "@workspace/lib/freelancers";
import type { JobProposal, OwnProposal } from "@workspace/lib/freelancers/server";
import { withdrawProposal } from "@/actions/proposals";
import { ActionButton } from "@/components/action-button.client";
import { ChatLink } from "@/components/chat/chat-link";
import { FileList } from "@/components/file-list";
import { Prose } from "@/components/public/detail-parts";
import { Button, Card, StatusBadge, type BadgeTone } from "@/components/ui";
import { WhatsappForm } from "@/components/whatsapp-form";
import { Link } from "@/i18n/navigation";
import { formatDate, formatDay } from "@/lib/i18n/format.lib";

export const PROPOSAL_TONES: Record<ProposalStatus, BadgeTone> = { needs_changes: "danger", in_review: "warning", submitted: "info", shortlisted: "success", accepted: "success", rejected: "muted", withdrawn: "muted", expired: "muted" };

/** Price, time and steps of an offer, the same for both sides. */
export async function OfferTerms({ offer }: { offer: Pick<JobProposal, "price" | "currency" | "deliveryDays" | "milestones" | "validUntil"> }) {
  const [t, tPublic, locale] = await Promise.all([getTranslations("proposals"), getTranslations("public"), getLocale()]);
  return (
    <div className="flex flex-col gap-2.5">
      <p className="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[13px] text-(--s-muted)">
        <b className="text-lg font-bold text-(--s-ink)">{freelancerPrice(offer.price, offer.currency, locale)}</b>
        <span>{t("within", { days: tPublic("service.days", { days: offer.deliveryDays }) })}</span>
        {offer.validUntil && <span>{t("validTo", { date: formatDay(offer.validUntil, locale) })}</span>}
      </p>
      {offer.milestones.length > 0 && (
        <ol className="flex flex-col divide-y divide-(--s-line-soft) rounded-(--s-r-field) border border-(--s-line) px-3.5 text-[13px]">
          {offer.milestones.map(({ title, amount }, index) => (
            <li key={index} className="flex items-baseline justify-between gap-4 py-2">
              <bdi className="min-w-0 [overflow-wrap:anywhere] text-(--s-text)">{title}</bdi>
              <span className="shrink-0 font-semibold text-(--s-ink)">{freelancerPrice(amount, offer.currency, locale)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

/** Someone's own proposal: where it stands, and what they can still do. `full` is on the job's own page. */
export async function ProposalSummary({ proposal, full = false }: { proposal: OwnProposal; full?: boolean }) {
  const [t, locale] = await Promise.all([getTranslations("proposals"), getLocale()]);
  const { job, status } = proposal;
  const writing = status === "needs_changes" || status === "in_review";
  const href = `/jobs/${jobSlug(job.title, job.shortId)}`;
  const note = status === "accepted" ? acceptedNote(job.status) : status === "needs_changes" || status === "in_review" || status === "expired" ? status : null;
  return (
    <Card className="flex flex-col gap-3.5 p-(--s-pad-card) max-[600px]:p-4">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={PROPOSAL_TONES[status]}>{t(`states.${status}`)}</StatusBadge>
        <time dateTime={proposal.submittedAt ?? proposal.createdAt} className="text-xs text-(--s-subtle)">
          {formatDate(proposal.submittedAt ?? proposal.createdAt, locale)}
        </time>
      </div>
      {!full && (
        <h2 className="text-[15px] leading-[1.6] font-bold [overflow-wrap:anywhere] text-(--s-ink)">
          {job.open ? (
            <Link href={href} className="hover:underline">
              <bdi>{job.title}</bdi>
            </Link>
          ) : (
            <bdi>{job.title}</bdi>
          )}
        </h2>
      )}
      <OfferTerms offer={proposal} />
      {full && <Prose>{proposal.letter}</Prose>}
      {full && <FileList files={proposal.files} />}
      {note && <p className="text-[13px] text-(--s-muted)">{t(`notes.${note}`, { client: job.client ?? t("someone") })}</p>}
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {writing && job.open && !full && (
          <Button asChild variant="outline" size="sm">
            <Link href={`${href}#proposal`}>{t("open")}</Link>
          </Button>
        )}
        {proposal.projectId && (
          <Button asChild variant="solid" size="sm">
            <Link href={`/dashboard/projects/${proposal.projectId}`}>{t("project")}</Link>
          </Button>
        )}
        {(status === "shortlisted" || status === "accepted") && (
          <ChatLink about={{ kind: "proposal", id: proposal.id }} variant={proposal.projectId ? "mini" : "solid"} size="sm">
            {t("chat")}
          </ChatLink>
        )}
        {job.whatsapp && <WhatsappForm about="proposal" id={proposal.id} size="sm" message={t("dealMessage", { title: job.title })} label={t("dealWhatsapp")} />}
        {(writing || status === "submitted" || status === "shortlisted") && (
          <ActionButton variant="mini" size="sm" action={withdrawProposal.bind(null, proposal.id)} done={t("withdrawn")} confirm={{ title: t("withdrawTitle"), body: t("withdrawBody"), submit: t("withdrawConfirm"), danger: true }}>
            {t("withdraw")}
          </ActionButton>
        )}
      </div>
    </Card>
  );
}

const acceptedNote = (job: JobStatus) => (job === "completed" ? "completed" : job === "cancelled" ? "cancelled" : "accepted");
