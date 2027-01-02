/**
 * The product sheet, one row per product: the columns of Download Template and
 * Export, and the options written in a row ("Size" + "Small, Medium, Large").
 * Pure, and shared by both importers, so a file means the same in each.
 */

export type SheetLocale = "ar" | "en";

/** Key → its header per language. The import accepts both, whatever the dashboard's language is. */
export const PRODUCT_SHEET_HEADERS = {
  titleAr: { ar: "الاسم بالعربية", en: "Name (Arabic)" },
  titleEn: { ar: "الاسم بالإنجليزية", en: "Name (English)" },
  price: { ar: "السعر", en: "Price" },
  salePrice: { ar: "سعر العرض", en: "Sale price" },
  quantity: { ar: "الكمية لكل نوع", en: "Stock per variant" },
  option1: { ar: "الخيار 1", en: "Option 1" },
  values1: { ar: "قيم الخيار 1", en: "Values 1" },
  option2: { ar: "الخيار 2", en: "Option 2" },
  values2: { ar: "قيم الخيار 2", en: "Values 2" },
  option3: { ar: "الخيار 3", en: "Option 3" },
  values3: { ar: "قيم الخيار 3", en: "Values 3" },
  images: { ar: "روابط الصور", en: "Photo links" },
  category: { ar: "الفئة", en: "Category" },
  brand: { ar: "العلامة التجارية", en: "Brand" },
  descriptionAr: { ar: "الوصف بالعربية", en: "Description (Arabic)" },
  descriptionEn: { ar: "الوصف بالإنجليزية", en: "Description (English)" },
  sku: { ar: "رمز المنتج (SKU)", en: "SKU" },
  weight: { ar: "الوزن بالجرام", en: "Weight (grams)" },
  condition: { ar: "حالة المنتج", en: "Condition" },
  seoTitle: { ar: "عنوان صفحة البحث", en: "Search title" },
  seoDescription: { ar: "وصف صفحة البحث", en: "Search description" },
  status: { ar: "النشر", en: "Status" },
} as const satisfies Record<string, Record<SheetLocale, string>>;

export type ProductSheetKey = keyof typeof PRODUCT_SHEET_HEADERS;
export const PRODUCT_SHEET_KEYS = Object.keys(PRODUCT_SHEET_HEADERS) as ProductSheetKey[];
export type ProductSheetRow = Record<ProductSheetKey, string | number>;

export const sheetHeaders = (locale: SheetLocale) => PRODUCT_SHEET_KEYS.map((key) => PRODUCT_SHEET_HEADERS[key][locale]);

const squash = (header: string) => String(header ?? "").toLowerCase().replace(/\s+/g, "");
const KEY_BY_HEADER = new Map(
  PRODUCT_SHEET_KEYS.flatMap((key) => Object.values(PRODUCT_SHEET_HEADERS[key]).map((header) => [squash(header), key] as const)),
);

/** What only our own sheet has together; the rest of its columns may be deleted. */
const SHEET_MARKERS: readonly ProductSheetKey[] = ["price", "quantity", "option1", "values1"];

/** Column index per key when the headers are our sheet's; null for any other file. */
export function productSheetColumns(headers: readonly string[]): Partial<Record<ProductSheetKey, number>> | null {
  const columns: Partial<Record<ProductSheetKey, number>> = {};
  headers.forEach((header, index) => {
    const key = KEY_BY_HEADER.get(squash(header));
    if (key && columns[key] === undefined) columns[key] = index;
  });
  const isOurs = SHEET_MARKERS.every((key) => columns[key] !== undefined) && (columns.titleAr !== undefined || columns.titleEn !== undefined);
  return isOurs ? columns : null;
}

// ── Cells with a fixed list of values ───────────────────────────────────────

export const SHEET_STATUS = { active: { ar: "نشط", en: "Active" }, draft: { ar: "مسودة", en: "Draft" } } as const;

/** Only a clear "no" keeps a product hidden; an empty cell publishes it, as it always did. */
export const isDraftCell = (cell: unknown) => /^(draft|false|no|hidden|inactive|مسودة|مسوده|لا|مخفي|غير نشط)$/i.test(String(cell ?? "").trim());

/** A clear "yes", and not just an empty cell: it also publishes a product we would hold back to have its category checked. */
export const isActiveCell = (cell: unknown) => /^(active|true|yes|published|visible|نشط|منشور|نعم|ظاهر)$/i.test(String(cell ?? "").trim());

