/**
 * Ready email designs (ROADMAP.md F-198). Code only: a campaign copies the
 * template when it is made, so changing one here never changes a saved email.
 * Every line must be true for any store: no discount, date or stock promise.
 */
import { DEFAULT_EMAIL_FOOTER, DEFAULT_EMAIL_STYLE, type EmailBlock, type EmailDesign } from "./email-design.lib";

export const EMAIL_TEMPLATE_IDS = ["newArrivals", "sale", "coupon", "backInStock", "missYou", "blank"] as const;
export type EmailTemplateId = (typeof EMAIL_TEMPLATE_IDS)[number];
type Locale = "ar" | "en";

type Copy = { subject: string; heading: string; text: string; button: string; coupon?: string };
const COPY: Record<Exclude<EmailTemplateId, "blank">, Record<Locale, Copy>> = {
  newArrivals: {
    ar: { subject: "وصل حديثًا إلى متجرنا", heading: "وصل حديثًا", text: "أضفنا منتجات جديدة إلى المتجر. شاهدها واختر ما يعجبك.", button: "شاهد الجديد" },
    en: { subject: "New in our store", heading: "New arrivals", text: "We added new products to the store. Take a look and pick what you like.", button: "See what's new" },
  },
  sale: {
    ar: { subject: "عروض جديدة في متجرنا", heading: "عروض جديدة", text: "اخترنا لك منتجات عليها عروض الآن.", button: "تسوق العروض" },
    en: { subject: "New offers in our store", heading: "New offers", text: "We picked products that are on offer now.", button: "Shop the offers" },
  },
  coupon: {
    ar: { subject: "كود خصم لك", heading: "كود خصم لك", text: "استخدم هذا الكود عند إتمام الطلب.", button: "تسوق الآن", coupon: "انسخ الكود واكتبه عند الدفع" },
    en: { subject: "A discount code for you", heading: "A discount code for you", text: "Use this code when you place your order.", button: "Shop now", coupon: "Copy the code and enter it at checkout" },
  },
  backInStock: {
    ar: { subject: "عادت إلى المتجر", heading: "متوفرة من جديد", text: "منتجات سألتم عنها أصبحت متوفرة مرة أخرى.", button: "تسوق الآن" },
    en: { subject: "Back in our store", heading: "Back in stock", text: "Products you asked about are available again.", button: "Shop now" },
  },
  missYou: {
    ar: { subject: "اشتقنا إليك", heading: "اشتقنا إليك", text: "مر وقت على آخر زيارة لك. تعال وشاهد ما لدينا الآن.", button: "زر المتجر" },
    en: { subject: "We miss you", heading: "We miss you", text: "It has been a while since your last visit. Come and see what we have now.", button: "Visit the store" },
  },
};

const PRODUCT_TEMPLATES: readonly EmailTemplateId[] = ["newArrivals", "sale", "backInStock"];

export const isEmailTemplateId = (value: unknown): value is EmailTemplateId => EMAIL_TEMPLATE_IDS.includes(value as EmailTemplateId);

/** A new campaign's subject and design. `productIds` fill the products block where the template has one. */
export function emailTemplate(id: EmailTemplateId, locale: Locale, productIds: readonly string[] = []): { subject: string; design: EmailDesign } {
  const copy = id === "blank" ? null : COPY[id][locale];
  const blocks: EmailBlock[] = [{ id: "header", type: "header", align: "center" }];
  if (copy) {
    blocks.push({ id: "heading", type: "heading", text: copy.heading, align: "center" }, { id: "text", type: "text", text: copy.text, align: "center" });
    if (copy.coupon) blocks.push({ id: "coupon", type: "coupon", couponId: null, text: copy.coupon });
    if (PRODUCT_TEMPLATES.includes(id)) blocks.push({ id: "products", type: "products", productIds: [...productIds], layout: "grid", showPrice: true });
    blocks.push({ id: "button", type: "button", label: copy.button, align: "center", link: { to: "home" } });
  } else {
    blocks.push({ id: "text", type: "text", text: "", align: "start" });
  }
  blocks.push({ id: "social", type: "social" });
  return { subject: copy?.subject ?? "", design: { version: 1, style: { ...DEFAULT_EMAIL_STYLE }, blocks, footer: { ...DEFAULT_EMAIL_FOOTER } } };
}
