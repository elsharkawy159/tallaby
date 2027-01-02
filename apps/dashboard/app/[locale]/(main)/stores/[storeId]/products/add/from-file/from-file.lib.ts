import { buildOptionVariants, type SheetVariant } from "@/lib/product-sheet.lib";
import slugify from "slugify";
import { cleanCell, lineOf, normalizeDigits, numberTokens, validateRow, type RowAmounts, type SheetModel, type ValidRow } from "@workspace/lib/products/file-rows";
import { paragraphsToHtml, seoDescription, seoTitle } from "../ai/ai-autofill.lib";
import { findCatchAllCategory, flattenCategoryTree, normalizeSearchText, suggestCategories, tokenize } from "../add-product.lib";
import type { CategoryOption } from "../add-product.schema";
import { cleanKeywords } from "../meta-keywords.lib";
import { BULK_PRODUCTS_PER_CREDIT, creditsForItems } from "@workspace/lib/billing/credit-costs";
import {
  BULK_LIMITS,
  type BulkCopyOutput,
  type BulkErrorCode,
  type BulkProblem,
  type BulkSource,
  type ColumnSample,
  type MappedRow,
  type PdfRowsOutput,
} from "./from-file.dto";

/** Cells, columns and rows: shared with Tallaby Chat. */
export { applyMapping, buildSheetModel, cleanCell, cleanMapping, emptyMapping, guessMapping, looksLikeProductName, mappingIsConfident, normalizeDigits, parsePriceToPiastres, parseStock, splitImageLinks, templateMapping, validateRow, type RowCheck, type SheetModel, type SheetRow, type ValidRow } from "@workspace/lib/products/file-rows";

/**
 * The pure parts of "add many products from a file" (PLAN.md AI-3). The browser
 * runs these to show the confirm screen; the server runs them again on every
 * row it receives, so nothing the browser computed is trusted. File contents
 * are text here, never formulas and never instructions.
 */

/** What the mapping call reads: each header and its first few values, cut short. */
export function columnSamples(model: SheetModel): ColumnSample[] {
  return model.headers.map((header, index) => {
    const samples: string[] = [];
    for (const { cells } of model.rows) {
      if (samples.length >= BULK_LIMITS.samplesPerColumn) break;
      const value = cells[index];
      if (value) samples.push(value.replace(/\s+/g, " ").slice(0, BULK_LIMITS.maxSampleChars));
    }
    return { index, header, samples };
  });
}

// ── Rows ────────────────────────────────────────────────────────────────────

/** Shorter than this is not a description a shopper can use, so AI writes one. */
const GOOD_DESCRIPTION_CHARS = 30;
const GOOD_NAME_CHARS = 2;

const isGoodDescription = (text: string | null) => (text?.length ?? 0) >= GOOD_DESCRIPTION_CHARS;

/** Rows with a good name and description in both languages use no AI (and no credit), and neither do flagged rows. */
export function needsAiCopy(row: ValidRow): boolean {
  if (row.flagged) return false;
  const good = (name: string | null, description: string | null) =>
    (name?.length ?? 0) >= GOOD_NAME_CHARS && isGoodDescription(description);
  return !(good(row.name.ar, row.description.ar) && good(row.name.en, row.description.en));
}

/** One credit per BULK_PRODUCTS_PER_CREDIT products that need AI copy, rounded up (F-136). */
export const estimateCredits = (rows: readonly ValidRow[]) => creditsForItems(rows.filter(needsAiCopy).length, BULK_PRODUCTS_PER_CREDIT);

export const photoCount = (row: ValidRow) => row.images.length + row.storedImages.length;

/** Would be saved as a draft even if everything goes well. The category can add more; only the server knows the categories. */
export const willBeDraft = (row: ValidRow) => photoCount(row) === 0 || row.stock === null || row.flagged || row.draft;

export type RowsSummary = {
  found: number;
  ready: ValidRow[];
  problems: { row: number; problem: BulkProblem }[];
  drafts: number;
};

