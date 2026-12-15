/**
 * The contact category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/contact.md`): seven of the eleven tree designs of
 * `designs/contact/` as presets of one kit section, `contact`. Entry ids are
 * the design ids.
 *
 * The section shows the store's own WhatsApp, phone, email and social links
 * (`shop.*`), so no preset types a number, an email or an address; the
 * address and hours are the seller's to type. The form entry holds the kind
 * `contact`, which the dashboard binds to the store's contact form. Dropped
 * (made of typed branches, addresses, opening hours or invented people):
 * `contact-hours`, `contact-visit`, `contact-branches` and `contact-team`;
 * the address and hours settings cover the first three.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { contact } from "../../sections/contact";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

type T = [string, string];
const point = (title: T): KitBlock => ({ type: "item", settings: { title: bi(...title) } });
const option = (title: T, line: T, contactOf: string, link = "/contact"): KitBlock => ({
  type: "item", settings: { title: bi(...title), line: bi(...line), contact: contactOf, link },
});

const BASE: KitSettings = { layout: "classic", show_social: true };
const words = (...more: string[]): readonly string[] => [...KIT_KEYWORDS.contact, ...more];

const entry = (id: string, name: T, settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "contact", kit: "contact", name: bi(...name), make: () => contact(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const CONTACT_ENTRIES: readonly LibraryEntry[] = [
  entry("contact-classic", ["تواصل كلاسيك", "Classic contact"],
    {
      eyebrow: bi("تواصل معنا", "Contact us"), heading: bi("راسلنا لأي سؤال", "Message us with any question"),
      line: bi("اختر الطريقة التي تناسبك، وسنرد عليك.", "Pick the way that suits you, and we will reply."),
      button: bi("راسلنا على واتساب", "Chat on WhatsApp"), button_2: bi("اتصل بنا", "Call us"),
      image: photoSlot("photo", 1), image_alt: bi("صورة من المتجر", "A photo from the store"),
    },
    [], words("classic", "details", "كلاسيك", "بيانات")),
  entry("contact-form", ["نموذج تواصل", "Contact form"],
    {
      layout: "form", eyebrow: bi("راسلنا", "Write to us"), heading: bi("أرسل رسالتك", "Send us a message"),
      line: bi("اكتب بياناتك ورسالتك، وسنتواصل معك.", "Write your details and your message, and we will get back to you."), form: "contact",
    },
    [
      point(["تصل رسالتك إلى المتجر مباشرة", "Your message reaches the store directly"]),
      point(["اسألنا عن أي منتج", "Ask us about any product"]),
      point(["نرد عليك على بيانات التواصل التي تكتبها", "We reply using the details you give"]),
    ],
    words("form", "message", "نموذج", "فورم", "رسالة")),
  entry("contact-strip", ["شريط تواصل", "Contact strip"],
    { layout: "strip" },
    [], words("strip", "compact", "شريط", "مختصر")),
  entry("contact-big", ["خط كبير", "Big type"],
    { layout: "big", eyebrow: bi("تواصل معنا", "Contact us"), heading: bi("يسعدنا أن نسمع منك", "We would love to hear from you") },
    [], words("big type", "large", "minimal", "خط كبير", "بسيط")),
  entry("contact-bento", ["بينتو تواصل", "Contact bento"],
    { layout: "bento", eyebrow: bi("تواصل معنا", "Contact us"), heading: bi("تواصل معنا لأي سؤال", "Contact us with any question"), button: bi("راسلنا الآن", "Message us now") },
    [], words("bento", "tiles", "whatsapp", "مربعات", "واتساب")),
  entry("contact-whatsapp", ["شريط واتساب", "WhatsApp banner"],
    {
      layout: "whatsapp", eyebrow: bi("واتساب", "WhatsApp"), heading: bi("اسألنا على واتساب", "Ask us on WhatsApp"),
      line: bi("اكتب سؤالك عن أي منتج.", "Send us your question about any product."), button: bi("ابدأ المحادثة", "Start chatting"),
    },
    [], words("whatsapp", "chat", "banner", "واتساب", "واتس", "شات")),
  entry("contact-router", ["دليل المساعدة", "Help router"],
    { layout: "router", eyebrow: bi("المساعدة", "Help"), heading: bi("كيف يمكننا مساعدتك؟", "How can we help?") },
    [
      option(["سؤال عن منتج", "A product question"], ["اسألنا قبل أن تطلب", "Ask us before you order"], "whatsapp"),
      option(["سؤال عن طلبي", "About my order"], ["راسلنا برقم طلبك", "Message us with your order number"], "whatsapp"),
      option(["اتصل بنا", "Call us"], ["تحدث معنا مباشرة", "Talk to us directly"], "phone"),
      option(["موضوع آخر", "Something else"], ["اكتب لنا من صفحة التواصل", "Write to us from the contact page"], "link"),
    ],
    words("router", "options", "help", "support", "دليل", "اختيارات", "مساعدة")),
];
