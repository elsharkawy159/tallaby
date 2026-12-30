import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { EMAIL_SOCIAL_LINKS } from "./theme/tokens.js";
import { Block, Callout, CodeBox, Cta, emailFrame, EmailShell, H1, InlineLink, Lead, MetaGrid, Pill, SellerHelpLine, Text } from "./kit/components.js";

/*
 * Tallaby Careers, careers.tallaby.com (ROADMAP.md F-203): "we received your
 * application", and the code that opens the applicant's own page. The address was
 * typed by whoever applied, so no email repeats a name or an answer from the form:
 * nobody can use this to send their own words to someone else. An interview's
 * place and instructions are the hiring team's words, shown as plain text. So is
 * a message someone of the team wrote (0246).
 */

export type CareersInterviewEmailKind = "interview_scheduled" | "interview_changed" | "interview_cancelled" | "interview_reminder" | "interview_change_asked";
export type CareersEmailKind = "message" | "application_received" | "sign_in_code" | CareersInterviewEmailKind;

/** One about an interview: to the applicant, or to someone of the hiring team. */
type InterviewWords = { subject: (job: string) => string; heading: string; lead: (job: string) => string; next?: string };
type InterviewCopy = Record<Exclude<CareersInterviewEmailKind, "interview_change_asked">, InterviewWords>;

const interviews: Record<
  EmailLocale,
  { applicant: InterviewCopy; team: InterviewCopy & { interview_change_asked: InterviewWords }; day: string; time: string; long: string; clock: (time: string, city: string) => string; minutes: (count: number) => string; mode: Record<InterviewMode, string>; place: { online: string; in_person: string; phone: string }; notes: string; cta: { applicant: string; team: string } }