/** The confirm screen's numbers. Rows the file repeats are problems here, so nothing is added twice. */
export function summarizeRows(rows: readonly MappedRow[]): RowsSummary {
  const ready: ValidRow[] = [];
  const problems: RowsSummary["problems"] = [];
  const skus = new Set<string>();
  const seen = new Set<string>();
  for (const input of rows) {
    const check = validateRow(input);
    if (!check.ok) {
      problems.push({ row: check.row, problem: check.problem });
      continue;
    }
    const row = check.value;
    const skuKey = row.sku?.toLowerCase();
    if (skuKey && skus.has(skuKey)) {
      problems.push({ row: row.row, problem: "duplicateSku" });
      continue;
    }
    const rowKey = JSON.stringify([row.name.ar, row.name.en, row.listPiastres, row.colors, row.sizes, row.options]);
    if (seen.has(rowKey)) {
      problems.push({ row: row.row, problem: "duplicateRow" });
      continue;
    }
    if (skuKey) skus.add(skuKey);
    seen.add(rowKey);
    ready.push(row);
  }
  return { found: rows.length, ready, problems, drafts: ready.filter(willBeDraft).length };
}

const COLOR_OR_SIZE_WORDS = new Set([
  "red", "blue", "green", "black", "white", "yellow", "pink", "grey", "gray", "brown", "beige", "navy", "orange", "purple", "gold", "silver", "color", "colour",
  "xs", "s", "m", "l", "xl", "xxl", "xxxl", "small", "medium", "large", "size",
  "أحمر", "احمر", "أزرق", "ازرق", "أخضر", "اخضر", "أسود", "اسود", "أبيض", "ابيض", "أصفر", "اصفر", "بني", "رمادي", "بيج", "كحلي", "وردي", "برتقالي", "بنفسجي", "ذهبي", "فضي", "لون", "اللون",
  "صغير", "وسط", "كبير", "مقاس", "المقاس",
]);

/**
 * Rows that look like one product per color or size, for a warning: nothing is
 * merged, they become separate products. Same name once color and size words and
 * bare size numbers are gone. Only a hint, so it may also catch two real products.
 */
export function countVariantLikeRows(rows: readonly ValidRow[]): number {
  const groups = new Map<string, number>();
  for (const row of rows) {
    const words = normalizeDigits(row.name.ar ?? row.name.en ?? "")
      .toLowerCase()
      .split(/[^\p{L}\p{N}]+/u)
      .filter((word) => word && !COLOR_OR_SIZE_WORDS.has(word) && !/^\d{2,3}$/.test(word));
    if (words.length === 0) continue;
    const key = words.join(" ");
    groups.set(key, (groups.get(key) ?? 0) + 1);
  }
  return [...groups.values()].filter((total) => total > 1).reduce((sum, total) => sum + total, 0);
}

const needsCredit = (row: MappedRow) => {
  const check = validateRow(row);
  return check.ok && needsAiCopy(check.value);
};

/** Rows that need no AI go first: running out of credits never holds them back. */
export function orderForRun(rows: readonly MappedRow[]): MappedRow[] {
  const free: MappedRow[] = [];
  const paid: MappedRow[] = [];
  for (const row of rows) (needsCredit(row) ? paid : free).push(row);
  return [...free, ...paid];
}

/**
 * The next rows to send: up to batchSize, never rows with and without AI copy
 * together. In orderForRun's order every batch that needs AI is then full, so its
 * rows fill whole credit groups and the run costs what estimateCredits said.
 */
export function nextRunBatch<T extends MappedRow>(pending: readonly T[]): T[] {
  const batch = pending.slice(0, BULK_LIMITS.batchSize);
  const paid = batch.map(needsCredit);
  const cut = paid.findIndex((value) => value !== paid[0]);
  return cut === -1 ? batch : batch.slice(0, cut);
}

function shortHash(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).toUpperCase();
}

/**
 * The SKU a row is saved under, which is also what makes adding idempotent: the
 * database allows one product per seller and SKU (`unique_product_seller_sku_idx`),
 * so a retry, a double click or the same file uploaded again can't make a second
 * product, with no migration. A row with its own SKU uses it. A sheet row is
 * keyed by file and row number; a PDF row by file and product, since a second
 * reading can list products in another order.
 */
export function importSku(fileKey: string, source: BulkSource, row: ValidRow): string {
  if (row.sku) return row.sku;
  const ref = source === "pdf" ? shortHash(JSON.stringify([row.name.ar, row.name.en, row.listPiastres])) : String(row.row);
  return `IMP-${fileKey.slice(0, 10).toUpperCase()}-${ref}`;
}

// ── Limits ──────────────────────────────────────────────────────────────────

