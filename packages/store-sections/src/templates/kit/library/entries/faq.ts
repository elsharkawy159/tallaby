/**
 * The FAQ category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/faq.md`): the ten tree designs of `designs/faq/`
 * as presets of one kit section, `faq`. Entry ids are the design ids.
 *
 * Copy follows `template-copywriter`: the demo questions say only what is true
 * of every Tallaby store (how to order, the confirmation page, the delivery
 * cost and payment methods shown before the order is confirmed). Delivery
 * times and return terms are the seller's: those answers ask the seller to
 * edit them. Help buttons lead only to the store's own WhatsApp and phone.
 */
import { photoSlot } from "../../../../designs/photo-slots";
import { faq } from "../../sections/faq";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import { KIT_KEYWORDS } from "../keywords";
import type { LibraryEntry } from "../types";

type T = [string, string];
const q = (question: T, answer: T): KitBlock => ({ type: "question", settings: { question: bi(...question), answer: bi(...answer) } });
const group = (title: T): KitBlock => ({ type: "group", settings: { title: bi(...title) } });

const ORDER = q(["كيف أطلب منتجًا؟", "How do I place an order?"], ["اختر المنتج وأضفه إلى السلة، ثم أكمل بيانات الطلب.", "Pick a product, add it to your cart, then complete your order details."]);
const CONFIRM = q(["كيف أعرف أن طلبي وصل إليكم؟", "How do I know my order went through?"], ["تظهر لك صفحة تأكيد بعد إتمام الطلب.", "You see a confirmation page once the order is placed."]);
const CHANGE = q(["هل يمكنني تعديل طلبي أو إلغاؤه؟", "Can I change or cancel my order?"], ["تواصل معنا في أقرب وقت لنراجع طلبك.", "Contact us as soon as you can so we can check your order."]);
const COST = q(["كم تكلفة التوصيل؟", "How much is delivery?"], ["تظهر تكلفة التوصيل قبل تأكيد الطلب.", "The delivery cost is shown before you confirm your order."]);
const WHEN = q(["متى يصل طلبي؟", "When will my order arrive?"], ["عدّل هذه الإجابة لتناسب متجرك، واكتب مدة التوصيل المعتادة.", "Edit this answer to match your store: write your usual delivery time."]);
const PAY = q(["ما طرق الدفع المتاحة؟", "Which payment methods can I use?"], ["تظهر طرق الدفع المتاحة قبل تأكيد الطلب.", "The available payment methods are shown before you confirm your order."]);
const RETURNS = q(["ما سياسة الاستبدال والاسترجاع؟", "What is your exchange and return policy?"], ["عدّل هذه الإجابة لتناسب متجرك، واكتب شروط الاستبدال والاسترجاع.", "Edit this answer to match your store: write your exchange and return terms."]);

const GROUPED: KitBlock[] = [
  group(["الطلبات", "Orders"]), ORDER, CONFIRM, CHANGE,
  group(["التوصيل", "Delivery"]), COST, WHEN,
  group(["الدفع والاسترجاع", "Payment and returns"]), PAY, RETURNS,
];
const ALL: KitBlock[] = [ORDER, CONFIRM, CHANGE, COST, WHEN, PAY, RETURNS];

const BASE: KitSettings = { layout: "list", open_first: true, link: "/contact" };
const ALL_QUESTIONS = { button: bi("كل الأسئلة", "All questions"), link: "/faq" };
const CONTACT_US = { button: bi("تواصل معنا", "Contact us"), link: "/contact" };
const HELP_CARD = { help_heading: bi("ما زال لديك سؤال؟", "Still have a question?"), help_line: bi("راسلنا وسنرد عليك.", "Message us and we will reply."), whatsapp_label: bi("واتساب", "WhatsApp") };

const words = (...more: string[]): readonly string[] => [...KIT_KEYWORDS.faq, "accordion", ...more];

const entry = (id: string, name: T, settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "faq", kit: "faq", name: bi(...name), make: () => faq(), settings: { ...BASE, ...settings }, blocks, keywords,
});