export const SHEET_CONDITIONS = {
  new: { ar: "جديد", en: "New" },
  renewed: { ar: "مجدد", en: "Renewed" },
  refurbished: { ar: "مجدد من المصنع", en: "Refurbished" },
  used_like_new: { ar: "مستعمل كالجديد", en: "Used, like new" },
  used_very_good: { ar: "مستعمل بحالة ممتازة", en: "Used, very good" },
  used_good: { ar: "مستعمل بحالة جيدة", en: "Used, good" },
  used_acceptable: { ar: "مستعمل بحالة مقبولة", en: "Used, acceptable" },
} as const;

/** The stored value for a condition in either language or as stored; "new" when empty; null when unknown. */
export function readCondition(cell: unknown): string | null {
  const text = String(cell ?? "").trim().toLowerCase();
  if (!text) return "new";
  const found = Object.entries(SHEET_CONDITIONS).find(([value, labels]) => value === text || labels.ar === text || labels.en.toLowerCase() === text);
  return found?.[0] ?? null;
}

// ── Options ─────────────────────────────────────────────────────────────────

export const SHEET_OPTION_SLOTS = [1, 2, 3] as const;
export const MAX_SHEET_VARIANTS = 100;
const MAX_OPTION_NAME = 50;
const MAX_VARIANT_TITLE = 255;

export type SheetOption = { name: string; values: string[] };
export type SheetOptionProblem = "optionNoName" | "optionNoValues" | "optionTooLong" | "tooManyVariants";
export type SheetOptionsResult = { ok: true; options: SheetOption[] } | { ok: false; problem: SheetOptionProblem };

const oneLine = (value: unknown) => String(value ?? "").replace(/\s+/g, " ").trim();
const sameText = (text: string) => text.toLowerCase();

/** "Small, Medium، Large" → its values: trimmed, with no blanks and no repeats. */
export function splitOptionValues(cell: unknown): string[] {
  const values = new Map<string, string>();
  for (const part of String(cell ?? "").split(/[,،;؛\r\n]/)) {
    const value = oneLine(part);
    if (value && !values.has(sameText(value))) values.set(sameText(value), value);
  }
  return [...values.values()];
}

export const variantCount = (options: readonly SheetOption[]) =>
  options.length === 0 ? 0 : options.reduce((total, option) => total * option.values.length, 1);

/**
 * The options of one row, from its (name, values) cells. Empty pairs are skipped.
 * A name written again ("Size" in Option 1 and in Option 2) carries on the same option.
 */
export function readSheetOptions(pairs: readonly { name: unknown; values: unknown }[]): SheetOptionsResult {
  const options: SheetOption[] = [];
  for (const pair of pairs) {
    const name = oneLine(pair.name).replace(/\s*:+$/, "");
    const values = splitOptionValues(pair.values);
    if (!name && values.length === 0) continue;
    if (!name) return { ok: false, problem: "optionNoName" };
    if (values.length === 0) return { ok: false, problem: "optionNoValues" };
    if (name.length > MAX_OPTION_NAME) return { ok: false, problem: "optionTooLong" };
    const same = options.find((option) => sameText(option.name) === sameText(name));
    if (same) same.values = splitOptionValues([...same.values, ...values].join("\n"));
    else options.push({ name, values });
  }
  if (variantCount(options) > MAX_SHEET_VARIANTS) return { ok: false, problem: "tooManyVariants" };
  const longest = options.reduce((total, option) => total + Math.max(...option.values.map((value) => value.length)) + 3, 0);
  return longest > MAX_VARIANT_TITLE ? { ok: false, problem: "optionTooLong" } : { ok: true, options };
}

/** Every combination of the options' values, in the order of the variants. */
export const optionCombos = (options: readonly SheetOption[]): string[][] =>
  options.length === 0 ? [] : options.reduce<string[][]>((all, option) => all.flatMap((combo) => option.values.map((value) => [...combo, value])), [[]]);

// ── An amount for each value ────────────────────────────────────────────────

export type AmountProblem = "amountCount" | "amountUnclear";
/** `bad`: one amount, and not a clear one. */
export type AmountsResult = { ok: true; amounts: number[] } | { ok: false; problem: AmountProblem | "bad" };