/** The file-level limits, on what the browser declares (the batches are capped on their own). */
export function checkDeclaredFile(file: { fileBytes: number; totalRows: number }): Extract<BulkErrorCode, "tooLarge" | "tooManyProducts"> | null {
  if (file.fileBytes > BULK_LIMITS.maxFileBytes) return "tooLarge";
  if (file.totalRows > BULK_LIMITS.maxProducts) return "tooManyProducts";
  return null;
}

/** Page ranges (from inclusive, to exclusive) for a PDF, or null when the page count is not allowed. */
export function chunkPdfPages(totalPages: number): { from: number; to: number }[] | null {
  if (totalPages < 1 || totalPages > BULK_LIMITS.maxPdfPages) return null;
  const chunks: { from: number; to: number }[] = [];
  for (let from = 0; from < totalPages; from += BULK_LIMITS.pdfPagesPerCall) {
    chunks.push({ from, to: Math.min(totalPages, from + BULK_LIMITS.pdfPagesPerCall) });
  }
  return chunks;
}

// ── After the model ─────────────────────────────────────────────────────────

/** What the model read from a PDF is untrusted like any cell: cleaned the same, and capped. */
export function cleanPdfRows(output: PdfRowsOutput): Omit<MappedRow, "row">[] {
  const rows: Omit<MappedRow, "row">[] = [];
  for (const raw of output.rows ?? []) {
    const row: Omit<MappedRow, "row"> = {};
    for (const key of ["name", "price", "salePrice", "stock", "sku", "category", "brand", "description", "colors", "sizes"] as const) {
      const value = cleanCell(raw[key]);
      if (value) row[key] = value;
    }
    if (row.name) rows.push(row);
    if (rows.length === BULK_LIMITS.maxRowsPerPdfCall) break;
  }
  return rows;
}

export type RowCopy = {
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  bulletsAr: string[];
  bulletsEn: string[];
  keywordsAr: string[];
  keywordsEn: string[];
  categoryHint: string | null;
};

const COPY_TITLE_MAX = 120;
const COPY_DESCRIPTION_MAX = 600;
const COPY_BULLETS_MAX = 3;
const COPY_BULLET_CHARS = 160;
const COPY_HINT_CHARS = 60;

const noTags = (text: string | null | undefined) => (text ?? "").replace(/<[^>]*>/g, "");
const copyLine = (text: string | null | undefined, max: number) => lineOf(noTags(text), max);
const copyLines = (values: readonly string[] | null | undefined) =>
  (values ?? []).map((value) => copyLine(value, COPY_BULLET_CHARS)).filter(Boolean).slice(0, COPY_BULLETS_MAX);

/** The model's answer, clamped, keyed by row. Only rows that were asked about, with a title in both languages. */
export function cleanCopyOutput(output: BulkCopyOutput, askedRows: readonly number[]): Map<number, RowCopy> {
  const asked = new Set(askedRows);
  const cleaned = new Map<number, RowCopy>();
  for (const raw of output.products ?? []) {
    if (!asked.has(raw.row) || cleaned.has(raw.row)) continue;
    const titleAr = copyLine(raw.titleAr, COPY_TITLE_MAX);
    const titleEn = copyLine(raw.titleEn, COPY_TITLE_MAX);
    if (!titleAr || !titleEn) continue;
    cleaned.set(raw.row, {
      titleAr,
      titleEn,
      descriptionAr: copyLine(raw.descriptionAr, COPY_DESCRIPTION_MAX),
      descriptionEn: copyLine(raw.descriptionEn, COPY_DESCRIPTION_MAX),
      bulletsAr: copyLines(raw.bulletsAr),
      bulletsEn: copyLines(raw.bulletsEn),
      keywordsAr: cleanKeywords(raw.keywordsAr.map(noTags)),
      keywordsEn: cleanKeywords(raw.keywordsEn.map(noTags)),
      categoryHint: copyLine(raw.categoryHint, COPY_HINT_CHARS) || null,
    });
  }
  return cleaned;
}

type LocaleCopy = { title: string; description: string; bullets: string[]; keywords: string[] };
export type ProductCopy = { ar: LocaleCopy; en: LocaleCopy };

/**
 * The final copy. A name the seller wrote always stays as written, whatever the
 * model answered for it. A description wins when it is one; a short note in that
 * column ("ضمان سنة") went to the model as a fact, and what the model wrote from it
 * reads better. With no AI at all (a flagged row), the other language's text stands in.
 */
