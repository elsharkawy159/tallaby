/**
 * The kit catalog of the editor agent (ROADMAP F-142g): the shared, designed
 * Liquid kit sections (`templates/kit`) the AI may start a new section from,
 * instead of writing one from scratch. Cheaper (no file in the output) and on
 * brand (the kit's tested look). Header and footer are not here: they are the
 * store's shared chrome.
 *
 * The catalog never goes into the prompt whole (CLAUDE.md rule 20):
 * `pickKitCandidates` picks at most 3 entries whose keywords (Arabic, Egyptian
 * everyday words and English) appear in the seller's message, and only those
 * are offered that turn. Server only: the engine composes the file and the
 * editor receives a plain `add_code_section`, so the browser never loads this.
 */
import { composeSection, type KitSection } from "../templates/kit/compose";
import { aboutPage } from "../templates/kit/sections/about-page";
import { collectionGrid } from "../templates/kit/sections/collection-grid";
import { collectionRail } from "../templates/kit/sections/collection-rail";
import { contactPage } from "../templates/kit/sections/contact-page";
import { faqPage } from "../templates/kit/sections/faq-page";
import { heroEditorial } from "../templates/kit/sections/hero-editorial";
import { heroFull } from "../templates/kit/sections/hero-full";
import { heroSplit } from "../templates/kit/sections/hero-split";
import { newsletter } from "../templates/kit/sections/newsletter";
import { productsGrid } from "../templates/kit/sections/products-grid";
import { productsRail } from "../templates/kit/sections/products-rail";
import { promises } from "../templates/kit/sections/promises";
import { steps } from "../templates/kit/sections/steps";
import { story } from "../templates/kit/sections/story";
import { splitSectionFile } from "../code/section-file";
import { parseSectionSchema } from "../code/section-schema";

export type KitCatalogEntry = { id: string; purpose: { ar: string; en: string }; keywords: readonly string[]; make: () => KitSection };

export const MAX_KIT_CANDIDATES = 3;

const HERO = ["hero", "banner", "cover", "main photo", "بانر", "بنر", "واجهة", "هيرو", "غلاف", "الصورة الرئيسية"];
const CATEGORIES = ["categories", "category", "collections", "collection", "تصنيفات", "فئات", "أقسام المنتجات", "أقسام المتجر", "كاتيجوري"];
const PRODUCTS = ["products", "product list", "product grid", "product slider", "product carousel", "product rail", "best sellers", "bestsellers", "new arrivals", "منتجات", "الأكثر مبيعا", "وصل حديثا", "جديدنا"];
const GRID = ["grid", "tiles", "شبكة", "مربعات"];
const RAIL = ["rail", "slider", "carousel", "scroll", "سلايدر", "سلايد", "متحرك"];

