import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Callout, CodeBox, Cta, emailFrame, EmailShell, FooterLink, FooterLines, H1, Lead, Pill, SellerHelpLine, Strong, Text } from "./kit/components.js";
import { formatInsightsMoney } from "./SellerWeeklyInsightsEmail.js";

/*
 * Tallaby Partners, partners.tallaby.com (ROADMAP.md F-202a): what happened to a
 * partner's merchants, ID and withdrawals, and the code that closes the account.
 * In the partner's own language. No email holds a merchant's email or phone, an
 * ID number or a payout account.
 */

export type PartnerNoticeKind = "merchant_signed_up" | "first_payment" | "identity_verified" | "identity_rejected" | "payout_paid" | "payout_rejected";
export type PartnerEmailKind = PartnerNoticeKind | "close_code";
export const PARTNER_EMAIL_KINDS = [
  "merchant_signed_up",
  "first_payment",
  "identity_verified",
  "identity_rejected",
  "payout_paid",
  "payout_rejected",
  "close_code",
] as const satisfies readonly PartnerEmailKind[];

/** `merchant` and `amount` are ready to read, also when the notification lacks them. */
type Details = { merchant: string; amount: string };
type Notice = { subject: string; lead: (details: Details) => string; cta: string };
type Copy = {
  pill: string;
  notices: Record<PartnerNoticeKind, Notice>;
  quoted: (name: string) => string;
  noName: string;
  noAmount: string;
  reason: string;
  switchOff: string;
  settings: string;
  close: { subject: string; lead: string; valid: (minutes: number) => string; notYou: string };
};

const copy: Record<EmailLocale, Copy> = {
  ar: {
    pill: "شركاء طلبي",
    notices: {
      merchant_signed_up: {
        subject: "انضم تاجر جديد عن طريقك",
        lead: ({ merchant }) => `فتح ${merchant} متجرًا على طلبي من رابطك. ساعده على البدء، وعندما يدفع لطلبي تظهر عمولتك في حسابك.`,
        cta: "افتح صفحة التجار",
      },
      first_payment: {
        subject: "أول عمولة لك من هذا التاجر",
        lead: ({ merchant }) => `دفع ${merchant} لطلبي، وهذه أول دفعة منه تكسب منها عمولة.`,
        cta: "شاهد عمولاتك",
      },
      identity_verified: {
        subject: "تأكدنا من هويتك",
        lead: () => "راجعنا بيانات هويتك وقبلناها. يمكنك طلب السحب عندما يصل رصيدك إلى الحد الأدنى.",
        cta: "افتح صفحة السحب",
      },
      identity_rejected: {
        subject: "لم نتمكن من تأكيد هويتك",
        lead: () => "اقرأ السبب، ثم أرسل بيانات هويتك مرة أخرى.",
        cta: "أرسل البيانات مرة أخرى",
      },
      payout_paid: {
        subject: "أرسلنا لك أرباحك",
        lead: ({ amount }) => `حوّلنا ${amount} إلى الحساب الذي اخترته. تجد رقم التحويل في صفحة السحب.`,
        cta: "افتح صفحة السحب",
      },
      payout_rejected: {
        subject: "لم يكتمل طلب السحب",
        lead: ({ amount }) => `لم نحوّل ${amount}، وعاد المبلغ إلى رصيدك. اقرأ السبب قبل أن تطلب السحب مرة أخرى.`,
        cta: "افتح صفحة السحب",
      },
    },
    quoted: (name) => `«${name}»`,
    noName: "أحد التجار",
    noAmount: "مبلغ السحب",
    reason: "السبب",
    switchOff: "يمكنك إيقاف هذه الرسائل من",
    settings: "الإعدادات",
    close: {
      subject: "رمز إغلاق حسابك في شركاء طلبي",
      lead: "طلبت إغلاق حسابك في شركاء طلبي. اكتب هذا الرمز في صفحة الإعدادات لتأكيد الطلب.",
      valid: (minutes) => `الرمز صالح لمدة ${minutes} دقائق.`,
      notYou: "لم تطلب إغلاق الحساب؟ تجاهل هذه الرسالة، ولن يتغير شيء. ولا تعطِ هذا الرمز لأي شخص.",
    },
  },
  en: {
    pill: "Tallaby Partners",
    notices: {
      merchant_signed_up: {
        subject: "A new merchant joined through you",
        lead: ({ merchant }) => `${merchant} opened a store on Tallaby from your link. Help them get started. When they pay Tallaby, your commission shows in your account.`,
        cta: "Open your merchants",
      },
      first_payment: {
        subject: "Your first commission from this merchant",
        lead: ({ merchant }) => `${merchant} paid Tallaby. This is their first payment that earned you a commission.`,
        cta: "See your commissions",
      },
      identity_verified: {
        subject: "We confirmed your ID",
        lead: () => "We checked your ID details and accepted them. You can withdraw once your balance reaches the minimum.",
        cta: "Open payouts",
      },
      identity_rejected: {
        subject: "We couldn't confirm your ID",
        lead: () => "Read the reason, then send your ID details again.",
        cta: "Send your details again",
      },
      payout_paid: {
        subject: "We sent your earnings",
        lead: ({ amount }) => `We sent ${amount} to the account you chose. The transfer number is on your payouts page.`,
        cta: "Open payouts",
      },
      payout_rejected: {
        subject: "Your withdrawal didn't go through",
        lead: ({ amount }) => `We didn't send ${amount}, and the money is back in your balance. Read the reason before you ask again.`,
        cta: "Open payouts",
      },
    },
    quoted: (name) => `“${name}”`,
    noName: "A merchant",
    noAmount: "your withdrawal",
    reason: "Reason",
    switchOff: "You can turn these emails off in",
    settings: "Settings",
    close: {
      subject: "Your code to close your Tallaby Partners account",
      lead: "You asked to close your Tallaby Partners account. Type this code on the Settings page to confirm.",
      valid: (minutes) => `The code works for ${minutes} minutes.`,
      notYou: "Didn't ask for this? Ignore this email and nothing changes. Never share this code with anyone.",
    },
  },
};

