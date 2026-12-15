/**
 * The services category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/services.md`): seven tree designs of
 * `designs/services/` as presets of two kit sections, `services` (lists of
 * services) and `service-request` (a request panel with one of the store's
 * forms). Entry ids are the design ids.
 *
 * Copy follows `template-copywriter`: no prices, times, areas, warranty terms
 * or phone numbers are typed in a preset. Service names are plain examples
 * the seller edits; prices read "ask for the price" until the seller writes
 * theirs; contact goes to the store's own WhatsApp, phone or email, or to its
 * contact page and contact form (bound to the store's form when it has one).
 * Dropped as entries (their layouts stay as settings): `service-plans`,
 * `service-trade-in`, `service-fast-fix` and `service-areas`, whose looks are
 * made of invented prices, credit offers, a repair-time promise or delivery
 * areas.
 */
import { serviceRequest } from "../../sections/service-request";
import { services } from "../../sections/services";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

type Item = { icon?: string; title: [string, string]; line?: [string, string]; value?: [string, string]; contact?: string; link?: string };

const item = (i: Item): KitBlock => ({
  type: "item",
  settings: {
    icon: i.icon ?? "tool", title: bi(...i.title), line: i.line ? bi(...i.line) : bi("", ""), value: i.value ? bi(...i.value) : bi("", ""),
    contact: i.contact ?? "link", ...(i.link !== undefined && { link: i.link }),
  },
});
const group = (title: [string, string]): KitBlock => ({ type: "group", settings: { title: bi(...title) } });
const line = (title: [string, string], value?: [string, string]): KitBlock => ({ type: "item", settings: { title: bi(...title), ...(value && { value: bi(...value) }) } });

const ASK: [string, string] = ["اسأل عن السعر", "Ask for the price"];

const SERVICES: readonly Item[] = [
  { icon: "tool", title: ["الصيانة", "Repair"], line: ["أخبرنا بالمشكلة ونرد عليك بالتفاصيل.", "Tell us what is wrong and we will reply with the details."], link: "/contact" },
  { icon: "home", title: ["التركيب", "Installation"], line: ["اسألنا عن تركيب المنتج بعد الشراء.", "Ask us about installing your product."], link: "/contact" },
  { icon: "chat", title: ["الاستشارة", "Advice"], line: ["نساعدك في اختيار المنتج المناسب.", "We help you pick the right product."], link: "/contact" },
  { icon: "sparkle", title: ["طلب خاص", "Special request"], line: ["أخبرنا بما تبحث عنه.", "Tell us what you are looking for."], link: "/contact" },
];

const STEPS: readonly Item[] = [
  { title: ["أرسل طلبك", "Send your request"], line: ["من نموذج الطلب أو صفحة التواصل.", "With the request form or the contact page."] },
  { title: ["نتواصل معك", "We contact you"], line: ["لنعرف التفاصيل ونتفق عليها.", "To learn the details and agree on them."] },
  { title: ["نحدد الموعد", "We set a time"], line: ["في الوقت الذي يناسبك.", "At a time that suits you."] },
  { title: ["ننفذ الخدمة", "We do the job"], line: ["كما اتفقنا معك.", "As agreed with you."] },
];

const CHANNELS: readonly Item[] = [
  { icon: "chat", title: ["واتساب", "WhatsApp"], line: ["اكتب لنا سؤالك.", "Send us your question."], contact: "whatsapp" },
  { icon: "phone", title: ["اتصل بنا", "Call us"], line: ["تحدث معنا مباشرة.", "Talk to us directly."], contact: "phone" },
  { icon: "mail", title: ["البريد الإلكتروني", "Email"], line: ["للاستفسارات والطلبات.", "For questions and requests."], contact: "email" },
];

const LIST_BASE: KitSettings = { layout: "cards", columns: 4, tone: "page", align: "start", button: bi("", ""), contact: "link", link: "/contact", item_button: bi("", "") };
const REQUEST_BASE: KitSettings = { layout: "form", icon: "tool", button: bi("", ""), contact: "link", link: "/contact", form: "contact" };