const pickDescription = (own: string | null, ai: string | undefined) => (isGoodDescription(own) ? own! : ai || own || "");

export function mergeCopy(row: ValidRow, ai: RowCopy | null): ProductCopy {
  return {
    ar: {
      title: row.name.ar ?? ai?.titleAr ?? row.name.en ?? "",
      description: pickDescription(row.description.ar, ai?.descriptionAr) || (row.description.en ?? ""),
      bullets: ai?.bulletsAr ?? [],
      keywords: ai?.keywordsAr ?? [],
    },
    en: {
      title: row.name.en ?? ai?.titleEn ?? row.name.ar ?? "",
      description: pickDescription(row.description.en, ai?.descriptionEn) || (row.description.ar ?? ""),
      bullets: ai?.bulletsEn ?? [],
      keywords: ai?.keywordsEn ?? [],
    },
  };
}

const titleWords = (text: string) => new Set(normalizeDigits(text).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));
const isSubset = (small: ReadonlySet<string>, large: ReadonlySet<string>) => small.size > 0 && [...small].every((word) => large.has(word));

/**
 * The translated title can't be checked against its source in code, but two
 * cheap signs of a title taken from another row can: it drops a number its name
 * has, or all its words are in another row's title though the names don't share
 * those words. "شيء" → "Headscarf" next to "طرحة شيفون" → "Chiffon Headscarf".
 * Calling each row alone wouldn't be simple: ten calls per batch for the same text.
 */
export function findBorrowedTitles(rows: readonly ValidRow[], copies: ReadonlyMap<number, RowCopy>): Set<number> {
  const translated = rows.flatMap((row) => {
    const copy = copies.get(row.row);
    // Both names given: nothing was translated.
    if (!copy || (row.name.ar && row.name.en)) return [];
    const title = row.name.ar ? copy.titleEn : copy.titleAr;
    const source = row.name.ar ?? row.name.en ?? "";
    return [{ row: row.row, title: titleWords(title), source: titleWords(source), numbers: numberTokens(normalizeDigits(source)), raw: normalizeDigits(title) }];
  });
  const borrowed = new Set<number>();
  for (const entry of translated) {
    if (entry.numbers.some((value) => !entry.raw.includes(value))) borrowed.add(entry.row);
    for (const other of translated) {
      if (other.row !== entry.row && isSubset(entry.title, other.title) && !isSubset(entry.source, other.source)) borrowed.add(entry.row);
    }
  }
  return borrowed;
}

// ── Categories ──────────────────────────────────────────────────────────────

/** Flat rows into the nested shape `suggestCategories` reads. */
export function nestCategories<T extends { id: string; parentId: string | null }>(rows: readonly T[]): (T & { categories: unknown[] })[] {
  const nodes = new Map(rows.map((row) => [row.id, { ...row, categories: [] as unknown[] }]));
  const roots: (T & { categories: unknown[] })[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : null;
    if (parent) parent.categories.push(node);
    else roots.push(node);
  }
  return roots;
}

const CATEGORY_CANDIDATES = 12;
const wordsOf = (text: string) => new Set(text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean));

export type CategoryPick = {
  id: string;
  /** False: the seller must check it, so the product is saved as a draft. */
  strong: boolean;
};

/**
 * A category's whole name is in what the seller or the AI said it is. "Sneakers"
 * for "sneakers" is; "Formal Shoes" for "sports shoes", "Face Makeup" for "face
 * cream", "Oils & Fluids" for "olive oil" and "Coffee Whisks" for "coffee table"
 * share a word and no more (all four live, 2026-11-04). This also drafts good ones
 * such as "Mugs & Cups" for "mug", on purpose: code can't tell those two kinds apart.
 * A one-letter word doesn't count as covered: tokens drop it, which made "T-Shirts"
 * look like a full match for "shirt" and put linen shirts live there.
 */
const nameCovered = (category: CategoryOption, given: readonly string[]) =>
  [category.name, category.nameAr].some((name) => {
    const tokens = tokenize(name);
    const hasLoneLetter = normalizeSearchText(name ?? "").split(" ").some((word) => word.length === 1);
    return tokens.length > 0 && !hasLoneLetter && tokens.every((token) => given.includes(token));
  });