const REFUSALS: readonly PartnerEmailKind[] = ["identity_rejected", "payout_rejected"];

const NAME_MAX = 60;
/** A link, an email or a phone number: mail apps make them tappable, and a merchant chooses their own name. */
const CONTACT = /@|:\/\/|www\.|[\p{L}\p{N}]\.\p{L}{2,}|\p{Nd}(?:[\s().+-]*\p{Nd}){6,}/iu;

/** The store's name as plain text; null when there is none to show. */
function safeName(name: string | null): string | null {
  // Invisible characters could hide a link from the check. U+200C stays: Persian words use it.
  const text = (name ?? "").replace(/(?!\u200C)\p{Cf}/gu, "").replace(/\s+/g, " ").trim();
  if (!text || CONTACT.test(text)) return null;
  const letters = [...text];
  return letters.length > NAME_MAX ? `${letters.slice(0, NAME_MAX - 1).join("")}…` : text;
}

export function partnerEmailSubject(kind: PartnerEmailKind, locale: EmailLocale = "ar"): string {
  return kind === "close_code" ? copy[locale].close.subject : copy[locale].notices[kind].subject;
}

export type PartnerEmailProps = { locale?: EmailLocale } & (
  | {
      kind: PartnerNoticeKind;
      merchantName: string | null;
      /** EGP, as the database writes it: "700.00". */
      amount: string | null;
      /** The admin's reason, shown as written, for a refusal. */
      reason: string | null;
      url: string;
      settingsUrl: string;
    }
  | {
      kind: "close_code";
      /** Six digits. */
      code: string;
      minutes: number;
    }
);

export function PartnerEmail(props: PartnerEmailProps) {
  const locale = props.locale ?? "ar";
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  const subject = partnerEmailSubject(props.kind, locale);
  const refused = REFUSALS.includes(props.kind);
  const pill = (
    <Pill f={f} tone={refused || props.kind === "close_code" ? "warning" : "success"}>
      {t.pill}
    </Pill>
  );

  // `customer`: a partner may have no store, so not "for sellers" and its community.
  if (props.kind === "close_code") {
    return (
      <EmailShell f={f} audience="customer" title={subject} preview={t.close.lead} footer={<SellerHelpLine f={f} />}>
        <Block f={f} padding="36px 32px 32px" last>
          {pill}
          <H1 f={f} flush>
            {subject}
          </H1>
          <Lead f={f}>{t.close.lead}</Lead>
          <CodeBox f={f}>{props.code}</CodeBox>
          <Text f={f} pad={16} muted>
            {t.close.valid(props.minutes)}
          </Text>
          <Text f={f} pad={8} muted>
            {t.close.notYou}
          </Text>
        </Block>
      </EmailShell>
    );
  }

  const notice = t.notices[props.kind];
  const name = safeName(props.merchantName);
  const lead = notice.lead({
    merchant: name ? t.quoted(name) : t.noName,
    amount: props.amount ? formatInsightsMoney(Math.round(Number(props.amount) * 100), "EGP", locale) : t.noAmount,
  });
  const footer = (
    <>
      <SellerHelpLine f={f} />
      <FooterLines
        f={f}
        lead={
          <>
            {t.switchOff} <FooterLink href={props.settingsUrl}>{t.settings}</FooterLink>.
          </>
        }
      />
    </>
  );
  return (
    <EmailShell f={f} audience="customer" title={subject} preview={lead} footer={footer}>
      <Block f={f} padding="36px 32px 32px" last>
        {pill}
        <H1 f={f} flush>
          {subject}
        </H1>
        <Lead f={f}>{lead}</Lead>
        {refused && props.reason ? (
          <Callout f={f}>
            <Strong>{t.reason}</Strong>
            <div dir="auto" style={{ whiteSpace: "pre-line" }}>
              {props.reason}
            </div>
          </Callout>
        ) : null}
        <Cta f={f} href={props.url} label={notice.cta} />
      </Block>
    </EmailShell>
  );
}
