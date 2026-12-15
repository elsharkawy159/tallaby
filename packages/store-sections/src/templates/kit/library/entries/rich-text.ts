/**
 * The rich-text category of the Liquid library (ROADMAP F-146f, mapping in
 * `docs/plans/liquid-library/rich-text.md`): the twelve tree designs of
 * `designs/rich-text/` as presets of three kit sections: `rich-text` (a
 * message in words), `text-list` (a policy, steps or terms, one block per
 * part) and `text-marquee` (scrolling words). Entry ids are the design ids.
 *
 * Copy follows `template-copywriter`: the trees' notices were facts only one
 * store could state (Ramadan hours, an Eid cut-off date, a shipping delay, a
 * 14-day return window, a one-year warranty, a founder's quote). Every look
 * now says only what is true for any store: the products have photos, specs
 * and prices, checkout shows the payment methods and the shipping cost, and
 * the shopper can contact the store.
 */
import { richText } from "../../sections/rich-text";
import { textList } from "../../sections/text-list";
import { textMarquee } from "../../sections/text-marquee";
import { bi } from "../../snippets/i18n";
import type { KitBlock, KitSettings } from "../../compose";
import type { LibraryEntry } from "../types";

type Pair = [string, string];

const TEXT_WORDS = ["text", "rich text", "نص", "كلام"];
const words = (...more: string[]): readonly string[] => [...TEXT_WORDS, ...more];

/** Lines of a textarea: one paragraph per line. */
const lines = (...pairs: Pair[]) => bi(pairs.map((p) => p[0]).join("\n"), pairs.map((p) => p[1]).join("\n"));

/** The rich-text section's defaults spelled out. */
const BASE: KitSettings = { layout: "centered", tone: "page", align: "center", icon: "info", button_style: "button" };

const text = (id: string, name: Pair, settings: KitSettings, keywords: readonly string[]): LibraryEntry => ({
  id, category: "rich-text", kit: "rich-text", name: bi(...name), make: () => richText(), settings: { ...BASE, ...settings }, keywords,
});

const item = (title: Pair, body: Pair): KitBlock => ({ type: "item", settings: { title: bi(...title), text: bi(...body) } });

const list = (id: string, name: Pair, settings: KitSettings, blocks: KitBlock[], keywords: readonly string[]): LibraryEntry => ({
  id, category: "rich-text", kit: "text-list", name: bi(...name), make: () => textList(),
  settings: { layout: "policy", tone: "page", updated: bi("", ""), contents_label: bi("", ""), ...settings }, blocks, keywords,
});

const TEAM = bi("فريق المتجر", "The store team");
const CONTACT = { button: bi("تواصل معنا", "Contact us"), link: "/contact", button_style: "link" };

/** The ordering facts every store shares (checkout shows the payment methods and the shipping cost). */
const POLICY: KitBlock[] = [
  item(["الطلب", "Ordering"], ["اختر المنتجات وأضفها إلى السلة، ثم اكتب عنوانك ورقم هاتفك وأكّد الطلب.", "Add the products to your cart, then enter your address and phone number and confirm the order."]),
  item(["الدفع", "Payment"], ["تظهر طرق الدفع المتاحة في صفحة إتمام الطلب.", "The payment methods we accept are shown at checkout."]),
  item(["الشحن", "Shipping"], ["تظهر تكلفة الشحن، إن وُجدت، في صفحة إتمام الطلب قبل تأكيده.", "Any shipping cost is shown at checkout before you confirm."]),
  item(["الاستبدال والاسترجاع", "Exchanges and returns"], ["لأي طلب استبدال أو استرجاع، تواصل معنا برقم الطلب.", "For an exchange or a return, contact us with your order number."]),
];

