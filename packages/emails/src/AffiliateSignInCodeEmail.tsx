import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, CodeBox, emailFrame, EmailShell, H1, Lead, SellerHelpLine, Text } from "./kit/components.js";

/* The 6-digit code that signs an affiliate in to affiliate.tallaby.com (F-199). One email per code. */

const copy: Record<EmailLocale, { subject: string; heading: string; lead: string; valid: (minutes: number) => string; notYou: string }> = {
  ar: {
    subject: "رمز الدخول إلى صفحة أرباحك",
    heading: "رمز الدخول",
    lead: "اكتب هذا الرمز في affiliate.tallaby.com لترى زياراتك وطلباتك وأرباحك.",
    valid: (minutes) => `الرمز صالح لمدة ${minutes} دقائق.`,
    notYou: "لم تطلب هذا الرمز؟ تجاهل هذه الرسالة. ولا تعطِ الرمز لأي شخص.",
  },
  en: {
    subject: "Your code to see your earnings",
    heading: "Your sign-in code",
    lead: "Type this code on affiliate.tallaby.com to see your visits, orders and earnings.",
    valid: (minutes) => `The code works for ${minutes} minutes.`,
    notYou: "Didn't ask for this? Ignore this email. Never share this code with anyone.",
  },
};

export interface AffiliateSignInCodeEmailProps {
  locale?: EmailLocale;
  /** Six digits. */
  code: string;
  minutes: number;
}

export function affiliateSignInCodeSubject(locale: EmailLocale = "ar") {
  return copy[locale].subject;
}

export function AffiliateSignInCodeEmail({ locale = "ar", code, minutes }: AffiliateSignInCodeEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  return (
    <EmailShell f={f} audience="seller" title={t.subject} preview={t.lead} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <H1 f={f} flush>
          {t.heading}
        </H1>
        <Lead f={f}>{t.lead}</Lead>
        <CodeBox f={f}>{code}</CodeBox>
        <Text f={f} pad={16} muted>
          {t.valid(minutes)}
        </Text>
        <Text f={f} pad={8} muted>
          {t.notYou}
        </Text>
      </Block>
    </EmailShell>
  );
}