export const FAQ_ENTRIES: readonly LibraryEntry[] = [
  entry("faq-classic", ["أسئلة كلاسيك", "Classic FAQs"],
    { layout: "grouped", heading: bi("الأسئلة الشائعة", "Frequently asked questions"), ...HELP_CARD, ...CONTACT_US },
    GROUPED, words("classic", "groups", "help", "كلاسيك", "مجموعات", "مساعدة")),
  entry("faq-simple", ["أسئلة بسيطة", "Simple FAQ"],
    { heading: bi("أسئلة سريعة", "Quick questions") },
    [ORDER, CONFIRM, COST, PAY, RETURNS], words("simple", "list", "بسيطة", "قائمة")),
  entry("faq-side", ["أسئلة بصورة جانبية", "FAQ split"],
    {
      layout: "split", eyebrow: bi("الأسئلة الشائعة", "FAQ"), heading: bi("لديك سؤال؟", "Got a question?"),
      line: bi("جمعنا هنا الأسئلة التي تصلنا كثيرًا. وإن لم تجد سؤالك، تواصل معنا.", "The questions we hear most. If yours is not here, contact us."),
      ...CONTACT_US, image: photoSlot("photo", 3), image_alt: bi("صورة من المتجر", "A photo from the store"),
    },
    [ORDER, CONFIRM, COST, PAY, RETURNS], words("split", "photo", "side", "صورة", "جنب")),
  entry("faq-cards", ["بطاقات أسئلة", "Answer cards"],
    { layout: "cards", heading: bi("قبل أن تطلب", "Before you order"), ...ALL_QUESTIONS },
    [ORDER, COST, PAY, RETURNS], words("cards", "before you order", "بطاقات", "كروت", "قبل الطلب")),
  entry("faq-help", ["مركز المساعدة", "Help centre"],
    { layout: "help", heading: bi("كيف يمكننا مساعدتك؟", "How can we help?"), search_label: bi("ابحث عن منتج", "Search products"), ...HELP_CARD, ...CONTACT_US },
    GROUPED, words("help centre", "help center", "support", "search", "مركز المساعدة", "دعم", "بحث")),
  entry("faq-columns", ["عمودين", "Two columns"],
    { layout: "columns", heading: bi("أسئلة شائعة", "Frequently asked") },
    [ORDER, CONFIRM, CHANGE, COST, PAY, RETURNS], words("two columns", "columns", "minimal", "عمودين", "أعمدة")),
  entry("faq-panel", ["لوحة مساعدة", "Help panel"],
    {
      layout: "panel", eyebrow: bi("هل تحتاج إلى مساعدة؟", "Need help?"), heading: bi("نحن هنا للمساعدة", "We are here to help"),
      line: bi("تواصل معنا لأي سؤال.", "Contact us with any question."), whatsapp_label: bi("واتساب", "WhatsApp"), phone_label: bi("اتصل بنا", "Call us"),
    },
    ALL, words("help", "whatsapp", "support", "panel", "مساعدة", "واتساب", "لوحة")),
  entry("faq-numbered", ["مرقمة", "Numbered"],
    { layout: "numbered", eyebrow: bi("قبل أن تطلب", "Before you order"), heading: bi("أسئلة مهمة", "Good to know") },
    [ORDER, CONFIRM, COST, PAY], words("numbered", "numbers", "editorial", "مرقمة", "أرقام")),
  entry("faq-chat", ["إجابات شات", "Chat answers"],
    { layout: "chat", heading: bi("أسئلة تصلنا كثيرًا", "Questions we often get"), ...ALL_QUESTIONS },
    [COST, PAY, CHANGE], words("chat", "conversation", "bubbles", "شات", "محادثة", "دردشة")),
  entry("faq-topics", ["كروت مواضيع", "Topic cards"],
    { layout: "topics", open_first: false, eyebrow: bi("مركز المساعدة", "Help centre"), heading: bi("عمّ تسأل؟", "What do you need help with?") },
    GROUPED, words("topics", "help center", "cards", "مواضيع", "مركز المساعدة", "كروت")),
];
