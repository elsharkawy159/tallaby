/**
 * The ready sections of the editor agent (ROADMAP F-142g, F-146e): the AI may
 * start a new section from a Liquid library entry (`templates/kit/library`,
 * a preset of a designed kit section) instead of writing one from scratch.
 * Cheaper (no file in the output) and on brand (the kit's tested look). Header
 * and footer are not here: they are the store's shared chrome.
 *
 * The library never goes into the prompt whole (CLAUDE.md rule 20):
 * `pickKitCandidates` picks at most 3 entries whose keywords (Arabic, Egyptian
 * everyday words and English) appear in the seller's message, and only those
 * are offered that turn, as `add_library_section`. Server only: the engine
 * composes the file and the editor receives a plain `add_code_section`, so the
 * browser never loads this.
 *
 * `KIT_CATALOG` (one entry per kit section) stays for `add_kit_section`, the
 * op of older chats; it is no longer offered.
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
import { productsGrid, productsRail } from "../templates/kit/sections/products-grid";
import { promises } from "../templates/kit/sections/promises";
import { steps } from "../templates/kit/sections/steps";
import { story } from "../templates/kit/sections/story";
import { joinSectionFile, splitSectionFile, type SectionFileParts } from "../code/section-file";
import { parseSectionSchema, type SectionSchema, type StoredBlock } from "../code/section-schema";
import type { SiteLocale } from "../config/schema";
import { LIQUID_LIBRARY, libraryEntryInstance, getLibraryEntry, type LibraryEntry } from "../templates/kit/library";
import { KIT_KEYWORDS } from "../templates/kit/library/keywords";
import { SECTION_MOTION_IDS } from "../templates/kit/section-motion";
import { SECTION_STYLE_IDS } from "../templates/kit/section-style";
import { normalizeKitText, wordStartPattern } from "./kit-text";

export type KitCatalogEntry = { id: string; purpose: { ar: string; en: string }; keywords: readonly string[]; make: () => KitSection };

export const MAX_KIT_CANDIDATES = 3;

export const KIT_CATALOG: readonly KitCatalogEntry[] = Object.freeze([
  {
    id: "hero-split",
    purpose: { ar: "واجهة: الكلام في جهة وصورة طويلة في الجهة الأخرى", en: "Hero: the words on one side, a tall photo on the other" },
    keywords: KIT_KEYWORDS["hero-split"],
    make: () => heroSplit(),
  },
  {
    id: "hero-full",
    purpose: { ar: "واجهة: صورة بعرض الصفحة والكلام فوقها", en: "Hero: one edge-to-edge photo with the words over it" },
    keywords: KIT_KEYWORDS["hero-full"],
    make: () => heroFull(),
  },
  {
    id: "hero-editorial",
    purpose: { ar: "واجهة: عنوان ضخم وصورة صغيرة على الجنب، شكل مجلة", en: "Hero: oversized heading and a small framed photo, magazine style" },
    keywords: KIT_KEYWORDS["hero-editorial"],
    make: () => heroEditorial(),
  },
  {
    id: "collection-grid",
    purpose: { ar: "التصنيفات في شبكة صور، اسم كل تصنيف تحت صورته", en: "Categories as a grid of photo tiles, each name under its photo" },
    keywords: KIT_KEYWORDS["collection-grid"],
    make: () => collectionGrid(),
  },
  {
    id: "collection-rail",
    purpose: { ar: "التصنيفات في دوائر على شريط يتحرك بالعرض على الموبايل", en: "Categories as round tiles on a rail that scrolls sideways on phones" },
    keywords: KIT_KEYWORDS["collection-rail"],
    make: () => collectionRail(),
  },
  {
    id: "products-grid",
    purpose: { ar: "المنتجات في شبكة: 2 على الموبايل و4 على الكمبيوتر", en: "Products as a grid: 2 across on phones, 4 on computers" },
    keywords: KIT_KEYWORDS["products-grid"],
    make: () => productsGrid(),
  },
  {
    id: "products-rail",
    purpose: { ar: "المنتجات على شريط يتحرك بالعرض", en: "Products on a rail that scrolls sideways" },
    keywords: KIT_KEYWORDS["products-rail"],
    make: () => productsRail(),
  },
  {
    id: "story",
    purpose: { ar: "كلام قصير وصورة جنب بعض، مثل قصة البراند", en: "A few words and a photo side by side, such as the brand story" },
    keywords: KIT_KEYWORDS.story,
    make: () => story(),
  },
  {
    id: "promises",
    purpose: { ar: "3 أو 4 مميزات قصيرة بأيقونات، مثل التوصيل والدعم", en: "Three or four short promises with icons, such as delivery or support" },
    keywords: KIT_KEYWORDS.promises,
    make: () => promises(),
  },
  {
    id: "steps",
    purpose: { ar: "خطوات مرقّمة (حتى 4)، مثل طريقة الطلب أو روتين استخدام", en: "Up to four numbered steps, such as how to order or a care routine" },
    keywords: KIT_KEYWORDS.steps,
    make: () => steps(),
  },
  {
    id: "newsletter",
    purpose: { ar: "عنوان وسطر ونموذج النشرة البريدية للمتجر (البائع يختار النموذج)", en: "A heading, a line and the store's newsletter form (the seller picks the form)" },
    keywords: KIT_KEYWORDS.newsletter,
    make: () => newsletter(),
  },
  {
    id: "faq",
    purpose: { ar: "الأسئلة الشائعة: عنوان وأسئلة تفتح وتقفل", en: "FAQ: a title and questions that open and close" },
    keywords: KIT_KEYWORDS.faq,
    make: () => faqPage(),
  },
  {
    id: "about",
    purpose: { ar: "من نحن: عنوان وقصة المتجر وصورة، وقيم وأرقام اختيارية", en: "About us: a title, the store's story and a photo, optional values and numbers" },
    keywords: KIT_KEYWORDS.about,
    make: () => aboutPage(),
  },
  {
    id: "contact",
    purpose: { ar: "تواصل معنا: بيانات تواصل المتجر ونموذج التواصل (البائع يختار النموذج)", en: "Contact us: the store's contact details and contact form (the seller picks the form)" },
    keywords: KIT_KEYWORDS.contact,
    make: () => contactPage(),
  },
]);

// ---------------------------------------------------------------------------
// Picking
// ---------------------------------------------------------------------------

// One folding and word match for the AI picks and the Add panel search (`kit-text.ts`).
export { normalizeKitText };

const PATTERNS = new Map(LIQUID_LIBRARY.map((entry) => [entry.id, entry.keywords.map(wordStartPattern)]));

/**
 * The library entries the message asks for, best first: an entry scores one
 * point per keyword found; ties keep the library order. At most `max` (3),
 * none for a message that names no ready section.
 */
