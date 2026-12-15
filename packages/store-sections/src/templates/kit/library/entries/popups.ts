/**
 * The popups category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/popups.md`): five of the seven tree designs of
 * `designs/popups/` as presets of one kit section, `popup`, which opens over
 * the page through the popup contract (`CODE_POPUP_ATTRS`). Entry ids are the
 * design ids.
 *
 * No preset promises a discount, a gift or free delivery: the reward card's
 * offer and code are the seller's to type (empty and hidden until then), the
 * welcome card asks for the newsletter, and the WhatsApp card opens the
 * store's own WhatsApp (nothing at all without one). Forms hold a kind
 * (`newsletter`, `contact`) that the library binds to the store's own form on
 * insert. Dropped: `popup-app` (the store's app button lives in the header
 * and footer; a section can't tell whether the store has an app, so the popup
 * could open with nothing to download) and `popup-sale-end` (an offer with a
 * typed end date; the announcement bar and the promotions entries cover it).
 */
import { photoSlot } from "../../../../designs/photo-slots";
import type { KitSettings } from "../../compose";
import { popup } from "../../sections/popup";
import { bi } from "../../snippets/i18n";
import type { LibraryEntry } from "../types";

type T = [string, string];
const POPUP_WORDS = ["popup", "pop-up", "pop up", "modal", "overlay", "نافذة منبثقة", "نافذة", "بوب اب", "رسالة منبثقة"];
const words = (...more: string[]): readonly string[] => [...POPUP_WORDS, ...more];
const NO_THANKS = bi("لا، شكرًا", "No thanks");

const entry = (id: string, name: T, settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "popups", kit: "popup", name: bi(...name), make: () => popup(), settings: { once: "session", place: "center", ...settings }, keywords,
});

export const POPUP_ENTRIES: readonly LibraryEntry[] = [
  entry("popup-welcome", ["ترحيب واشتراك", "Welcome sign-up"],
    {
      trigger: "enter", once: "visitor", layout: "photo", tone: "page", image: photoSlot("photo", 2), image_side: "start",
      image_alt: bi("صورة من المتجر", "A photo from the store"), eyebrow: bi("أهلًا بك", "Welcome"),
      heading: bi("اعرف الجديد أولًا", "Hear what is new first"), line: bi("اترك بريدك الإلكتروني ليصلك جديد المتجر.", "Leave your email to hear about new arrivals."),
      form: "newsletter", button: bi("", ""), dismiss: NO_THANKS,
    },
    words("welcome", "newsletter", "subscribe", "sign up", "ترحيب", "اشتراك", "اشترك", "نشرة")),
  entry("popup-exit", ["قبل ما تمشي", "Before you go"],
    {
      trigger: "exit", layout: "card", tone: "brand", heading: bi("قبل أن تغادر", "Before you go"),
      line: bi("ألقِ نظرة على أحدث المنتجات أولًا.", "Take a look at our newest products first."),
      button: bi("شاهد الجديد", "See what is new"), action: "link", link: "/products?sort=newest", dismiss: bi("ربما لاحقًا", "Maybe later"),
    },
    words("exit intent", "leaving", "reminder", "قبل ما تمشي", "قبل ما تخرج", "تذكير", "خروج")),
  entry("popup-whatsapp", ["محادثة واتساب", "WhatsApp chat"],
    {
      trigger: "timer", delay: 15, place: "corner", layout: "chat", tone: "page", heading: bi("أهلًا! كيف يمكننا مساعدتك؟", "Hi! How can we help?"),
      line: bi("اكتب لنا على واتساب وسنرد عليك.", "Message us on WhatsApp and we will reply."), button: bi("ابدأ المحادثة", "Start a chat"),
      action: "whatsapp", message: bi("مرحبًا، عندي سؤال.", "Hi, I have a question."), dismiss: bi("", ""),
    },
    words("whatsapp", "chat", "support", "help", "واتساب", "واتس", "محادثة", "دعم", "مساعدة")),
  entry("popup-restock", ["اطلب منتجًا", "Ask for a product"],
    {
      trigger: "timer", delay: 30, once: "visitor", layout: "card", tone: "tint", eyebrow: bi("لم تجد ما تبحث عنه؟", "Can't find it?"),
      heading: bi("اطلب المنتج الذي تريده", "Ask for what you need"), line: bi("اكتب لنا اسم المنتج ومقاسه، وسنرد عليك.", "Write the product and its size, and we will get back to you."),
      form: "contact", button: bi("", ""), dismiss: NO_THANKS,
    },
    words("back in stock", "restock", "request", "sold out", "form", "بلغني", "يتوفر", "اطلب منتج", "طلب", "نموذج")),
  entry("popup-reward", ["كود العرض", "Offer code"],
    {
      trigger: "timer", delay: 10, once: "visitor", layout: "code", tone: "shelf", heading: bi("شكرًا لزيارتك", "Thanks for stopping by"),
      line: bi("تصفح أحدث المنتجات في المتجر.", "Browse the newest products in the store."), prize: bi("", ""), code: bi("", ""),
      button: bi("تسوق الآن", "Shop now"), action: "link", link: "/products", dismiss: NO_THANKS,
    },
    words("reward", "coupon", "code", "discount code", "offer", "مكافأة", "كوبون", "كود", "كود خصم", "عرض")),
];