const SERVICE_WORDS = ["services", "service", "after-sales", "خدمات", "خدمة", "صيانة", "تركيب"];
const words = (...more: string[]): readonly string[] => [...SERVICE_WORDS, ...more];

const listEntry = (id: string, name: [string, string], settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "services", kit: "services", name: bi(...name), make: () => services(), settings: { ...LIST_BASE, ...settings }, blocks, keywords,
});
const requestEntry = (id: string, name: [string, string], settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "services", kit: "service-request", name: bi(...name), make: () => serviceRequest(), settings: { ...REQUEST_BASE, ...settings }, blocks, keywords,
});

export const SERVICES_ENTRIES: readonly LibraryEntry[] = [
  listEntry("service-cards", ["كروت الخدمات", "Service cards"],
    { eyebrow: bi("الخدمات", "Services"), heading: bi("خدماتنا", "Our services"), line: bi("اختر الخدمة وتواصل معنا لمعرفة التفاصيل.", "Pick a service and contact us for the details.") },
    SERVICES.map(item), words("cards", "list", "كروت", "قائمة")),
  listEntry("service-price-menu", ["قائمة الأسعار", "Price menu"],
    { layout: "menu", heading: bi("أسعار الخدمات", "Service prices"), button: bi("تواصل معنا", "Contact us") },
    [
      group(["الصيانة", "Repair"]), line(["فحص المنتج", "Product check"], ASK), line(["تغيير قطعة", "Part replacement"], ASK),
      group(["التركيب", "Installation"]), line(["تركيب المنتج", "Product installation"], ASK), line(["ضبط وتشغيل", "Setup"], ASK),
    ],
    words("prices", "price list", "menu", "أسعار", "قائمة أسعار", "منيو")),
  listEntry("service-journey", ["الخدمة خطوة بخطوة", "Service steps"],
    { layout: "steps", eyebrow: bi("طلب خدمة", "Requesting a service"), heading: bi("كيف تطلب الخدمة", "How to request a service") },
    STEPS.map(item), words("steps", "journey", "process", "خطوات", "طريقة الطلب")),
  listEntry("service-support", ["طرق التواصل", "Support channels"],
    { layout: "channels", columns: 3, eyebrow: bi("المساعدة", "Help"), heading: bi("تواصل معنا", "Contact us") },
    CHANNELS.map(item), words("support", "contact", "whatsapp", "phone", "دعم", "تواصل", "واتساب")),
  requestEntry("service-booking", ["احجز موعدًا", "Book a visit"],
    {
      layout: "booking", heading: bi("احجز موعدًا", "Book a visit"),
      line: bi("اكتب الخدمة والموعد الذي يناسبك، ونتواصل معك لتأكيده.", "Tell us the service and a time that suits you, and we will contact you to confirm it."),
      button: bi("أو احجز عبر واتساب", "Or book on WhatsApp"), contact: "whatsapp",
    },
    [], words("booking", "appointment", "visit", "حجز", "موعد", "معاد")),
  requestEntry("service-warranty", ["سجّل ضمانك", "Register warranty"],
    { layout: "tile", icon: "shield", heading: bi("سجّل ضمان منتجك", "Register your product's warranty"), button: bi("تواصل معنا", "Contact us") },
    [
      line(["أرسل بيانات المنتج من النموذج", "Send your product details with the form"]),
      line(["تصل بياناتك إلى المتجر مباشرة", "Your details reach the store directly"]),
      line(["نتواصل معك عند الحاجة", "We contact you when needed"]),
    ],
    words("warranty", "register", "form", "ضمان", "تسجيل")),
  requestEntry("service-repair-request", ["طلب صيانة", "Repair request"],
    { eyebrow: bi("الصيانة", "Repair"), heading: bi("أخبرنا بالمشكلة", "Tell us what is wrong"), line: bi("اكتب نوع المنتج والمشكلة، ونرد عليك بالتفاصيل.", "Write the product and the problem, and we will reply with the details."), button: bi("تواصل معنا", "Contact us") },
    [], words("repair", "request", "form", "طلب صيانة", "نموذج")),
];
