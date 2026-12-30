import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, CodeBox, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine, Text } from "./kit/components.js";

/*
 * Tallaby Careers, careers.tallaby.com (ROADMAP.md F-203): "we received your
 * application", and the code that opens the applicant's own page. The address was
 * typed by whoever applied, so no email repeats a name or an answer from the form:
 * nobody can use this to send their own words to someone else.
 */

export type CareersEmailKind = "application_received" | "sign_in_code";

const copy: Record<
  EmailLocale,
  {
    pill: string;
    received: { subject: (job: string) => string; heading: string; lead: (job: string) => string; next: string; cta: string; notYou: string };
    code: { subject: string; heading: string; lead: string; valid: (minutes: number) => string; notYou: string };
  }
> = {
  ar: {
    pill: "وظائف طلبي",
    received: {
      subject: (job) => `وصلنا طلبك لوظيفة ${job}`,
      heading: "وصلنا طلبك",
      lead: (job) => `شكرًا لتقديمك على وظيفة ${job} في طلبي. سيقرأ فريقنا طلبك، ونتواصل معك إذا كانت هناك خطوة تالية.`,
      next: "يمكنك في أي وقت أن ترى ما أرسلته، أو أن تسحب طلبك.",
      cta: "عرض طلبي",
      notYou: "لم تقدّم على هذه الوظيفة؟ كتب شخص آخر بريدك بالخطأ. افتح الرابط لترى الطلب وتحذفه.",
    },
    code: {
      subject: "رمز الدخول إلى طلباتك",
      heading: "رمز الدخول",
      lead: "اكتب هذا الرمز في careers.tallaby.com لترى طلبات التوظيف التي أرسلتها.",
      valid: (minutes) => `الرمز صالح لمدة ${minutes} دقيقة.`,
      notYou: "لم تطلب هذا الرمز؟ تجاهل هذه الرسالة. ولا تعطِ الرمز لأي شخص.",
    },
  },
  en: {
    pill: "Tallaby Careers",
    received: {
      subject: (job) => `We got your application for ${job}`,
      heading: "We got your application",
      lead: (job) => `Thank you for applying for ${job} at Tallaby. Our team will read your application, and we'll contact you if there is a next step.`,
      next: "You can see what you sent, or withdraw it, at any time.",
      cta: "See my application",
      notYou: "Didn't apply for this job? Someone typed your email by mistake. Open the link to see the application and delete it.",
    },
    code: {
      subject: "Your code to see your applications",
      heading: "Your sign-in code",
      lead: "Type this code on careers.tallaby.com to see the job applications you sent.",
      valid: (minutes) => `The code works for ${minutes} minutes.`,
      notYou: "Didn't ask for this? Ignore this email. Never share this code with anyone.",
    },
  },
};

export type CareersEmailProps = { locale?: EmailLocale } & ({ kind: "application_received"; job: string; url: string } | { kind: "sign_in_code"; code: string; minutes: number });

export function careersEmailSubject(props: { kind: "application_received"; job: string } | { kind: "sign_in_code" }, locale: EmailLocale = "ar"): string {
  return props.kind === "sign_in_code" ? copy[locale].code.subject : copy[locale].received.subject(props.job);
}

export function CareersEmail(props: CareersEmailProps) {
  const locale = props.locale ?? "ar";
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  const isCode = props.kind === "sign_in_code";
  const words = isCode ? t.code : t.received;
  const lead = props.kind === "sign_in_code" ? t.code.lead : t.received.lead(props.job);
  return (
    <EmailShell f={f} audience="customer" title={careersEmailSubject(props, locale)} preview={lead} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone={isCode ? "warning" : "success"}>
          {t.pill}
        </Pill>
        <H1 f={f} flush>
          {words.heading}
        </H1>
        <Lead f={f}>{lead}</Lead>
        {props.kind === "sign_in_code" ? (
          <CodeBox f={f}>{props.code}</CodeBox>
        ) : (
          <>
            <Text f={f} pad={8}>
              {t.received.next}
            </Text>
            <Cta f={f} href={props.url} label={t.received.cta} />
          </>
        )}
        {props.kind === "sign_in_code" ? (
          <Text f={f} pad={16} muted>
            {t.code.valid(props.minutes)}
          </Text>
        ) : null}
        <Text f={f} pad={8} muted>
          {words.notYou}
        </Text>
      </Block>
    </EmailShell>
  );
}
