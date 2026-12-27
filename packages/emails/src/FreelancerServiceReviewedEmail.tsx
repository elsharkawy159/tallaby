import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Callout, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Strong } from "./kit/components.js";

/*
 * What Admin decided about a freelancer's service (ROADMAP.md F-182). One
 * email per decision, Arabic first then English, because a freelancer's
 * account keeps no language. The reason is Admin's text, shown as written.
 */

export const FREELANCER_SERVICE_OUTCOMES = ["approved", "rejected", "changes_approved", "changes_rejected", "taken_down"] as const;
export type FreelancerServiceOutcome = (typeof FREELANCER_SERVICE_OUTCOMES)[number];

type Copy = { pill: string; heading: string; lead: (title: string) => string };

const ar: Record<FreelancerServiceOutcome, Copy> = {
  approved: {
    pill: "قُبلت الخدمة",
    heading: "وافقنا على خدمتك",
    lead: (title) => `يمكن للتجار رؤية «${title}» والتواصل معك ما دامت ظاهرة.`,
  },
  rejected: {
    pill: "لم تُقبل الخدمة",
    heading: "لم نوافق على خدمتك هذه المرة",
    lead: (title) => `راجعنا «${title}». عدّل ما يلزم وأرسلها مرة أخرى.`,
  },
  changes_approved: {
    pill: "قُبل التعديل",
    heading: "وافقنا على تعديل خدمتك",
    lead: (title) => `يرى التجار الآن النسخة الجديدة من «${title}».`,
  },
  changes_rejected: {
    pill: "لم يُقبل التعديل",
    heading: "لم نوافق على تعديل خدمتك",
    lead: (title) => `لم يتغير ما يراه التجار. عدّل «${title}» وأرسلها مرة أخرى.`,
  },
  taken_down: {
    pill: "أُوقفت الخدمة",
    heading: "أوقفنا عرض خدمتك",
    lead: (title) => `لم يعد التجار يرون «${title}». عدّل ما يلزم وأرسلها مرة أخرى.`,
  },
};

const en: Record<FreelancerServiceOutcome, Copy> = {
  approved: {
    pill: "Service approved",
    heading: "We approved your service",
    lead: (title) => `Sellers can see “${title}” and contact you while it's visible.`,
  },
  rejected: {
    pill: "Service not approved",
    heading: "We didn't approve your service this time",
    lead: (title) => `We reviewed “${title}”. Fix what's needed and send it again.`,
  },
  changes_approved: {
    pill: "Edit approved",
    heading: "We approved the edit to your service",
    lead: (title) => `Sellers now see the new version of “${title}”.`,
  },
  changes_rejected: {
    pill: "Edit not approved",
    heading: "We didn't approve the edit to your service",
    lead: (title) => `What sellers see hasn't changed. Fix “${title}” and send it again.`,
  },
  taken_down: {
    pill: "Service taken down",
    heading: "We took your service down",
    lead: (title) => `Sellers no longer see “${title}”. Fix what's needed and send it again.`,
  },
};

const isApproval = (outcome: FreelancerServiceOutcome) => outcome === "approved" || outcome === "changes_approved";

export const freelancerServiceReviewedSubject = (outcome: FreelancerServiceOutcome) => `${ar[outcome].heading} · ${en[outcome].heading}`;

export interface FreelancerServiceReviewedEmailProps {
  outcome: FreelancerServiceOutcome;
  /** The service's title. */
  title: string;
  /** Admin's reason, shown as written. Ignored for an approval. */
  reason: string | null;
  servicesUrl: string;
}

export function FreelancerServiceReviewedEmail({ outcome, title, reason, servicesUrl }: FreelancerServiceReviewedEmailProps) {
  const languages = [
    { f: emailFrame(PLATFORM_BRAND, "ar"), copy: ar[outcome], reasonLabel: "السبب" },
    { f: emailFrame(PLATFORM_BRAND, "en"), copy: en[outcome], reasonLabel: "Reason" },
  ];
  const f = languages[0]!.f;
  const shownReason = isApproval(outcome) ? null : reason;

  return (
    <EmailShell f={f} audience="seller" title={freelancerServiceReviewedSubject(outcome)} preview={`${ar[outcome].lead(title)} ${en[outcome].lead(title)}`} footer={<SellerHelpLine f={f} />}>
      {languages.map(({ f: frame, copy, reasonLabel }, index) => (
        <Block key={reasonLabel} f={frame} divider={index > 0} padding={index > 0 ? "0 32px 8px" : "36px 32px 8px"}>
          <Pill f={frame} tone={isApproval(outcome) ? "success" : "warning"}>
            {copy.pill}
          </Pill>
          <H1 f={frame} flush>
            {copy.heading}
          </H1>
          <Lead f={frame}>{copy.lead(title)}</Lead>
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
        <Cta f={f} href={servicesUrl} label="افتح خدماتك · Open your services" />
      </Block>
    </EmailShell>
  );
}