> = {
  ar: {
    applicant: {
      interview_scheduled: { subject: (job) => `موعد مقابلتك لوظيفة ${job}`, heading: "حددنا موعد مقابلتك", lead: (job) => `نود أن نقابلك بخصوص وظيفة ${job} في طلبي.`, next: "أكد حضورك أو اطلب موعدًا آخر من صفحة طلبك. وتجد مع الرسالة ملفًا يضيف الموعد إلى تقويمك." },
      interview_changed: { subject: (job) => `تغيّرت تفاصيل مقابلتك لوظيفة ${job}`, heading: "تغيّرت تفاصيل مقابلتك", lead: (job) => `هذه التفاصيل الجديدة لمقابلة وظيفة ${job}.`, next: "إذا تغيّر الموعد، فأكد حضورك من جديد من صفحة طلبك." },
      interview_cancelled: { subject: (job) => `أُلغيت مقابلتك لوظيفة ${job}`, heading: "أُلغيت المقابلة", lead: (job) => `لن تُعقد مقابلة وظيفة ${job} في هذا الموعد.` },
      interview_reminder: { subject: (job) => `تذكير بمقابلتك لوظيفة ${job}`, heading: "مقابلتك اقتربت", lead: (job) => `نذكّرك بموعد مقابلة وظيفة ${job}.` },
    },
    team: {
      interview_scheduled: { subject: (job) => `لديك مقابلة لوظيفة ${job}`, heading: "لديك مقابلة جديدة", lead: (job) => `ستقابل متقدمًا لوظيفة ${job}.`, next: "اقرأ الطلب قبل المقابلة. وتجد مع الرسالة ملفًا يضيف الموعد إلى تقويمك." },
      interview_changed: { subject: (job) => `تغيّرت مقابلة وظيفة ${job}`, heading: "تغيّرت تفاصيل المقابلة", lead: (job) => `هذه التفاصيل الجديدة لمقابلة وظيفة ${job}.` },
      interview_cancelled: { subject: (job) => `أُلغيت مقابلة وظيفة ${job}`, heading: "أُلغيت المقابلة", lead: (job) => `لا تنتظر مقابلة وظيفة ${job} في هذا الموعد.` },
      interview_reminder: { subject: (job) => `تذكير بمقابلة وظيفة ${job}`, heading: "لديك مقابلة قريبًا", lead: (job) => `نذكّرك بموعد مقابلة وظيفة ${job}.` },
      interview_change_asked: { subject: (job) => `طلب موعد آخر لمقابلة وظيفة ${job}`, heading: "المتقدم يطلب موعدًا آخر", lead: (job) => `الموعد الحالي لمقابلة وظيفة ${job} لا يناسبه.`, next: "افتح الطلب لتقرأ ما كتبه وتغيّر الموعد. الموعد الحالي باقٍ حتى تغيّره." },
    },
    day: "اليوم", time: "الوقت", long: "المدة",
    clock: (time, city) => `${time} بتوقيت ${city}`,
    minutes: (count) => `${count} دقيقة`,
    mode: { online: "مكالمة فيديو", in_person: "مقابلة في المكان", phone: "مكالمة هاتفية" },
    place: { online: "رابط المكالمة:", in_person: "العنوان:", phone: "تفاصيل المكالمة:" },
    notes: "ملاحظات:",
    cta: { applicant: "عرض طلبي", team: "فتح الطلب" },
  },
  en: {
    applicant: {
      interview_scheduled: { subject: (job) => `Your interview for ${job}`, heading: "Your interview is set", lead: (job) => `We'd like to meet you about the ${job} job at Tallaby.`, next: "Confirm, or ask for another time, on your application's page. The attached file adds it to your calendar." },
      interview_changed: { subject: (job) => `Your interview for ${job} has changed`, heading: "Your interview has changed", lead: (job) => `These are the new details of your interview for ${job}.`, next: "If the time changed, please confirm again on your application's page." },
      interview_cancelled: { subject: (job) => `Your interview for ${job} is cancelled`, heading: "The interview is cancelled", lead: (job) => `The interview for ${job} won't take place at this time.` },
      interview_reminder: { subject: (job) => `Reminder: your interview for ${job}`, heading: "Your interview is coming up", lead: (job) => `A reminder of your interview for ${job}.` },
    },
    team: {
      interview_scheduled: { subject: (job) => `You have an interview for ${job}`, heading: "You have a new interview", lead: (job) => `You will meet an applicant for ${job}.`, next: "Read the application before you meet. The attached file adds it to your calendar." },
      interview_changed: { subject: (job) => `The interview for ${job} has changed`, heading: "The interview has changed", lead: (job) => `These are the new details of the interview for ${job}.` },
      interview_cancelled: { subject: (job) => `The interview for ${job} is cancelled`, heading: "The interview is cancelled", lead: (job) => `Don't expect the interview for ${job} at this time.` },
      interview_reminder: { subject: (job) => `Reminder: interview for ${job}`, heading: "You have an interview soon", lead: (job) => `A reminder of the interview for ${job}.` },
      interview_change_asked: { subject: (job) => `Another time asked for: interview for ${job}`, heading: "The applicant asks for another time", lead: (job) => `The current time of the interview for ${job} doesn't suit them.`, next: "Open the application to read what they wrote and change the time. The current time stays until you change it." },
    },
    day: "Day", time: "Time", long: "Length",
    clock: (time, city) => `${time}, ${city} time`,
    minutes: (count) => `${count} minutes`,
    mode: { online: "Video call", in_person: "In person", phone: "Phone call" },
    place: { online: "Link to the call:", in_person: "Address:", phone: "About the call:" },
    notes: "Notes:",
    cta: { applicant: "See my application", team: "Open the application" },
  },
};
type InterviewMode = "online" | "in_person" | "phone";

const copy: Record<
  EmailLocale,
  {
    pill: string;
    /** A plain letter: no heading, no button. */
    received: { subject: (job: string) => string; greeting: string; lead: (job: string) => string; next: string; see: string; cta: string; follow: [before: string, link: string, after: string]; regards: string; team: string; notYou: string };
    code: { subject: string; heading: string; lead: string; valid: (minutes: number) => string; notYou: string };
  }
