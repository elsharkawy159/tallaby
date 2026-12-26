/**
 * What the digital-products themes share (ROADMAP F-163): the bind helper for
 * a section's own copy, and the words about how a file is paid for and
 * delivered. Those words follow the platform (`packages/lib/src/digital`, the
 * docs page products/digital-products): paid online or by transfer, never on
 * delivery; a download link once the payment is confirmed; the link expires.
 * So they are true for any store. Never write "instantly", "for life" or a
 * refund here. No React here.
 */
import type { Localized } from "../core/types";
import { L } from "../designs/_kit";
import type { LookDefaults } from "./editions/types";
import { optional, type Bind } from "./kit/bind";
import { bi } from "./kit/snippets/i18n";

/** A text setting of a bespoke section, with a label and a default in both languages. */
export const textSetting = (id: string, ar: string, en: string, value: [string, string] = ["", ""], type: "text" | "textarea" = "text") => ({ id, type, label: bi(ar, en), default: bi(...value) });

const slotKey = (target: string) => target.replaceAll(".", "-").replaceAll("_", "-");

/**
 * Copy and photos for settings no kit slot fits, keyed by the setting they
 * fill (`"lessons.lesson.0.title"`): the content's `custom` keys and the binds
 * that read them, so the two can't drift. All optional: a pack without them
 * leaves the part out.
 */
export function ownCopy(copy: Readonly<Record<string, Localized>>, photos: Readonly<Record<string, string>> = {}) {
  const bind: Record<string, string> = {};
  for (const target of Object.keys(copy)) bind[target] = optional(`custom.${slotKey(target)}`);
  for (const target of Object.keys(photos)) bind[target] = optional(`photos.custom.${slotKey(target)}`);
  const keyed = <T>(rows: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(rows).map(([target, value]) => [slotKey(target), value]));
  return { custom: keyed(copy), photos: keyed(photos), bind: bind as Bind };
}

/** From the cart to the file, in four steps; `last` says what the buyer does with it. */
export const deliverySteps = (title: Localized, last: { title: Localized; line: Localized }): NonNullable<LookDefaults["features"]> => ({
  title,
  items: [
    { title: L("اختر", "Choose"), line: L("افتح صفحة الملف واقرأ محتواه ثم أضفه إلى السلة.", "Open the file's page, read what is in it and add it to the cart.") },
    { title: L("ادفع", "Pay"), line: L("ادفع بإحدى الوسائل المتاحة في صفحة الطلب.", "Pay with one of the methods shown at checkout.") },
    { title: L("استلم الرابط", "Get the link"), line: L("بعد تأكيد الدفع يصلك رابط التحميل بالبريد الإلكتروني.", "Once payment is confirmed, the download link comes by email.") },
    last,
  ],
});

type Question = { question: Localized; answer: Localized };

/** The four questions every shop that sells files gets; a theme adds its own first. */
export const DELIVERY_QUESTIONS: readonly Question[] = [
  { question: L("كيف أستلم الملف؟", "How do I get my file?"), answer: L("بعد تأكيد الدفع يصلك رابط التحميل على بريدك الإلكتروني.", "Once payment is confirmed, the download link is sent to your email.") },
  { question: L("هل يصلني منتج مطبوع أو قرص؟", "Do I receive anything by post?"), answer: L("لا، كل المنتجات ملفات تُحمَّل على جهازك.", "No. Every product is a file you download on your device.") },
  { question: L("متى أحمّل الملف؟", "When should I download the file?"), answer: L("حمّله واحفظه على جهازك عند وصول الرابط، لأن للرابط مدة محددة.", "Download and save it when the link arrives, because the link expires.") },
  { question: L("هل يمكنني الدفع عند الاستلام؟", "Can I pay on delivery?"), answer: L("لا، تُدفع المنتجات الرقمية مقدمًا لأنها لا تُشحن.", "No. Digital products are paid for in advance because nothing is shipped.") },
];