/**
 * The category and how sure the code is (no list in the prompt, docs/ai.md). The
 * hint and the seller's own category name are matched first and alone: with the
 * title in the mix, a word like "men's" pulled in Men's Skincare for a shirt. Strong
 * only when one category wins outright and its whole name is in the seller's text
 * or the hint, and for the hint also the word that says what the thing is (its
 * last). A tie (Jeans under both Men and Women) is settled by the title's words but
 * stays weak, and so does a match from the title alone. No match returns null.
 */
export function matchCategory(tree: readonly CategoryOption[], row: ValidRow, copy: ProductCopy, hint: string | null): CategoryPick | null {
  const candidates = suggestCategories([...tree], { titles: [hint ?? undefined, row.category ?? undefined] }, CATEGORY_CANDIDATES);
  const top = candidates[0];
  if (!top) {
    const byTitle = suggestCategories([...tree], { titles: [copy.en.title, copy.ar.title], description: copy.en.description }, 1)[0];
    return byTitle ? { id: byTitle.category.id, strong: false } : null;
  }

  const title = wordsOf(`${copy.en.title} ${copy.ar.title}`);
  const pathHits = (path: readonly CategoryOption[]) =>
    path.filter((node) => [...wordsOf(`${node.name} ${node.nameAr ?? ""}`)].some((word) => title.has(word))).length;
  const tied = candidates.filter((candidate) => candidate.score === top.score);
  const pick = tied.reduce((best, candidate) => (pathHits(candidate.path) > pathHits(best.path) ? candidate : best), top);

  const hintTokens = tokenize(hint);
  const headWord = hintTokens[hintTokens.length - 1];
  const ownTokens = [...tokenize(pick.category.name), ...tokenize(pick.category.nameAr)];
  const fromSeller = nameCovered(pick.category, tokenize(row.category));
  const fromHint = nameCovered(pick.category, hintTokens) && headWord !== undefined && ownTokens.includes(headWord);
  return { id: pick.category.id, strong: tied.length === 1 && (fromSeller || fromHint) };
}

/** Last resort for a product that must be saved somewhere: it is a draft, and the seller is told to check it. */
export function firstLeafCategory(tree: readonly CategoryOption[]): string | null {
  const entries = flattenCategoryTree([...tree]);
  return (findCatchAllCategory(entries) ?? entries.find((entry) => entry.isLeaf))?.category.id ?? null;
}

export const categoryNames = (tree: readonly CategoryOption[]) => new Map(flattenCategoryTree([...tree]).map(({ category }) => [category.id, category.nameAr || category.name]));

// ── The product ─────────────────────────────────────────────────────────────

const pounds = (piastres: number) => piastres / 100;

const variantAmounts = ({ listPiastres, salePiastres, stock }: RowAmounts) => ({ price: pounds(salePiastres ?? listPiastres), listPrice: pounds(listPiastres), stock: stock ?? 0 });

/** What a row costs and has: from the lowest to the highest when its variants differ, as the confirm screen shows it. */
export function amountRanges(row: ValidRow): { price: [number, number]; stock: [number, number] | null } {
  const variants = row.perVariant.length > 0 ? row.perVariant : [row];
  const range = (values: number[]): [number, number] => [Math.min(...values), Math.max(...values)];
  const all = variants.map(variantAmounts);
  return { price: range(all.map((variant) => variant.price)), stock: row.stock === null ? null : range(all.map((variant) => variant.stock)) };
}

const OPTION_LABELS = {
  colors: { ar: "اللون", en: "Color", kind: "color" as const },
  sizes: { ar: "المقاس", en: "Size", kind: "size" as const },
};

export type PlainVariant = {
  title: string;
  sku: string;
  price: number;
  listPrice: number;
  stock: number;
  isDefault: boolean;
  position: number;
  option1?: string;
  option2?: string;
  localized: {
    ar: { title: string; option1?: string; option2?: string };
    en: { title: string; option1?: string; option2?: string };
    optionMeta: { kind: "color" | "size" }[];
  };
};

/**
 * Plain colors and sizes as the variant rows the product form saves. A single
 * value is no choice. The values stay as the seller wrote them in both
 * languages. The stock count is shared evenly, the first variants taking what's
 * left over, since a sheet with one row per product can't say more.
 */