export const KIT_CATALOG: readonly KitCatalogEntry[] = Object.freeze([
  {
    id: "hero-split",
    purpose: { ar: "واجهة: الكلام في جهة وصورة طويلة في الجهة الأخرى", en: "Hero: the words on one side, a tall photo on the other" },
    keywords: [...HERO, "split", "side by side","جنب بعض", "نص ونص"],
    make: () => heroSplit(),
  },
  {
    id: "hero-full",
    purpose: { ar: "واجهة: صورة بعرض الصفحة والكلام فوقها", en: "Hero: one edge-to-edge photo with the words over it" },
    keywords: [...HERO, "full width", "full screen", "fullscreen", "background photo", "background image", "بعرض الشاشة", "عرض كامل", "شاشة كاملة", "صورة خلفية"],
    make: () => heroFull(),
  },
  {
    id: "hero-editorial",
    purpose: { ar: "واجهة: عنوان ضخم وصورة صغيرة على الجنب، شكل مجلة", en: "Hero: oversized heading and a small framed photo, magazine style" },
    keywords: [...HERO, "editorial", "magazine", "big heading", "big title", "large type", "مجلة", "عنوان كبير", "عنوان ضخم", "خط كبير"],
    make: () => heroEditorial(),
  },
  {
    id: "collection-grid",
    purpose: { ar: "التصنيفات في شبكة صور، اسم كل تصنيف تحت صورته", en: "Categories as a grid of photo tiles, each name under its photo" },
    keywords: [...CATEGORIES, ...GRID],
    make: () => collectionGrid(),
  },
  {
    id: "collection-rail",
    purpose: { ar: "التصنيفات في دوائر على شريط يتحرك بالعرض على الموبايل", en: "Categories as round tiles on a rail that scrolls sideways on phones" },
    keywords: [...CATEGORIES, ...RAIL, "round", "circles", "دوائر", "دائري", "مدور"],
    make: () => collectionRail(),
  },
  {
    id: "products-grid",
    purpose: { ar: "المنتجات في شبكة: 2 على الموبايل و4 على الكمبيوتر", en: "Products as a grid: 2 across on phones, 4 on computers" },
    keywords: [...PRODUCTS, ...GRID],
    make: () => productsGrid(),
  },
  {
    id: "products-rail",
    purpose: { ar: "المنتجات على شريط يتحرك بالعرض", en: "Products on a rail that scrolls sideways" },
    keywords: [...PRODUCTS, ...RAIL],
    make: () => productsRail(),
  },
  {
    id: "story",
    purpose: { ar: "كلام قصير وصورة جنب بعض، مثل قصة البراند", en: "A few words and a photo side by side, such as the brand story" },
    keywords: ["story", "our story", "brand story", "image with text", "photo with text", "text and photo", "قصتنا", "قصة", "حكايتنا", "حكاية", "صورة وكلام", "صورة ونص", "صورة مع نص"],
    make: () => story(),
  },
  {
    id: "promises",
    purpose: { ar: "3 أو 4 مميزات قصيرة بأيقونات، مثل التوصيل والدعم", en: "Three or four short promises with icons, such as delivery or support" },
    keywords: [
      "promises", "features", "benefits", "why us", "why choose", "trust", "delivery", "shipping", "returns", "cash on delivery", "support",
      "مميزات", "مزايا", "ليه تختارنا", "لماذا نحن", "ليه احنا", "ثقة", "ضمان", "توصيل", "شحن", "استرجاع", "استبدال", "الدفع عند الاستلام",
    ],
    make: () => promises(),
  },
  {
    id: "steps",
    purpose: { ar: "خطوات مرقّمة (حتى 4)، مثل طريقة الطلب أو روتين استخدام", en: "Up to four numbered steps, such as how to order or a care routine" },
    keywords: ["steps", "how it works", "how to order", "process", "routine", "خطوات", "ازاي تطلب", "إزاي تطلب", "كيف تطلب", "طريقة الطلب", "مراحل", "روتين"],
    make: () => steps(),
  },
  {
    id: "newsletter",
    purpose: { ar: "عنوان وسطر ونموذج النشرة البريدية للمتجر (البائع يختار النموذج)", en: "A heading, a line and the store's newsletter form (the seller picks the form)" },
    keywords: ["newsletter", "subscribe", "subscription", "sign up", "signup", "mailing list", "email list", "نشرة", "النشرة البريدية", "اشتراك", "اشترك", "القائمة البريدية", "ايميلات"],
    make: () => newsletter(),
  },
  {
    id: "faq",
    purpose: { ar: "الأسئلة الشائعة: عنوان وأسئلة تفتح وتقفل", en: "FAQ: a title and questions that open and close" },
    keywords: ["faq", "faqs", "questions", "q&a", "أسئلة", "الأسئلة الشائعة", "أسئلة شائعة", "سؤال", "استفسارات"],
    make: () => faqPage(),
  },
  {
    id: "about",
    purpose: { ar: "من نحن: عنوان وقصة المتجر وصورة، وقيم وأرقام اختيارية", en: "About us: a title, the store's story and a photo, optional values and numbers" },
    keywords: ["about us", "about page", "who we are", "our values", "من نحن", "مين احنا", "مين إحنا", "عن المتجر", "قيمنا"],
    make: () => aboutPage(),
  },
  {
    id: "contact",
    purpose: { ar: "تواصل معنا: بيانات تواصل المتجر ونموذج التواصل (البائع يختار النموذج)", en: "Contact us: the store's contact details and contact form (the seller picks the form)" },
    keywords: ["contact", "contact us", "get in touch", "reach us", "call us", "تواصل", "تواصل معنا", "اتصل", "اتصال", "كلمنا", "راسلنا", "بيانات التواصل"],
    make: () => contactPage(),
  },
]);

