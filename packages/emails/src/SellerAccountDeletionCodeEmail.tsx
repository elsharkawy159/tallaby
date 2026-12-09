import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, CodeBox, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Text } from "./kit/components.js";

/*
 * The 6-digit code a seller types in Settings › Delete account to confirm it
 * (Google Play's in-app account deletion). One email per code; the code comes
 * from the dashboard and is valid for `minutes` minutes.
 */

const copy: Record<EmailLocale, { subject: string; pill: string; heading: string; lead: string; valid: (minutes: number) => string; notYou: string }> = {
  ar: {
    subject: "رمز حذف حسابك في طلبي",
    pill: "حذف الحساب",
    heading: "رمز حذف حسابك",
    lead: "طلبت حذف حسابك في طلبي. اكتب هذا الرمز في صفحة حذف الحساب لتأكيد الطلب.",
    valid: (minutes) => `الرمز صالح لمدة ${minutes} دقائق.`,
    notYou: "لم تطلب حذف حسابك؟ تجاهل هذه الرسالة، ولن يتغير شيء. ولا تعطِ هذا الرمز لأي شخص.",
  },
  en: {
    subject: "Your Tallaby account deletion code",
    pill: "Delete account",
    heading: "Your code to delete your account",
    lead: "You asked to delete your Tallaby account. Type this code on the Delete account page to confirm.",
    valid: (minutes) => `The code works for ${minutes} minutes.`,
    notYou: "Didn't ask for this? Ignore this email and nothing changes. Never share this code with anyone.",
  },
};

export interface SellerAccountDeletionCodeEmailProps {
  locale?: EmailLocale;
  /** Six digits. */
  code: string;
  minutes: number;
}

export function sellerAccountDeletionCodeSubject(locale: EmailLocale = "ar") {
  return copy[locale].subject;
}

export function SellerAccountDeletionCodeEmail({ locale = "ar", code, minutes }: SellerAccountDeletionCodeEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  return (
    <EmailShell f={f} audience="seller" title={t.subject} preview={t.lead} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="warning">
          {t.pill}
        </Pill>
        <H1 f={f}>{t.heading}</H1>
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
