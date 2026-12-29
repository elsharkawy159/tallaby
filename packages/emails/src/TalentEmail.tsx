import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Callout, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Strong } from "./kit/components.js";

/*
 * Jobs and proposals on talent.tallaby.com (ROADMAP.md F-189d). Arabic first,
 * then English, because these accounts keep no language. No email holds a phone
 * number, an address or the text of a proposal or a message: it leads to the page that does.
 */

export const TALENT_EMAIL_KINDS = ["proposal_received", "proposal_accepted", "proposal_rejected", "job_invitation", "job_allowed", "proposal_allowed", "text_refused", "job_removed", "message_unread"] as const;
export type TalentEmailKind = (typeof TALENT_EMAIL_KINDS)[number];

type Tone = "success" | "warning";
/** `title` is the job's (empty for a message), `name` the other person's. */
type Copy = { heading: string; lead: (title: string, name: string) => string; cta: string };

const ar: Record<TalentEmailKind, Copy> = {
  proposal_received: { heading: "وصلك عرض جديد", lead: (title, name) => `أرسل ${name} عرضًا لمشروعك «${title}».`, cta: "اقرأ العرض" },
  proposal_accepted: { heading: "قُبل عرضك", lead: (title, name) => `اختارك ${name} لمشروع «${title}». اكتبا المطلوب ومواعيد الدفع قبل البدء. الدفع بينكما مباشرة، وطلبي لا تضمنه.`, cta: "افتح عروضك" },
  proposal_rejected: { heading: "لم يُختر عرضك هذه المرة", lead: (title) => `اختار العميل ألا يكمل مع عرضك لمشروع «${title}».`, cta: "تصفح مشاريع أخرى" },
  job_invitation: { heading: "دعاك عميل إلى مشروعه", lead: (title, name) => `يريد ${name} أن ترسل عرضًا لمشروع «${title}».`, cta: "اقرأ المشروع" },
  job_allowed: { heading: "مشروعك منشور الآن", lead: (title) => `راجعنا «${title}» ونشرناه. سنرسل لك بريدًا مع كل عرض.`, cta: "افتح مشروعك" },
  proposal_allowed: { heading: "وصل عرضك إلى العميل", lead: (title) => `راجعنا عرضك لمشروع «${title}» وأرسلناه.`, cta: "افتح عروضك" },
  text_refused: { heading: "لم نوافق على النص", lead: (title) => `راجعنا ما كتبته في «${title}». عدّله وأرسله مرة أخرى.`, cta: "عدّل النص" },
  job_removed: { heading: "أزلنا مشروعك من الموقع", lead: (title) => `لم يعد أحد يرى «${title}»، وانتهت العروض التي كانت تنتظر ردك.`, cta: "افتح مشروعك" },
  message_unread: { heading: "وصلتك رسالة جديدة", lead: (_, name) => `كتب لك ${name} على طلبي للمستقلين، ولم تقرأ الرسالة بعد. يمكنك إيقاف هذا البريد من الإعدادات.`, cta: "اقرأ الرسالة" },
};

const en: Record<TalentEmailKind, Copy> = {
  proposal_received: { heading: "You have a new proposal", lead: (title, name) => `${name} sent a proposal for your job “${title}”.`, cta: "Read it" },
  proposal_accepted: { heading: "Your proposal was accepted", lead: (title, name) => `${name} chose you for “${title}”. Write down the work and the payment dates before you start. Payment is directly between you, and Tallaby doesn't guarantee it.`, cta: "Open your proposals" },
  proposal_rejected: { heading: "Your proposal wasn't chosen this time", lead: (title) => `The client decided not to go on with your proposal for “${title}”.`, cta: "Browse other jobs" },
  job_invitation: { heading: "A client invited you to a job", lead: (title, name) => `${name} would like a proposal from you for “${title}”.`, cta: "Read the job" },
  job_allowed: { heading: "Your job is live", lead: (title) => `We looked at “${title}” and posted it. We'll email you each proposal.`, cta: "Open your job" },
  proposal_allowed: { heading: "The client has your proposal", lead: (title) => `We looked at your proposal for “${title}” and sent it.`, cta: "Open your proposals" },
  text_refused: { heading: "We didn't approve the text", lead: (title) => `We looked at what you wrote for “${title}”. Change it and send it again.`, cta: "Change the text" },
  job_removed: { heading: "We removed your job from the site", lead: (title) => `Nobody can see “${title}” any more, and the proposals waiting for your answer ended.`, cta: "Open your job" },
  message_unread: { heading: "You have a new message", lead: (_, name) => `${name} wrote to you on Tallaby Talent and you haven't read it yet. You can turn this email off in Settings.`, cta: "Read the message" },
};

const TONES: Record<TalentEmailKind, Tone> = {
  proposal_received: "success",
  proposal_accepted: "success",
  proposal_rejected: "warning",
  job_invitation: "success",
  job_allowed: "success",
  proposal_allowed: "success",
  text_refused: "warning",
  job_removed: "warning",
  message_unread: "success",
};
const WITH_REASON: readonly TalentEmailKind[] = ["text_refused", "job_removed"];
const PILL = { ar: "طلبي للمستقلين", en: "Tallaby Talent" };

export const talentEmailSubject = (kind: TalentEmailKind) => `${ar[kind].heading} · ${en[kind].heading}`;

export interface TalentEmailProps {
  kind: TalentEmailKind;
  /** The job's title. Empty for a message. */
  title: string;
  /** The other person's name, or empty where the text names nobody. */
  name: string;
  /** Admin's reason, shown as written, for a refusal or a removal. */
  reason: string | null;
  url: string;
}

export function TalentEmail({ kind, title, name, reason, url }: TalentEmailProps) {
  const languages = [
    { f: emailFrame(PLATFORM_BRAND, "ar"), copy: ar[kind], pill: PILL.ar, reasonLabel: "السبب" },
    { f: emailFrame(PLATFORM_BRAND, "en"), copy: en[kind], pill: PILL.en, reasonLabel: "Reason" },
  ];
  const f = languages[0]!.f;
  const shownReason = WITH_REASON.includes(kind) ? reason : null;

  return (
    <EmailShell f={f} audience="seller" title={talentEmailSubject(kind)} preview={`${ar[kind].lead(title, name)} ${en[kind].lead(title, name)}`} footer={<SellerHelpLine f={f} />}>
      {languages.map(({ f: frame, copy, pill, reasonLabel }, index) => (
        <Block key={reasonLabel} f={frame} divider={index > 0} padding={index > 0 ? "0 32px 8px" : "36px 32px 8px"}>
          <Pill f={frame} tone={TONES[kind]}>
            {pill}
          </Pill>
          <H1 f={frame} flush>
            {copy.heading}
          </H1>
          <Lead f={frame}>{copy.lead(title, name)}</Lead>
          {shownReason ? (
            <Callout f={frame}>
              <Strong>{reasonLabel}</Strong>
              <div dir="auto" style={{ whiteSpace: "pre-line" }}>
                {shownReason}
              </div>
            </Callout>
          ) : null}
        </Block>
      ))}
      <Block f={f} padding="0 32px 32px" last>
        <Cta f={f} href={url} label={`${ar[kind].cta} · ${en[kind].cta}`} />
      </Block>
    </EmailShell>
  );
}