export function buildPlainVariants(row: ValidRow, sku: string): { variants: (PlainVariant | SheetVariant)[]; ignored: boolean } {
  if (row.options.length > 0) {
    return { variants: buildOptionVariants(row.options, { sku, ...variantAmounts(row) }, row.perVariant.map(variantAmounts)), ignored: false };
  }
  const options = (["colors", "sizes"] as const)
    .map((key) => ({ ...OPTION_LABELS[key], values: row[key] }))
    .filter((option) => option.values.length > 1);
  if (options.length === 0) return { variants: [], ignored: false };

  const combos = options.reduce<string[][]>((all, option) => all.flatMap((combo) => option.values.map((value) => [...combo, value])), [[]]);
  if (combos.length > BULK_LIMITS.maxVariantsPerProduct) return { variants: [], ignored: true };

  const stock = row.stock ?? 0;
  const share = Math.floor(stock / combos.length);
  const extra = stock % combos.length;
  const variants = combos.map((combo, index) => {
    const title = combo.join(" / ");
    const named = (locale: "ar" | "en") => combo.map((value, i) => `${options[i]![locale]}: ${value}`);
    const en = named("en");
    const ar = named("ar");
    return {
      title,
      sku: `${sku}-${index + 1}`,
      price: pounds(row.salePiastres ?? row.listPiastres),
      listPrice: pounds(row.listPiastres),
      stock: share + (index < extra ? 1 : 0),
      isDefault: index === 0,
      position: index + 1,
      ...(en[0] ? { option1: en[0] } : {}),
      ...(en[1] ? { option2: en[1] } : {}),
      localized: {
        ar: { title, ...(ar[0] ? { option1: ar[0] } : {}), ...(ar[1] ? { option2: ar[1] } : {}) },
        en: { title, ...(en[0] ? { option1: en[0] } : {}), ...(en[1] ? { option2: en[1] } : {}) },
        optionMeta: options.map((option) => ({ kind: option.kind })),
      },
    };
  });
  return { variants, ignored: false };
}

export type ProductPayloadContext = {
  sku: string;
  categoryId: string;
  sellerCategoryId: string | null;
  sellerBrandId: string | null;
  /** Paths in the "products" bucket. */
  imagePaths: string[];
  aiWritten: boolean;
  now: string;
};

/** What `createProduct` takes, the same fields the product form sends. Money was computed in piastres. */
export function buildProductPayload(row: ValidRow, copy: ProductCopy, ctx: ProductPayloadContext) {
  const final = row.salePiastres ?? row.listPiastres;
  const discount = row.listPiastres - final;
  const { variants } = buildPlainVariants(row, ctx.sku);
  const slug = slugify(copy.en.title, { lower: true, strict: true });
  const localized = (locale: "ar" | "en") => ({
    title: copy[locale].title,
    slug,
    description: paragraphsToHtml(copy[locale].description),
    content: "",
    bulletPoints: copy[locale].bullets,
    metaTitle: row.seoTitle ?? seoTitle(copy[locale].title),
    metaDescription: row.seoDescription ?? seoDescription(copy[locale].description),
    metaKeywords: copy[locale].keywords,
  });
  return {
    addedVia: "file" as const,
    sku: ctx.sku,
    categoryId: ctx.categoryId,
    sellerCategoryId: ctx.sellerCategoryId,
    sellerBrandId: ctx.sellerBrandId,
    quantity: row.perVariant.length > 0 ? row.perVariant.reduce((total, variant) => total + (variant.stock ?? 0), 0) : (row.stock ?? 0),
    trackStock: true,
    images: ctx.imagePaths,
    price: {
      base: pounds(row.listPiastres),
      list: pounds(row.listPiastres),
      final: pounds(final),
      discountType: discount > 0 ? ("amount" as const) : null,
      discountValue: discount > 0 ? pounds(discount) : null,
      discountEndsAt: null,
    },
    condition: row.condition,
    ...(row.weightGrams ? { dimensions: { weight: row.weightGrams, weightUnit: "g" as const } } : {}),
    fulfillmentType: "seller_fulfilled",
    handlingTime: 1,
    taxClass: "standard",
    variants,
    localized: { en: localized("en"), ar: localized("ar") },
    ...(ctx.aiWritten ? { aiSource: "autofill_add" as const, aiAssistedAt: ctx.now } : {}),
  };
}
