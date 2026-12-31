import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Text } from "./kit/components.js";

/*
 * Invites one of Tallaby's own sales employees to partners.tallaby.com (ROADMAP.md
 * F-202d). `url` holds a one-time token, so this email is the only place it is
 * ever written. No name in it: an admin typed it, and the reader knows theirs.
 */

type Copy = { pill: string; subject: string; newLead: string; newCta: string; newNote: string; knownLead: string; knownCta: string; knownNote: string; knownLimit: string; notYou: string };

const copy: Record<EmailLocale, Copy> = {
  ar: {
    pill: "فريق مبيعات طلبي",
    subject: "دعوتك إلى فريق مبيعات طلبي",
    newLead: "أضفناك إلى فريق مبيعات طلبي. اختر كلمة المرور لتفتح صفحتك.",
    newCta: "اختر كلمة المرور",
    newNote: "هذا الرابط لك وحدك، ويعمل مرة واحدة ولمدة محدودة. إذا انتهت صلاحيته، فاطلب منا دعوة جديدة.",
    knownLead: "أضفناك إلى فريق مبيعات طلبي. لديك حساب على طلبي بهذا البريد الإلكتروني، فسجّل الدخول به من الزر التالي لتفتح صفحتك.",
    knownCta: "تسجيل الدخول",
    knownNote: "لا تعرف كلمة المرور؟ اضغط «نسيت كلمة المرور؟» في صفحة تسجيل الدخول، واختر كلمة جديدة. ثم افتح هذه الرسالة مرة أخرى واضغط الزر نفسه.",
    knownLimit: "هذا الرابط لك وحدك، ويعمل مرة واحدة خلال 14 يومًا. إذا انتهت صلاحيته، فاطلب منا دعوة جديدة.",
    notYou: "لم تكن تنتظر هذه الدعوة؟ تجاهل هذه الرسالة.",
  },
  en: {
    pill: "Tallaby sales team",
    subject: "Your invitation to the Tallaby sales team",
    newLead: "We added you to the Tallaby sales team. Choose your password to open your page.",
    newCta: "Choose your password",
    newNote: "This link is only for you. It works once, for a limited time. If it expires, ask us for a new one.",
    knownLead: "We added you to the Tallaby sales team. You already have a Tallaby account with this email, so sign in with it from the button below to open your page.",
    knownCta: "Sign in",
    knownNote: "Don't know your password? Press “Forgot your password?” on the sign-in page and choose a new one. Then open this email again and press the same button.",
    knownLimit: "This link is only for you. It works once, within 14 days. If it expires, ask us for a new one.",
    notYou: "Weren't expecting this? Ignore this email.",
  },
};

export const salesInvitationSubject = (locale: EmailLocale = "ar"): string => copy[locale].subject;

export type SalesInvitationEmailProps = {
  locale?: EmailLocale;
  /** Their email already has an account: `url` asks them to sign in, and doesn't set a password. */
  hasLogin: boolean;
  url: string;
};

export function SalesInvitationEmail({ locale = "ar", hasLogin, url }: SalesInvitationEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  const lead = hasLogin ? t.knownLead : t.newLead;
  return (
    <EmailShell f={f} audience="customer" title={t.subject} preview={lead} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="success">
          {t.pill}
        </Pill>
        <H1 f={f} flush>
          {t.subject}
        </H1>
        <Lead f={f}>{lead}</Lead>
        <Cta f={f} href={url} label={hasLogin ? t.knownCta : t.newCta} />
        {hasLogin && (
          <Text f={f} pad={16}>
            {t.knownNote}
          </Text>
        )}
        <Text f={f} pad={hasLogin ? 8 : 16} muted>
          {hasLogin ? t.knownLimit : t.newNote}
        </Text>
        <Text f={f} pad={8} muted>
          {t.notYou}
        </Text>
      </Block>
    </EmailShell>
  );
}