/** What can only be between two amounts; a comma alone may also be inside one ("1,200"). */
const BETWEEN_AMOUNTS = /[;؛،|/\r\n]|,(?=\s)|(?<=\s),/;

function amountParts(cell: string, separator: RegExp | string): string[] {
  const parts = cell.split(separator).map((part) => part.trim());
  while (parts.length > 0 && !parts[0]) parts.shift();
  while (parts.length > 0 && !parts.at(-1)) parts.pop();
  return parts;
}

/** One amount per variant, from one per variant or one per value of an option (the first option with that many values). */
function spreadAmounts(amounts: readonly number[], options: readonly SheetOption[]): number[] | null {
  const total = variantCount(options);
  if (amounts.length === total) return [...amounts];
  const slot = options.findIndex((option) => option.values.length === amounts.length);
  if (slot === -1) return null;
  const stride = variantCount(options.slice(slot + 1)) || 1;
  return Array.from({ length: total }, (_, index) => amounts[Math.floor(index / stride) % amounts.length]!);
}

/**
 * A price or stock cell of a product, as one amount per variant (one in all with
 * no options). "350" is for every variant. "350, 400, 450" is one for each value,
 * in the order of the values. "350,400" with two values could also be the number
 * 350400: refused, since a wrong guess is a price off by a thousand.
 */
export function readAmounts(cell: string, options: readonly SheetOption[], parse: (text: string) => number | null): AmountsResult {
  const readList = (parts: readonly string[]): AmountsResult => {
    const amounts = parts.map(parse);
    if (!amounts.every((amount) => amount !== null)) return { ok: false, problem: "amountUnclear" };
    const spread = spreadAmounts(amounts, options);
    return spread ? { ok: true, amounts: spread } : { ok: false, problem: "amountCount" };
  };
  const one = (amount: number): AmountsResult => ({ ok: true, amounts: Array.from({ length: variantCount(options) || 1 }, () => amount) });

  if (options.length > 0) {
    const parts = amountParts(cell, BETWEEN_AMOUNTS);
    if (parts.length > 1) return readList(parts);
    const tight = amountParts(cell, ",");
    if (tight.length > 1) {
      const list = readList(tight);
      const whole = parse(cell);
      if (whole === null) return list;
      return list.ok ? { ok: false, problem: "amountUnclear" } : one(whole);
    }
  }
  const amount = parse(cell);
  return amount === null ? { ok: false, problem: "bad" } : one(amount);
}

type OptionKind = "color" | "size" | "weight" | "material" | "style" | "custom";

/** The product form's own option types, and the words sellers use for them. */
const OPTION_KINDS: { kind: OptionKind; ar: string; en: string; words: readonly string[] }[] = [
  { kind: "color", ar: "اللون", en: "Color", words: ["color", "colors", "colour", "colours", "اللون", "لون", "الألوان", "الالوان", "ألوان", "الوان"] },
  { kind: "size", ar: "المقاس", en: "Size", words: ["size", "sizes", "المقاس", "مقاس", "المقاسات", "مقاسات", "الحجم", "حجم"] },
  { kind: "weight", ar: "الوزن", en: "Weight", words: ["weight", "الوزن", "وزن"] },
  { kind: "material", ar: "الخامة", en: "Material", words: ["material", "الخامة", "الخامه", "خامة", "خامه"] },
  { kind: "style", ar: "التصميم", en: "Style", words: ["style", "التصميم", "تصميم"] },
];

/** The seller's own word stays in its language; a known one is translated for the other. */
function optionLabels({ name }: SheetOption): { kind: OptionKind; ar: string; en: string } {
  const known = OPTION_KINDS.find((entry) => entry.words.includes(sameText(name)));
  if (!known) return { kind: "custom", ar: name, en: name };
  return /[؀-ۿ]/.test(name) ? { kind: known.kind, ar: name, en: known.en } : { kind: known.kind, ar: known.ar, en: name };
}

type VariantText = { title: string; option1?: string; option2?: string; option3?: string };
export type SheetVariant = VariantText & {
  sku: string;
  price: number;
  listPrice: number;
  stock: number;
  isDefault: boolean;
  position: number;
  localized: { ar: VariantText; en: VariantText; optionMeta: { kind: OptionKind }[] };
};

export type VariantAmounts = { price: number; listPrice: number; stock: number };

