import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Callout, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Strong } from "./kit/components.js";

/*
 * The media buyers directory's review outcome (ROADMAP.md F-151): the buyer is
 * told their profile was approved or rejected (a pause sends nothing). One
 * email, Arabic first then English, because the sign-up form has no language
 * of its own. The reject reason is the admin's text, shown as written.
 */

export type MediaBuyerReviewOutcome = "approved" | "rejected";

const copy = {
  ar: {
    approved: {
      pill: "تم قبول ملفك",
      heading: "ملفك ظاهر الآن في دليل ميديا باير",
      lead: "قبلنا ملفك. يقدر أصحاب المتاجر الآن يجدونك ويتواصلون معك.",
    },
    rejected: {
      pill: "لم نقبل ملفك",
      heading: "لم نقبل ملفك هذه المرة",
      lead: "راجعنا ملفك ولم نقبله. عدّل ما يلزم وأرسله مرة أخرى.",
    },
    reason: "السبب",
    cta: "افتح الدليل",
  },
  en: {
    approved: {
      pill: "Profile approved",
      heading: "You're now listed in the media buyers directory",
      lead: "We approved your profile. Store owners can now find you and contact you.",
    },
    rejected: {
      pill: "Profile not approved",
      heading: "We couldn't approve your profile this time",
      lead: "We reviewed your profile and didn't approve it. Fix what's needed and send it again.",
    },
    reason: "Reason",
    cta: "Open the directory",
  },
} as const;

export function mediaBuyerReviewedSubject(outcome: MediaBuyerReviewOutcome) {
  return outcome === "approved"
    ? "تم قبول ملفك في دليل ميديا باير · Your media buyer profile was approved"
    : "بخصوص ملفك في دليل ميديا باير · About your media buyer profile";
}

export interface MediaBuyerReviewedEmailProps {
  outcome: MediaBuyerReviewOutcome;
  /** The admin's reason (rejections), shown as written. */
  reason?: string | null | undefined;
  directoryUrl: string;
}

export function MediaBuyerReviewedEmail({ outcome, reason, directoryUrl }: MediaBuyerReviewedEmailProps) {
  const ar = emailFrame(PLATFORM_BRAND, "ar");
  const en = emailFrame(PLATFORM_BRAND, "en");
  const a = copy.ar[outcome];
  const e = copy.en[outcome];
  const tone = outcome === "approved" ? "success" : "warning";
  const showReason = outcome === "rejected" && reason;

  return (
    <EmailShell
      f={ar}
      audience="seller"
      title={mediaBuyerReviewedSubject(outcome)}
      preview={`${a.lead} ${e.lead}`}
      footer={<SellerHelpLine f={ar} />}
    >
      <Block f={ar} padding="36px 32px 8px">
        <Pill f={ar} tone={tone}>
          {a.pill}
        </Pill>
        <H1 f={ar} flush>
          {a.heading}
        </H1>
        <Lead f={ar}>{a.lead}</Lead>
        {showReason ? (
          <Callout f={ar}>
            <Strong>{copy.ar.reason}</Strong>
            <div dir="auto" style={{ whiteSpace: "pre-line" }}>
              {reason}
            </div>
          </Callout>
        ) : null}
      </Block>
      <Block f={en} divider padding="0 32px 8px">
        <Pill f={en} tone={tone}>
          {e.pill}
        </Pill>
        <H1 f={en} flush>
          {e.heading}
        </H1>
        <Lead f={en}>{e.lead}</Lead>
        {showReason ? (
          <Callout f={en}>
            <Strong>{copy.en.reason}</Strong>
            <div dir="auto" style={{ whiteSpace: "pre-line" }}>
              {reason}
            </div>
          </Callout>
        ) : null}
      </Block>
      <Block f={ar} padding="0 32px 32px" last>
        <Cta f={ar} href={directoryUrl} label={`${copy.ar.cta} · ${copy.en.cta}`} />
      </Block>
    </EmailShell>
  );
}
