import { z } from "zod";
import type { CareersLocale, Words } from "./careers.lib";

/**
 * Message templates and messages to applicants (0246). A template is plain text
 * with a fixed list of words in braces. Filling one only swaps those words: it
 * runs nothing, and what is put in is never read again.
 */

export const MESSAGE_LOCALES = ["ar", "en"] as const satisfies readonly CareersLocale[];
export const MESSAGE_CHANNELS = ["email", "whatsapp"] as const;
export type MessageChannel = (typeof MESSAGE_CHANNELS)[number];
export const MESSAGE_CATEGORIES = ["first_contact", "shortlist", "interview", "information", "follow_up", "rejection", "hired", "other"] as const;
export type MessageCategory = (typeof MESSAGE_CATEGORIES)[number];
export const MESSAGE_WORDS = ["first_name", "full_name", "job", "company", "recruiter", "interview_day", "interview_time", "interview_link", "application_link"] as const;
export type MessageWord = (typeof MESSAGE_WORDS)[number];
/** Null: there is nothing to put there, such as the time of an interview that isn't set. */
export type MessageValues = Record<MessageWord, string | null>;
/** Longer, and a WhatsApp link stops opening on some phones. */
export const MESSAGE_LENGTH: Record<MessageChannel, number> = { email: 5000, whatsapp: 1500 };

const isWord = (name: string): name is MessageWord => (MESSAGE_WORDS as readonly string[]).includes(name);

/** Whatever in braces isn't on the list, and a brace left alone. */
export function unknownWords(text: string): string[] {
  const unknown: string[] = [];
  const rest = text.replace(/\{([^{}]*)\}/g, (whole, name: string) => {
    if (!isWord(name)) unknown.push(whole);
    return "";
  });
  return [...new Set([...unknown, ...(rest.match(/[{}]/g) ?? [])])];
}

/** The words still waiting for something. */
export const wordsLeft = (text: string): MessageWord[] => [...new Set([...text.matchAll(/\{([^{}]*)\}/g)].map((match) => match[1]!).filter(isWord))];

/** A word without a value stays, so the sender sees what to write there. Braces in a value are dropped: a name can't pass for a word. */
export const fillMessage = (text: string, values: MessageValues): string =>
  text.replace(/\{([^{}]*)\}/g, (whole, name: string) => (isWord(name) ? (values[name]?.replace(/[{}]/g, "") ?? whole) : whole));

const plain = (max: number) => z.string().max(max * 2).transform((text) => text.replace(/\r\n?/g, "\n").trim()).pipe(z.string().max(max));
const oneLine = (max: number) => plain(max).pipe(z.string().regex(/^[^\n]*$/));
const inBoth = <T extends z.ZodType<string>>(text: T) => z.object({ ar: text, en: text });

export type MessageScope = { departmentId: string | null; jobId: string | null };

export const templateSchema = z
  .object({
    channel: z.enum(MESSAGE_CHANNELS),
    category: z.enum(MESSAGE_CATEGORIES),
    name: oneLine(80).pipe(z.string().min(1)),
    departmentId: z.uuid().nullable(),
    jobId: z.uuid().nullable(),
    subject: inBoth(oneLine(200)),
    body: inBoth(plain(MESSAGE_LENGTH.email)),
  })
  .refine(({ departmentId, jobId }) => !departmentId || !jobId)
  .refine(({ body }) => body.ar || body.en)
  .refine(({ channel, subject, body }) => MESSAGE_LOCALES.every((locale) => (channel === "email" ? Boolean(subject[locale]) === Boolean(body[locale]) : !subject[locale] && body[locale].length <= MESSAGE_LENGTH.whatsapp)))
  .refine(({ subject, body }) => [subject.ar, subject.en, body.ar, body.en].every((text) => unknownWords(text).length === 0));
export type TemplateInput = z.input<typeof templateSchema>;

export const messageSchema = z
  .object({
    /** Made by the page, so pressing send twice sends once. */
    id: z.uuid(),
    channel: z.enum(MESSAGE_CHANNELS),
    locale: z.enum(MESSAGE_LOCALES),
    subject: oneLine(300),
    body: plain(6000).pipe(z.string().min(1)),
    template: z.object({ id: z.uuid(), version: z.number().int().positive() }).nullable(),
  })
  .refine(({ channel, subject }) => (channel === "email") === Boolean(subject))
  // "Hello {first_name}" never goes out.
  .refine(({ subject, body }) => wordsLeft(subject).length === 0 && wordsLeft(body).length === 0);
export type MessageInput = z.input<typeof messageSchema>;

/** `opened`: the WhatsApp chat was opened with this text; nobody here knows if it was sent. */
export type MessageStatus = "waiting" | "sent" | "delivered" | "bounced" | "complained" | "failed" | "opened";

/** What really happened to an email: from the provider, or from the queue while it hasn't gone. */
export function messageStatus({ channel, delivery, sent, gaveUp }: { channel: MessageChannel; delivery: string | null; sent: boolean; gaveUp: boolean }): MessageStatus {
  if (channel === "whatsapp") return "opened";
  if (delivery === "delivered" || delivery === "bounced" || delivery === "complained" || delivery === "failed") return delivery;
  if (sent || delivery === "sent") return "sent";
  return gaveUp ? "failed" : "waiting";
}

/** Made-up values, to show how a template reads. */
export const SAMPLE_VALUES: Record<CareersLocale, MessageValues> = {
  ar: { first_name: "سارة", full_name: "سارة أحمد", job: "مصمم منتجات", company: "طلبي", recruiter: "منى", interview_day: "الأحد، 10 يناير 2027", interview_time: "2:00 م", interview_link: "https://meet.example.com/abc", application_link: "https://careers.tallaby.com/my-applications" },
  en: { first_name: "Sara", full_name: "Sara Ahmed", job: "Product designer", company: "Tallaby", recruiter: "Mona", interview_day: "Sunday, 10 January 2027", interview_time: "2:00 pm", interview_link: "https://meet.example.com/abc", application_link: "https://careers.tallaby.com/en/my-applications" },
};
export const COMPANY: Words = { ar: "طلبي", en: "Tallaby" };