> = {
  ar: {
    pill: "وظائف طلبي",
    received: {
      subject: (job) => `وصلنا طلبك لوظيفة ${job}`,
      greeting: "تحية طيبة،",
      lead: (job) => `نشكرك على التقديم لوظيفة ${job} في طلبي. وصلنا طلبك، وسيراجعه فريق التوظيف قريبًا.`,
      next: "إذا كان طلبك مناسبًا للوظيفة، فسنتواصل معك لنخبرك بالخطوة التالية.",
      see: "يمكنك في أي وقت أن ترى طلبك أو تسحبه من هنا:",
      cta: "عرض طلبي",
      follow: ["تابعنا على ", "LinkedIn", " لتعرف الفرص القادمة."],
      regards: "مع خالص التحية،",
      team: "فريق التوظيف في طلبي",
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
      subject: (job) => `We received your application for ${job}`,
      greeting: "Dear applicant,",
      lead: (job) => `Thank you for applying for the ${job} position at Tallaby. We have received your application, and our hiring team will review it soon.`,
      next: "If your application is a good match for the position, we will contact you about the next step.",
      see: "You can see or withdraw your application at any time here:",
      cta: "See my application",
      follow: ["Follow us on ", "LinkedIn", " for future opportunities."],
      regards: "Kind regards,",
      team: "The Tallaby hiring team",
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

type InterviewSubject = { kind: CareersInterviewEmailKind; job: string; toTeam: boolean };
type InterviewEmailProps = InterviewSubject & { url: string; day: string; time: string; city: string; minutes: number; mode: InterviewMode; place: string; instructions: string };
type MessageEmailProps = { kind: "message"; subject: string; body: string; url: string };
export type CareersEmailProps = { locale?: EmailLocale } & ({ kind: "application_received"; job: string; url: string } | { kind: "sign_in_code"; code: string; minutes: number } | MessageEmailProps | InterviewEmailProps);

/** Only the team is told that someone asks for another time. */
const interviewWords = ({ kind, toTeam }: InterviewSubject, locale: EmailLocale) => (kind === "interview_change_asked" || toTeam ? interviews[locale].team[kind] : interviews[locale].applicant[kind]);

export function careersEmailSubject(props: { kind: "application_received"; job: string } | { kind: "sign_in_code" } | { kind: "message"; subject: string } | InterviewSubject, locale: EmailLocale = "ar"): string {
  if (props.kind === "message") return props.subject;
  if (props.kind === "sign_in_code") return copy[locale].code.subject;
  return props.kind === "application_received" ? copy[locale].received.subject(props.job) : interviewWords(props, locale).subject(props.job);
}

function InterviewEmail({ locale, ...props }: InterviewEmailProps & { locale: EmailLocale }) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = interviews[locale];
  const words = interviewWords(props, locale);
  const off = props.kind === "interview_cancelled";
  const link = props.mode === "online" && /^https?:\/\//i.test(props.place);
  return (
    <EmailShell f={f} audience="customer" title={words.subject(props.job)} preview={`${props.day} · ${t.clock(props.time, props.city)}`} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone={off ? "danger" : props.kind === "interview_scheduled" ? "success" : "warning"}>
          {copy[locale].pill}
        </Pill>
        <H1 f={f} flush>
          {words.heading}
        </H1>
        <Lead f={f}>{words.lead(props.job)}</Lead>
        <MetaGrid
          f={f}
          marginTop={20}
          items={[
            { label: t.day, value: props.day },
            { label: t.time, value: t.clock(props.time, props.city) },
            ...(off ? [] : [{ label: t.long, value: `${t.minutes(props.minutes)}${locale === "ar" ? "،" : ","} ${t.mode[props.mode]}` }]),
          ]}
        />
        {!off && props.place ? (
          <Text f={f} pad={16}>
            {t.place[props.mode]} {link ? <InlineLink f={f} href={props.place}>{props.place}</InlineLink> : props.place}
          </Text>
        ) : null}
        {!off && props.instructions ? (
          <Callout f={f}>
            {t.notes}
            {props.instructions.split("\n").map((line, index) => (
              <div key={index}>{line}</div>
            ))}
          </Callout>
        ) : null}
        {words.next ? (
          <Text f={f} pad={16}>
            {words.next}
          </Text>
        ) : null}
        <Cta f={f} href={props.url} label={props.toTeam ? t.cta.team : t.cta.applicant} />
      </Block>
    </EmailShell>
  );
}

/** Plain text with its web links made links. A full stop after one isn't part of it. */
const withLinks = (f: ReturnType<typeof emailFrame>, line: string) =>
  line.split(/(https?:\/\/[^\s<>"]*[^\s<>".,;:!?)،؛؟])/i).map((part, index) =>
    index % 2 ? (
      <InlineLink key={index} f={f} href={part}>
        {part}
      </InlineLink>
    ) : (
      part
    ),
  );

function MessageEmail({ locale, subject, body, url }: MessageEmailProps & { locale: EmailLocale }) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  return (
    <EmailShell f={f} audience="customer" title={subject} preview={body.slice(0, 120)} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="success">
          {copy[locale].pill}
        </Pill>
        {body.split(/\n{2,}/).map((paragraph, index) => (
          <Text key={index} f={f} pad={16}>
            {paragraph.split("\n").map((line, at) => (
              <span key={at}>
                {at > 0 && <br />}
                {withLinks(f, line)}
              </span>
            ))}
          </Text>
        ))}
        <Cta f={f} href={url} label={copy[locale].received.cta} />
      </Block>
    </EmailShell>
  );
}