// ---------------------------------------------------------------------------
// Picking
// ---------------------------------------------------------------------------

/** Lowercase, Arabic letter forms folded (أ/إ/آ → ا, ة → ه, ى → ي), marks and tatweel dropped, spaces collapsed. */
export function normalizeKitText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[ً-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

const escapeRe = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const ARABIC = /[؀-ۿ]/;

/**
 * A keyword matches at the start of a word (so "question" matches "questions").
 * An Arabic keyword may take the usual attached prefixes: و ف ب ل ك, ال, لل.
 */
function keywordPattern(keyword: string): RegExp {
  const kw = escapeRe(normalizeKitText(keyword));
  const prefix = ARABIC.test(keyword) ? "(?:[وفبلك]?(?:ال)?|لل)?" : "";
  return new RegExp(`(?:^|[^\\p{L}\\p{N}])${prefix}${kw}`, "u");
}

const PATTERNS = new Map(KIT_CATALOG.map((entry) => [entry.id, entry.keywords.map(keywordPattern)]));

/**
 * The kit entries the message asks for, best first: an entry scores one point
 * per keyword found; ties keep the catalog order. At most `max` (3), none for
 * a message that names no kit section.
 */
export function pickKitCandidates(message: string, max = MAX_KIT_CANDIDATES): KitCatalogEntry[] {
  const text = normalizeKitText(message.slice(0, 4000));
  if (!text || max <= 0) return [];
  return KIT_CATALOG.map((entry, order) => ({ entry, order, score: PATTERNS.get(entry.id)!.filter((re) => re.test(text)).length }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || a.order - b.order)
    .slice(0, Math.min(max, MAX_KIT_CANDIDATES))
    .map((x) => x.entry);
}

export function kitEntry(id: string): KitCatalogEntry | null {
  return KIT_CATALOG.find((entry) => entry.id === id) ?? null;
}

// ---------------------------------------------------------------------------
// Files and prompt lines
// ---------------------------------------------------------------------------

const files = new Map<string, string>();

/** The kit section's one-file text (composed once per process). Throws when the kit section is broken (a test composes every entry). */
export function kitFile(id: string): string {
  let file = files.get(id);
  if (file === undefined) {
    const entry = kitEntry(id);
    if (!entry) throw new Error(`Unknown kit section: ${id}`);
    file = composeSection(entry.make());
    files.set(id, file);
  }
  return file;
}

const MAX_KIT_LINE_LENGTH = 320;
const NO_ID_TYPES = new Set(["header", "paragraph"]);

/**
 * One prompt line: `id — purpose`, then the setting ids and block types the
 * model may fill with settingsJson and blocksJson (it never sees the file).
 */
export function kitPromptLine(entry: KitCatalogEntry): string {
  let tail = "";
  try {
    const { schema } = parseSectionSchema(splitSectionFile(kitFile(entry.id)).schema);
    const ids = (defs: readonly { id?: string; type: string }[]) => defs.filter((d) => d.id && !NO_ID_TYPES.has(d.type)).map((d) => d.id).join(", ");
    const settings = ids(schema.settings);
    const blocks = schema.blocks.map((b) => `${b.type} (${ids(b.settings)})`).join("; ");
    tail = `${settings ? ` | settings: ${settings}` : ""}${blocks ? ` | blocks: ${blocks}` : ""}`;
  } catch {
    // A broken kit section is never offered as a file (the engine refuses it); the line still names it.
  }
  const line = `- ${entry.id} — ${entry.purpose.en}${tail}`;
  return line.length > MAX_KIT_LINE_LENGTH ? `${line.slice(0, MAX_KIT_LINE_LENGTH - 1)}…` : line;
}
