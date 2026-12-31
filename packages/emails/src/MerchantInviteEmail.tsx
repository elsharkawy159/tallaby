import type { EmailLocale } from "./i18n/index.js";
import { PLATFORM_BRAND } from "./kit/brand.js";
import { Block, Cta, emailFrame, EmailShell, FooterLines, FooterLink, H1, Lead, Pill, SellerHelpLine, Text } from "./kit/components.js";
import { inviterName, shownName } from "@workspace/plain-text";

/*
 * Invites a merchant to open a store, from a partner or from one of our own sales
 * employees, and a partner's one reminder (ROADMAP.md F-202d). `url` and `stopUrl` hold
 * tokens, so this email is the only place they are ever written. People typed both names:
 * they are plain text, and one with a link in it isn't shown. A partner doesn't work here,
 * so only an employee is "from Tallaby"; the backend sends no name for one that says otherwise.
 */

type From = "partner" | "employee";
type Copy = {
  pill: string;
  title: string;
  hello: (merchant: string | null) => string;
  /** When the name can't be shown. */
  noName: Record<From, string>;
  sender: Record<From, (name: string) => string>;
  subject: (sender: string) => string;
  lead: (sender: string) => string;
  reminderSubject: (sender: string) => string;
  reminderLead: (sender: string) => string;
  what: string;
  cta: string;
  until: (date: string) => string;
  onlyReminder: string;
  why: Record<From, string>;
  stop: string;
};

const copy: Record<EmailLocale, Copy> = {
  ar: {
    pill: "دعوة إلى طلبي",
    title: "أنشئ متجرك الإلكتروني على طلبي",
    hello: (merchant) => (merchant ? `مرحبًا ${merchant}،` : "مرحبًا،"),
    noName: { partner: "أحد شركاء طلبي", employee: "طلبي" },
    sender: { partner: (name) => `${name}، من شركاء طلبي`, employee: (name) => `${name} من طلبي` },
    subject: (sender) => `دعوة من ${sender}، لإنشاء متجرك`,
    lead: (sender) => `هذه دعوة من ${sender}، لتنشئ متجرك الإلكتروني.`,
    reminderSubject: (sender) => `تذكير: دعوة من ${sender}، لإنشاء متجرك`,
    reminderLead: (sender) => `نذكّرك بدعوة من ${sender}، لتنشئ متجرك الإلكتروني.`,
    what: "على طلبي تنشئ متجرك، وتضيف منتجاتك، وتستقبل الطلبات.",
    cta: "أنشئ متجرك",
    until: (date) => `يعمل هذا الرابط حتى ${date}.`,
    onlyReminder: "لن نرسل تذكيرًا آخر بهذه الدعوة.",
    why: { partner: "وصلتك هذه الرسالة لأن أحد شركاء طلبي أدخل بريدك الإلكتروني لدعوتك.", employee: "وصلتك هذه الرسالة لأن موظفًا في طلبي أدخل بريدك الإلكتروني لدعوتك." },
    stop: "لا أريد رسائل أخرى",
  },
  en: {
    pill: "Invitation to Tallaby",
    title: "Create your online store on Tallaby",
    hello: (merchant) => (merchant ? `Hello ${merchant},` : "Hello,"),
    noName: { partner: "a Tallaby partner", employee: "Tallaby" },
    sender: { partner: (name) => `${name}, a Tallaby partner,`, employee: (name) => `${name} from Tallaby` },
    subject: (sender) => `${sender} invites you to create a store`,
    lead: (sender) => `${sender} invites you to create your online store.`,
    reminderSubject: (sender) => `Reminder: ${sender} invited you to create a store`,
    reminderLead: (sender) => `A reminder: ${sender} invited you to create your online store.`,
    what: "On Tallaby you create your store, add your products and take orders.",
    cta: "Create your store",
    until: (date) => `This link works until ${date}.`,
    onlyReminder: "We won't send another reminder of this invitation.",
    why: { partner: "You got this email because a Tallaby partner entered your address to invite you.", employee: "You got this email because a Tallaby employee entered your address to invite you." },
    stop: "Don't email me again",
  },
};

export type MerchantInviteEmailProps = {
  locale?: EmailLocale;
  from: From;
  senderName: string;
  merchantName: string | null;
  /** The last day the link works, written out. */
  until: string;
  url: string;
  stopUrl: string;
  /** Partners only. */
  reminder: boolean;
};

/** `first`: the line starts with it. */
function senderText(t: Copy, from: From, senderName: string, first: boolean): string {
  const name = inviterName(from, senderName);
  if (name) return t.sender[from](name);
  const text = t.noName[from];
  return first ? text.charAt(0).toUpperCase() + text.slice(1) : text;
}

export function merchantInviteSubject({ locale = "ar", from, senderName, reminder }: Pick<MerchantInviteEmailProps, "locale" | "from" | "senderName" | "reminder">): string {
  const t = copy[locale];
  return (reminder ? t.reminderSubject : t.subject)(senderText(t, from, senderName, !reminder));
}

export function MerchantInviteEmail({ locale = "ar", from, senderName, merchantName, until, url, stopUrl, reminder }: MerchantInviteEmailProps) {
  const f = emailFrame(PLATFORM_BRAND, locale);
  const t = copy[locale];
  const lead = (reminder ? t.reminderLead : t.lead)(senderText(t, from, senderName, !reminder));
  const footer = (
    <>
      <SellerHelpLine f={f} />
      <FooterLines
        f={f}
        lead={
          <>
            {/* Underlined: this email is not asked for, so the way out must look like a link. */}
            {t.why[from]}{" "}
            <FooterLink href={stopUrl}>
              <u>{t.stop}</u>
            </FooterLink>
          </>
        }
      />
    </>
  );
  return (
    <EmailShell f={f} audience="customer" title={t.title} preview={lead} footer={footer}>
      <Block f={f} padding="36px 32px 32px" last>
        <Pill f={f} tone="success">
          {t.pill}
        </Pill>
        <H1 f={f} flush>
          {t.title}
        </H1>
        <Lead f={f}>
          {t.hello(shownName(merchantName))}
          <br />
          {lead}
        </Lead>
        <Text f={f} pad={8}>
          {t.what}
        </Text>
        <Cta f={f} href={url} label={t.cta} />
        <Text f={f} pad={16} muted>
          {t.until(until)}
          {reminder && ` ${t.onlyReminder}`}
        </Text>
      </Block>
    </EmailShell>
  );
}