/**
 * Every combination of a row's options, as the variant rows the product form
 * saves. Each one gets its own amounts when `perVariant` has them, else the row's
 * price and stock (stock is per variant, not shared), and the product's SKU with
 * its number.
 */
export function buildOptionVariants(
  options: readonly SheetOption[],
  row: { sku: string } & VariantAmounts,
  perVariant: readonly VariantAmounts[] = [],
): SheetVariant[] {
  if (options.length === 0) return [];
  const labels = options.map(optionLabels);
  return optionCombos(options).map((combo, index) => {
    const { price, listPrice, stock } = perVariant[index] ?? row;
    const text = (locale: SheetLocale): VariantText => ({
      title: combo.join(" / "),
      ...Object.fromEntries(combo.map((value, i) => [`option${i + 1}`, `${labels[i]![locale]}: ${value}`])),
    });
    return {
      ...text("en"),
      sku: `${row.sku}-${index + 1}`,
      price,
      listPrice,
      stock,
      isDefault: index === 0,
      position: index + 1,
      localized: { ar: text("ar"), en: text("en"), optionMeta: labels.map(({ kind }) => ({ kind })) },
    };
  });
}

type SavedVariant = { position?: number | null; option1?: string | null; option2?: string | null; option3?: string | null; localized?: unknown };

/** What a saved variant picks of each option, in the option's own place. */
function picksOfVariant(variant: SavedVariant, locale: SheetLocale): ({ name: string; value: string } | null)[] {
  const localized = (variant.localized as Partial<Record<SheetLocale, Partial<VariantText>>> | null)?.[locale];
  return SHEET_OPTION_SLOTS.map((slot) => {
    const match = oneLine(localized?.[`option${slot}`] || variant[`option${slot}`]).match(/^(.+?):\s*(.+)$/);
    // A comma inside a value would read back as two values.
    const value = match?.[2]!.replace(/[,،;؛]/g, " ").replace(/\s+/g, " ").trim();
    return match && value ? { name: match[1]!.trim(), value } : null;
  });
}

/** Saved variants back to (name, values) pairs for the export: each option's values in the order they appear. */
export function optionsOfVariants(variants: readonly SavedVariant[], locale: SheetLocale): SheetOption[] {
  const options: SheetOption[] = [];
  for (const variant of [...variants].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))) {
    picksOfVariant(variant, locale).forEach((pick, index) => {
      if (!pick) return;
      const option = (options[index] ??= { name: pick.name, values: [] });
      if (!option.values.includes(pick.value)) option.values.push(pick.value);
    });
  }
  return options.filter(Boolean);
}

/** The saved variant of each combination the import would make from `options`; undefined for one the product doesn't have. */
export function variantsInSheetOrder<T extends SavedVariant>(variants: readonly T[], options: readonly SheetOption[], locale: SheetLocale): (T | undefined)[] {
  const key = (values: readonly string[]) => JSON.stringify(values);
  const byPicks = new Map(variants.map((variant) => [key(picksOfVariant(variant, locale).flatMap((pick) => pick?.value ?? [])), variant] as const));
  return optionCombos(options).map((combo) => byPicks.get(key(combo)));
}

// ── Categories ──────────────────────────────────────────────────────────────

type StoreCategory = { name: string; nameAr: string | null; path?: { name: string; nameAr: string | null }[] };

/** "Men › Shirts" (as the template's list writes it) → ["Men", "Shirts"]. */
export const categorySegments = (cell: unknown) => String(cell ?? "").split(/[›>]/).map(oneLine).filter(Boolean);

/**
 * The store category a cell names, in either language: by its whole path when
 * the cell has one, else by its name, a main category before a sub-category.
 */
export function matchStoreCategory<T extends StoreCategory>(categories: readonly T[], cell: unknown): T | null {
  const segments = categorySegments(cell).map(sameText);
  const own = segments.pop();
  if (!own) return null;
  const isNamed = (node: { name: string; nameAr: string | null }, name: string) =>
    [node.name, node.nameAr].some((label) => label !== null && sameText(oneLine(label)) === name);
  const named = categories.filter((category) => isNamed(category, own));
  if (segments.length > 0) {
    return named.find(({ path = [] }) => path.length === segments.length && path.every((node, i) => isNamed(node, segments[i]!))) ?? null;
  }
  return named.find((category) => !category.path?.length) ?? named[0] ?? null;
}
