import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Cta, emailFrame, EmailShell, H1, Lead, Pill, SellerHelpLine } from "./kit/components.js";

/* To the owner of an outside website with Tallaby Chat (ROADMAP.md F-206f): the plan ends soon, the chat stopped, or its data is deleted soon. */

export type ChatAccountEmailKind = "plan_ends" | "stopped" | "data_deleted";

const copy: Record<EmailLocale, { pill: string; cta: string; text: (kind: ChatAccountEmailKind, trial: boolean, day: string) => { title: string; lead: string } }> = {
  ar: {
    pill: "طلبي شات",
    cta: "اختر خطتك",
    text: (kind, trial, day) =>
      ({
        plan_ends: { title: "خطتك تنتهي قريبًا", lead: `آخر يوم في خطتك هو ${day}. جدّدها الآن ليستمر المساعد في الرد على عملائك. الأيام المتبقية لا تضيع.` },
        stopped: { title: "توقف المساعد على موقعك", lead: trial ? "انتهت التجربة المجانية، ولم يعد المساعد يرد على عملائك. اختر خطة ليعود فورًا بكل معلوماته." : "انتهت خطتك، ولم يعد المساعد يرد على عملائك. جدّدها ليعود فورًا بكل معلوماته." },
        data_deleted: { title: "سنحذف بيانات المساعد قريبًا", lead: `سنحذف المحادثات والإجابات والمستندات يوم ${day}، ولا يمكن استعادتها. اختر خطة قبل هذا اليوم لتحتفظ بها.` },
      })[kind],
  },
  en: {
    pill: "Tallaby Chat",
    cta: "Choose your plan",
    text: (kind, trial, day) =>
      ({
        plan_ends: { title: "Your plan ends soon", lead: `The last day of your plan is ${day}. Renew now so the assistant keeps answering your customers. You keep the days you have left.` },
        stopped: { title: "The assistant on your website stopped", lead: trial ? "Your free trial is over, so the assistant no longer answers your customers. Choose a plan to bring it back at once, with everything it knows." : "Your plan is over, so the assistant no longer answers your customers. Renew it to bring the assistant back at once, with everything it knows." },
        data_deleted: { title: "We'll delete the assistant's data soon", lead: `We'll delete its chats, answers and documents on ${day}, and they can't be brought back. Choose a plan before then to keep them.` },
      })[kind],
  },
};

export type ChatAccountEmailProps = { locale?: EmailLocale; kind: ChatAccountEmailKind; /** The trial ended, not a plan. */ trial: boolean; /** Already written out. */ day: string; url: string };

export const chatAccountSubject = ({ locale = "ar", kind, trial, day }: Omit<ChatAccountEmailProps, "url">): string => copy[locale].text(kind, trial, day).title;

export function ChatAccountEmail({ locale = "ar", kind, trial, day, url }: ChatAccountEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  const { title, lead } = t.text(kind, trial, day);
  return (
    <EmailShell f={f} audience="customer" title={title} preview={lead} footer={<SellerHelpLine f={f} />}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="success">
          {t.pill}
        </Pill>
        <H1 f={f} flush>
          {title}
        </H1>
        <Lead f={f}>{lead}</Lead>
        <Cta f={f} href={url} label={t.cta} />
      </Block>
    </EmailShell>
  );
}