const LINKEDIN = EMAIL_SOCIAL_LINKS.find(({ id }) => id === "linkedin")!.href;

/** A letter, only text: the applicant knows we have it and that people will read it. */
function ReceivedEmail({ locale, job, url }: { locale: EmailLocale; job: string; url: string }) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale].received;
  return (
    <EmailShell f={f} audience="customer" title={t.subject(job)} preview={t.lead(job)} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Text f={f}>{t.greeting}</Text>
        <Text f={f} pad={16}>
          {t.lead(job)}
        </Text>
        <Text f={f} pad={16}>
          {t.next}
        </Text>
        <Text f={f} pad={16}>
          {t.see}{" "}
          <InlineLink f={f} href={url}>
            {t.cta}
          </InlineLink>
        </Text>
        <Text f={f} pad={16}>
          {t.follow[0]}
          <InlineLink f={f} href={LINKEDIN}>
            {t.follow[1]}
          </InlineLink>
          {t.follow[2]}
        </Text>
        <Text f={f} pad={16}>
          {t.regards}
          <br />
          {t.team}
        </Text>
        <Text f={f} pad={24} muted>
          {t.notYou}
        </Text>
      </Block>
    </EmailShell>
  );
}

export function CareersEmail(props: CareersEmailProps) {
  const locale = props.locale ?? "ar";
  if (props.kind === "message") return <MessageEmail {...props} locale={locale} />;
  if (props.kind === "application_received") return <ReceivedEmail {...props} locale={locale} />;
  if (props.kind !== "sign_in_code") return <InterviewEmail {...props} locale={locale} />;
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  return (
    <EmailShell f={f} audience="customer" title={careersEmailSubject(props, locale)} preview={t.code.lead} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="warning">
          {t.pill}
        </Pill>
        <H1 f={f} flush>
          {t.code.heading}
        </H1>
        <Lead f={f}>{t.code.lead}</Lead>
        <CodeBox f={f}>{props.code}</CodeBox>
        <Text f={f} pad={16} muted>
          {t.code.valid(props.minutes)}
        </Text>
        <Text f={f} pad={8} muted>
          {t.code.notYou}
        </Text>
      </Block>
    </EmailShell>
  );
}