export function pickKitCandidates(message: string, max = MAX_KIT_CANDIDATES): LibraryEntry[] {
  const text = normalizeKitText(message.slice(0, 4000));
  if (!text || max <= 0) return [];
  return LIQUID_LIBRARY.map((entry, order) => ({ entry, order, score: PATTERNS.get(entry.id)!.filter((re) => re.test(text)).length }))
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
 * Every body section has the shared style settings; the prompt names them once (`SECTION_STYLE_PROMPT`), not on each line.
 * The shared Motion settings (F-148a, default none) are left out of the lines too: new themes set them through their level.
 */
const SHARED_IDS = new Set<string>([...SECTION_STYLE_IDS, ...SECTION_MOTION_IDS]);

/** One prompt line on the shared style settings every ready section has (`templates/kit/section-style.ts`). */
export const SECTION_STYLE_PROMPT =
  "Every ready section except heroes and popups also has section_tone (default | alt: soft surface | dark: inverted), section_space (default | none | small | medium | large: top and bottom space) and section_width (default | boxed | full); heroes have section_tone only. Leave them at default unless the seller asks.";

/**
 * One prompt line: `id — purpose`, then the setting ids and block types the
 * model may fill with settingsJson and blocksJson (it never sees the file).
 */
export function kitPromptLine(entry: KitCatalogEntry): string {
  let tail = "";
  try {
    const { schema } = parseSectionSchema(splitSectionFile(kitFile(entry.id)).schema);
    const ids = (defs: readonly { id?: string; type: string }[]) => defs.filter((d) => d.id && !NO_ID_TYPES.has(d.type) && !SHARED_IDS.has(d.id)).map((d) => d.id).join(", ");
    const settings = ids(schema.settings);
    const blocks = schema.blocks.map((b) => `${b.type} (${ids(b.settings)})`).join("; ");
    tail = `${settings ? ` | settings: ${settings}` : ""}${blocks ? ` | blocks: ${blocks}` : ""}`;
  } catch {
    // A broken kit section is never offered as a file (the engine refuses it); the line still names it.
  }
  const line = `- ${entry.id} — ${entry.purpose.en}${tail}`;
  return line.length > MAX_KIT_LINE_LENGTH ? `${line.slice(0, MAX_KIT_LINE_LENGTH - 1)}…` : line;
}

// ---------------------------------------------------------------------------
// Library entries (add_library_section)
// ---------------------------------------------------------------------------

/** What `add_library_section` inserts: the entry's file, its preset values and its `source` tag. */
export type LibraryAddition = { file: string; settings: Record<string, unknown>; blocks: StoredBlock[]; source: string };

type StoredCode = SectionFileParts & { settings?: Record<string, unknown>; blocks?: StoredBlock[] };

/**
 * A library entry as `add_library_section` inserts it (`libraryEntryInstance`:
 * the composed kit file, the preset's settings and blocks with photo slots
 * resolved for `industry`, and the `source` tag). Null for an unknown id or a
 * broken entry (a library test composes every entry).
 */
export function libraryAddition(entryId: string, opts: { defaultLocale: SiteLocale; industry?: string }): LibraryAddition | null {
  const entry = getLibraryEntry(entryId);
  if (!entry) return null;
  try {
    const instance = libraryEntryInstance(entry, { id: "agent-library", defaultLocale: opts.defaultLocale, ...(opts.industry && { industry: opts.industry }) });
    const code = instance.componentTree?.[0]?.children?.[0]?.props as StoredCode | undefined;
    if (!code || !instance.source) return null;
    return { file: joinSectionFile(code), settings: code.settings ?? {}, blocks: code.blocks ?? [], source: instance.source };
  } catch {
    return null;
  }
}

const librarySchemas = new Map<string, SectionSchema | null>();

function librarySchema(entryId: string): SectionSchema | null {
  if (!librarySchemas.has(entryId)) {
    const added = libraryAddition(entryId, { defaultLocale: "ar" });
    librarySchemas.set(entryId, added ? parseSectionSchema(splitSectionFile(added.file).schema).schema : null);
  }
  return librarySchemas.get(entryId) ?? null;
}

/**
 * One prompt line for an offered entry: `id — name`, then the setting ids and
 * block types the model may fill with settingsJson and blocksJson (it never
 * sees the file), at most `MAX_KIT_LINE_LENGTH` characters.
 */
export function libraryPromptLine(entry: LibraryEntry): string {
  const schema = librarySchema(entry.id);
  let tail = "";
  if (schema) {
    const ids = (defs: readonly { id?: string; type: string }[]) => defs.filter((d) => d.id && !NO_ID_TYPES.has(d.type) && !SHARED_IDS.has(d.id)).map((d) => d.id).join(", ");
    const settings = ids(schema.settings);
    const blocks = schema.blocks.map((b) => `${b.type} (${ids(b.settings)})`).join("; ");
    tail = `${settings ? ` | settings: ${settings}` : ""}${blocks ? ` | blocks: ${blocks}` : ""}`;
  }
  const line = `- ${entry.id} — ${entry.name.en}${tail}`;
  return line.length > MAX_KIT_LINE_LENGTH ? `${line.slice(0, MAX_KIT_LINE_LENGTH - 1)}…` : line;
}