export const RICH_TEXT_ENTRIES: readonly LibraryEntry[] = [
  text("text-centered", ["نص في المنتصف", "Centred text"],
    {
      heading: bi("أهلًا بك في متجرنا", "Welcome to our store"),
      text: lines(["تصفّح المنتجات واختر ما يناسبك، ولأي سؤال تواصل معنا.", "Browse the products and pick what suits you. Contact us with any question."]),
      button: bi("تسوّق الآن", "Shop now"), link: "/products",
    },
    words("message", "notice", "centred", "رسالة", "ملاحظة")),
  text("text-brand-statement", ["جملة عن المتجر", "Store statement"],
    {
      layout: "statement", eyebrow: bi("عن متجرنا", "About us"),
      heading: bi("منتجات مختارة بعناية، بصور ومواصفات وأسعار واضحة.", "Carefully chosen products, with clear photos, specs and prices."),
      button: bi("اقرأ عن متجرنا", "Read about us"), link: "/about", button_style: "link",
    },
    words("statement", "mission", "brand", "جملة", "رسالة المتجر")),
  text("text-columns", ["نص بعمودين", "Two columns"],
    {
      layout: "columns", align: "start", heading: bi("عن متجرنا", "About our store"),
      text: lines(
        ["نجمع في متجرنا منتجات نختارها بعناية.", "Our store brings together products we choose with care."],
        ["ولكل منتج صور ومواصفات وسعر واضح، لتختار بثقة.", "Every product has photos, specs and a clear price, so you can choose with confidence."],
      ),
    },
    words("columns", "about", "عمودين", "عن المتجر")),
  text("text-lead", ["فقرة افتتاحية", "Lead paragraph"],
    {
      layout: "lead", align: "start", heading: bi("نجمع في متجرنا منتجات مختارة في مكان واحد.", "Our store brings picked products together in one place."),
      text: lines(
        ["لكل منتج صور ومواصفات ومقاسات واضحة.", "Every product has clear photos, specs and sizes."],
        ["ولأي سؤال عن منتج أو طلب، تواصل معنا.", "And for any question about a product or an order, contact us."],
      ),
    },
    words("lead", "editorial", "opening", "افتتاحية")),
  text("text-quote", ["اقتباس كبير", "Pull quote"],
    { layout: "quote", heading: bi("نختار كل منتج بعناية قبل أن نعرضه.", "We choose every product with care before we list it."), signature: TEAM },
    words("quote", "statement", "اقتباس")),
  text("text-statement", ["شريط بجملة كبيرة", "Statement band"],
    { layout: "band", tone: "brand", align: "start", heading: bi("شكرًا لاختيارك متجرنا.", "Thank you for shopping with us."), signature: TEAM, ...CONTACT },
    words("band", "greeting", "thank you", "شريط", "شكر", "تهنئة")),
  text("text-note", ["ورقة ملاحظة", "Note card"],
    { layout: "note", heading: bi("ملاحظة قصيرة", "A short note"), text: lines(["لأي سؤال عن منتج أو طلب، يسعدنا تواصلك معنا.", "We are happy to hear from you with any question about a product or an order."]), signature: TEAM },
    words("note", "notice", "playful", "ملاحظة", "تنبيه")),
  text("text-callout", ["تنبيه بأيقونة", "Callout"],
    { layout: "callout", align: "start", icon: "chat", heading: bi("هل لديك سؤال؟", "Have a question?"), text: lines(["تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us about any product or order."]), ...CONTACT },
    words("callout", "alert", "announcement", "تنبيه", "إعلان")),
  {
    id: "text-big-marquee", category: "rich-text", kit: "text-marquee",
    name: bi("كلمات كبيرة متحركة", "Big scrolling words"),
    make: () => textMarquee(),
    settings: { size: "large", tone: "page", separator: "spark", speed: 36 },
    blocks: [
      { type: "phrase", settings: { text: bi("تسوّق الجديد", "Shop what's new") } },
      { type: "phrase", settings: { text: bi("تفاصيل واضحة لكل منتج", "Clear details on every product") } },
    ],
    keywords: words("marquee", "ticker", "scrolling", "tagline", "نص متحرك", "شريط"),
  },
  list("text-policy", ["سياسة بقائمة أجزاء", "Classic policy"],
    { heading: bi("طريقة الطلب", "How ordering works"), contents_label: bi("المحتوى", "Contents") },
    POLICY, words("policy", "terms", "privacy", "returns", "shipping", "سياسة", "الشروط", "الخصوصية", "الاسترجاع")),
  list("text-steps", ["خطوات مرقمة", "Numbered steps"],
    { layout: "steps", heading: bi("كيف تطلب", "How to order") },
    [
      item(["اختر المنتج", "Pick a product"], ["تصفّح المنتجات وافتح صفحة المنتج لترى تفاصيله.", "Browse the products and open one to see its details."]),
      item(["أضفه إلى السلة", "Add it to your cart"], ["اختر المقاس أو اللون إن وُجد، ثم أضفه إلى السلة.", "Pick a size or colour if there is one, then add it to your cart."]),
      item(["اكتب بياناتك", "Enter your details"], ["اكتب اسمك وعنوانك ورقم هاتفك.", "Enter your name, address and phone number."]),
      item(["أكّد الطلب", "Confirm the order"], ["راجع طلبك واختر طريقة الدفع، ثم أكّد الطلب.", "Check your order, choose how to pay, then confirm."]),
    ],
    words("steps", "how to", "how to order", "خطوات", "طريقة الطلب")),
  list("text-terms", ["بنود في صفوف", "Definition list"],
    { layout: "terms", heading: bi("معلومات الطلب", "Order details") },
    [
      item(["الأسعار", "Prices"], ["السعر ظاهر على كل منتج.", "The price is shown on every product."]),
      item(["الدفع", "Payment"], ["تظهر طرق الدفع المتاحة عند إتمام الطلب.", "The payment methods we accept are shown at checkout."]),
      item(["الشحن", "Shipping"], ["تظهر تكلفة الشحن، إن وُجدت، قبل تأكيد الطلب.", "Any shipping cost is shown before you confirm the order."]),
      item(["التواصل", "Contact"], ["تواصل معنا لأي سؤال عن منتج أو طلب.", "Contact us with any question about a product or an order."]),
    ],
    words("terms", "definitions", "conditions", "شروط", "بنود")),
];
