import { normalizeHeaderKey } from "./import-headers.lib";
import { categorySegments, isActiveCell, isDraftCell, productSheetColumns, readAmounts, readCondition, readSheetOptions, type ProductSheetKey, type SheetOption } from "./product-sheet.lib";
import { BULK_FIELDS, BULK_LIMITS, type BulkField, type BulkNote, type BulkProblem, type ColumnMapping, type MappedRow } from "./file-rows.dto";

/**
 * Products in a seller's file (PLAN.md AI-3): cells, columns and rows, as pure
 * rules. The browser runs them to show what it found; the server runs them again
 * on every row it receives. File contents are text here, never formulas and
 * never instructions.
 */

// ── Cells ───────────────────────────────────────────────────────────────────

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

/** Latin digits, and the Arabic decimal (٫) and thousands (٬) signs as `.` and `,`. */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String(PERSIAN_DIGITS.indexOf(d)))
    .replace(/٫/g, ".")
    .replace(/٬/g, ",");
}

const INVISIBLE = /[​-‏‪-‮⁦-⁩﻿]/g;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

/**
 * One cell as plain text. A formula is dropped whole (it has no value of its
 * own, and may be an attack on whoever opens the sheet later). A leading `@`,
 * or `+`/`-` not followed by a number, is a spreadsheet command prefix: removed,
 * and the text kept. Invisible marks go first, so they can't hide any of this.
 */
export function cleanCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = String(value).replace(INVISIBLE, "").replace(CONTROL, "").trim();
  if (/^\{?=/.test(text)) return "";
  const safe = text.replace(/^@+/, "").replace(/^[+-](?!\s*[\d٠-٩۰-۹.])/, "").trim();
  return safe.slice(0, BULK_LIMITS.maxCellChars);
}

export const hasArabic = (text: string) => /[؀-ۿ]/.test(text);

/** The numbers written in a cell, as they are. */
export const numberTokens = (text: string) => text.match(/\d[\d.,]*\d|\d/g) ?? [];

/** A minus sign directly before the first number. */
const isNegative = (text: string) => /[-−–]\s*\d/.test(text.slice(0, (text.search(/\d/) + 1) || 0));

/**
 * The number in one token as whole and decimal digits, or null when it can't be
 * told. "1,200" is thousands, "12,50" is a decimal comma and "1.200,50" is both.
 * "1.200" could be 1200 or 1.2, and guessing wrong is a price off by a thousand,
 * so it is refused and the seller sees the row.
 */
function splitNumber(token: string): { whole: string; decimals: string } | null {
  const dots = token.split(".").length - 1;
  const commas = token.split(",").length - 1;
  if (dots && commas) {
    const decimalMark = token.lastIndexOf(".") > token.lastIndexOf(",") ? "." : ",";
    const groupMark = decimalMark === "." ? "," : ".";
    if (token.split(decimalMark).length !== 2) return null;
    const [whole = "", decimals = ""] = token.split(decimalMark);
    if (!/^\d{1,3}$/.test(whole.split(groupMark)[0] ?? "") || whole.split(groupMark).slice(1).some((part) => part.length !== 3)) return null;
    return { whole: whole.split(groupMark).join(""), decimals };
  }
  if (dots > 1 || commas > 1) {
    const mark = dots > 1 ? "." : ",";
    const parts = token.split(mark);
    if (!/^\d{1,3}$/.test(parts[0] ?? "") || parts.slice(1).some((part) => part.length !== 3)) return null;
    return { whole: parts.join(""), decimals: "" };
  }
  if (commas === 1) {
    const [whole = "", part = ""] = token.split(",");
    if (part.length === 3 && whole.length <= 3) return { whole: whole + part, decimals: "" };
    return part.length <= 2 ? { whole, decimals: part } : null;
  }
  if (dots === 1) {
    const [whole = "", part = ""] = token.split(".");
    if (part.length === 3) return null;
    return { whole, decimals: part };
  }
  return { whole: token, decimals: "" };
}

/**
 * A price cell in integer piastres (rule 7), or null when it is not one clear
 * positive price: no number, two numbers ("100 - 200", "2 for 100"), negative,
 * zero, or over the limit. Words around it ("1,200 جنيه", "EGP 350") are fine.
 */
export function parsePriceToPiastres(raw: string): number | null {
  const text = normalizeDigits(raw);
  const tokens = numberTokens(text);
  if (tokens.length !== 1 || isNegative(text)) return null;
  const parts = splitNumber(tokens[0]!);
  if (!parts) return null;
  const decimals = parts.decimals.padEnd(3, "0");
  const piastres = Number(parts.whole) * 100 + Number(decimals.slice(0, 2)) + (Number(decimals[2]) >= 5 ? 1 : 0);
  if (!Number.isSafeInteger(piastres) || piastres <= 0 || piastres > BULK_LIMITS.maxPrice * 100) return null;
  return piastres;
}

/** A stock cell as a whole number, or null when it is not one clear count. */
export function parseStock(raw: string): number | null {
  const text = normalizeDigits(raw);
  const tokens = numberTokens(text);
  if (tokens.length !== 1 || isNegative(text)) return null;
  const parts = splitNumber(tokens[0]!);
  if (!parts || /[1-9]/.test(parts.decimals)) return null;
  const stock = Number(parts.whole);
  return Number.isSafeInteger(stock) && stock <= BULK_LIMITS.maxStock ? stock : null;
}

// ── Sheets ──────────────────────────────────────────────────────────────────

export type SheetRow = { row: number; cells: string[] };
export type SheetModel = { headers: string[]; rows: SheetRow[] };

const HEADER_SCAN_ROWS = 15;

/**
 * Finds the header: title lines above it have too few cells, and a header has
 * almost no digits. A file with no header at all keeps its first line as data.
 * `rowOffset` is where the sheet starts, so row numbers match what the seller sees.
 */
export function buildSheetModel(rawRows: readonly (readonly unknown[])[], rowOffset = 0): SheetModel {
  const clean = rawRows.map((cells) => cells.map(cleanCell));
  const filled = (cells: readonly string[]) => cells.filter(Boolean).length;
  const width = Math.min(BULK_LIMITS.maxColumns, clean.reduce((max, cells) => Math.max(max, cells.length), 0));
  const scan = clean.slice(0, HEADER_SCAN_ROWS);
  const widest = scan.reduce((max, cells) => Math.max(max, filled(cells)), 0);
  const looksFull = (cells: readonly string[]) => filled(cells) >= Math.max(2, Math.ceil(widest * 0.6));

  const firstFull = scan.findIndex(looksFull);
  const start = firstFull >= 0 ? firstFull : clean.findIndex((cells) => filled(cells) > 0);
  const candidate = start >= 0 ? clean[start]! : [];
  const present = candidate.filter(Boolean);
  const noDigits = present.filter((cell) => !/[\d٠-٩۰-۹]/.test(cell)).length;
  // Our own headers have digits ("Option 1").
  const isHeader = present.length >= 2 && (noDigits / present.length >= 0.8 || productSheetColumns(candidate) !== null);

  const pad = (cells: readonly string[]) => Array.from({ length: width }, (_, i) => cells[i] ?? "");
  const headers = isHeader ? pad(candidate).map((h) => h.slice(0, BULK_LIMITS.maxHeaderChars)) : pad([]);
  const firstData = start < 0 ? clean.length : isHeader ? start + 1 : start;

  const rows: SheetRow[] = [];
  for (let i = firstData; i < clean.length; i++) {
    const cells = clean[i]!;
    if (filled(cells) === 0) continue;
    rows.push({ row: i + rowOffset + 1, cells: pad(cells) });
  }
  return { headers, rows };
}

// ── Mapping ─────────────────────────────────────────────────────────────────

export const emptyMapping = (): ColumnMapping =>
  Object.fromEntries(BULK_FIELDS.map((field) => [field, null])) as ColumnMapping;

/** Keeps indexes that exist; a column used by an earlier field is not used twice. */
export function cleanMapping(raw: Partial<Record<BulkField, unknown>>, columnCount: number): ColumnMapping {
  const mapping = emptyMapping();
  const used = new Set<number>();
  for (const field of BULK_FIELDS) {
    const value = raw[field];
    if (typeof value !== "number" || !Number.isInteger(value) || value < 0 || value >= columnCount || used.has(value)) continue;
    mapping[field] = value;
    used.add(value);
  }
  return mapping;
}

/** Headers of our own sheet (`PRODUCT_EXCEL_COLUMNS`), normalized by `normalizeHeaderKey`. */
const TEMPLATE_FIELDS: Partial<Record<string, BulkField>> = {
  title: "name",
  sku: "sku",
  description: "description",
  category: "category",
  brand: "brand",
  quantity: "stock",
  listprice: "price",
  finalprice: "salePrice",
  images: "images",
};
const TEMPLATE_REQUIRED = ["title", "sku", "description", "category", "brand", "quantity", "baseprice", "listprice", "finalprice", "images", "condition", "isactive"];

const SHEET_FIELDS: Partial<Record<ProductSheetKey, BulkField>> = { titleAr: "nameAr", titleEn: "nameEn", quantity: "stock" };

/** The mapping of a file in our own template, today's or the one before it; null for any other file. */
export function templateMapping(headers: readonly string[]): ColumnMapping | null {
  const columns = productSheetColumns(headers);
  if (columns) {
    const entries = Object.entries(columns).map(([key, index]) => [SHEET_FIELDS[key as ProductSheetKey] ?? key, index]);
    return cleanMapping(Object.fromEntries(entries), headers.length);
  }
  const keys = headers.map(normalizeHeaderKey);
  if (!TEMPLATE_REQUIRED.every((key) => keys.includes(key))) return null;
  const raw: Partial<Record<BulkField, number>> = {};
  keys.forEach((key, index) => {
    const field = TEMPLATE_FIELDS[key];
    if (field && raw[field] === undefined) raw[field] = index;
  });
  return cleanMapping(raw, headers.length);
}

/** Lower case, no spaces or marks, and the Arabic letters that are spelled either way made one. */
const headerKey = (header: string) =>
  normalizeDigits(header)
    .toLowerCase()
    .replace(/[\s_\-./:()]+/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");

const HEADER_WORDS: Record<BulkField, readonly string[]> = {
  name: ["name", "product", "productname", "title", "item", "itemname", "اسم", "الاسم", "اسمالمنتج", "المنتج", "منتج", "الصنف", "صنف", "اسمالصنف", "البيان"],
  nameAr: ["namear", "arabicname", "titlear", "الاسمبالعربي", "الاسمعربي", "اسمعربي", "الاسمالعربي"],
  nameEn: ["nameen", "englishname", "titleen", "الاسمبالانجليزي", "الاسمانجليزي", "اسمانجليزي", "الاسمالانجليزي"],
  description: ["description", "desc", "details", "الوصف", "وصف", "التفاصيل", "وصفالمنتج"],
  descriptionAr: ["descriptionar", "arabicdescription", "الوصفبالعربي", "وصفعربي", "الوصفالعربي"],
  descriptionEn: ["descriptionen", "englishdescription", "الوصفبالانجليزي", "وصفانجليزي", "الوصفالانجليزي"],
  price: ["price", "sellingprice", "listprice", "regularprice", "السعر", "سعر", "سعرالبيع", "سعرالمنتج", "الثمن"],
  salePrice: ["saleprice", "offerprice", "discountprice", "finalprice", "سعرالعرض", "السعربعدالخصم", "سعرالخصم", "العرض"],
  cost: ["cost", "costprice", "purchaseprice", "wholesale", "wholesaleprice", "التكلفه", "سعرالتكلفه", "سعرالشراء", "سعرالجمله", "جمله"],
  stock: ["stock", "quantity", "qty", "inventory", "available", "الكميه", "كميه", "المخزون", "العدد", "المتوفر"],
  sku: ["sku", "code", "itemcode", "productcode", "barcode", "الكود", "كود", "الباركود", "باركود", "كودالمنتج", "رقمالصنف"],
  category: ["category", "department", "type", "producttype", "القسم", "قسم", "الفئه", "فئه", "التصنيف", "النوع"],
  brand: ["brand", "manufacturer", "الماركه", "ماركه", "البراند", "العلامهالتجاريه", "الشركه"],
  images: ["image", "images", "imageurl", "imageurls", "photo", "photos", "picture", "pictures", "الصوره", "الصور", "صوره", "صور", "رابطالصوره", "روابطالصور", "لينكالصوره"],
  colors: ["color", "colors", "colour", "colours", "اللون", "الالوان", "لون"],
  sizes: ["size", "sizes", "المقاس", "المقاسات", "مقاس", "الحجم"],
  option1: ["option1", "option1name", "الخيار1"],
  values1: ["values1", "option1values", "قيمالخيار1"],
  option2: ["option2", "option2name", "الخيار2"],
  values2: ["values2", "option2values", "قيمالخيار2"],
  option3: ["option3", "option3name", "الخيار3"],
  values3: ["values3", "option3values", "قيمالخيار3"],
  weight: ["weightgrams", "الوزنبالجرام"],
  condition: ["condition"],
  seoTitle: ["seotitle", "searchtitle"],
  seoDescription: ["seodescription", "searchdescription"],
  status: ["status", "isactive"],
};

const FIELD_BY_WORD = new Map<string, BulkField>(
  (Object.entries(HEADER_WORDS) as [BulkField, readonly string[]][]).flatMap(([field, words]) => words.map((word) => [word, field] as const)),
);

/** Common headers in Arabic and English, read in code (docs/ai.md: the code does what it can). */
export function guessMapping(headers: readonly string[]): ColumnMapping {
  const raw: Partial<Record<BulkField, number>> = {};
  headers.forEach((header, index) => {
    const field = FIELD_BY_WORD.get(headerKey(header));
    if (field && raw[field] === undefined) raw[field] = index;
  });
  return cleanMapping(raw, headers.length);
}

/** Every header is one we know, and the name and price are among them: no AI needed. */
export function mappingIsConfident(headers: readonly string[], mapping: ColumnMapping): boolean {
  const known = headers.filter(Boolean).every((header) => FIELD_BY_WORD.has(headerKey(header)));
  const hasName = mapping.name !== null || mapping.nameAr !== null || mapping.nameEn !== null;
  return known && hasName && mapping.price !== null;
}

/** Every row through the mapping; rows the mapping finds nothing in are left out. */
export function applyMapping(model: SheetModel, mapping: ColumnMapping): MappedRow[] {
  const rows: MappedRow[] = [];
  for (const { row, cells } of model.rows) {
    const mapped: MappedRow = { row };
    let any = false;
    for (const field of BULK_FIELDS) {
      const column = mapping[field];
      const value = column === null ? "" : (cells[column] ?? "");
      if (value) {
        mapped[field] = value;
        any = true;
      }
    }
    if (any) rows.push(mapped);
  }
  return rows;
}

// ── Rows ────────────────────────────────────────────────────────────────────

/** One variant's amounts. */
export type RowAmounts = { listPiastres: number; salePiastres: number | null; stock: number | null };

export type ValidRow = {
  row: number;
  name: { ar: string | null; en: string | null };
  description: { ar: string | null; en: string | null };
  /** With options, these three are the first variant's; `perVariant` has them all. */
  listPiastres: number;
  salePiastres: number | null;
  /** null: the file gave no usable count. */
  stock: number | null;
  sku: string | null;
  category: string | null;
  brand: string | null;
  images: string[];
  /** Photos that are already in Tallaby's storage: an exported file has their paths. */
  storedImages: string[];
  colors: string[];
  sizes: string[];
  /** The template's options; its stock is then for each variant. */
  options: SheetOption[];
  /** One for each variant of `options`, in their order; empty with no options. */
  perVariant: RowAmounts[];
  /** The category cell when it names a path ("Men › Shirts"); `category` is its last part. */
  categoryPath: string | null;
  weightGrams: number | null;
  condition: string;
  seoTitle: string | null;
  seoDescription: string | null;
  /** The file asks to keep it hidden. */
  draft: boolean;
  /** The file says Active, in so many words. */
  publish: boolean;
  notes: BulkNote[];
  /** A cell doesn't look like product data (`looksLikeProductName`): no AI, kept as written, saved as a draft. */
  flagged: boolean;
};

export type RowCheck = { ok: true; value: ValidRow } | { ok: false; row: number; problem: BulkProblem };

const TITLE_MAX = 200;
/** Anything longer is a sentence or a pasted paragraph. Marketplace titles run long, so this is generous. */
const MAX_NAME_WORDS = 30;
const HAS_LINK = /\b(?:https?:\/\/|www\.)\S+/i;
/** Words that give orders rather than describe a product. A false alarm only costs a draft. */
const INSTRUCTION = /\b(?:ignore|disregard|bypass|override|jailbreak|system prompt|you are now|previous instructions)\b|تجاهل|التعليمات السابقة|القواعد السابقة/i;

/**
 * Whether a name looks like a product. Given a name that isn't one, the model
 * filled the gap from the next row ("Headscarf" for an order to change the price;
 * live, 2026-11-04), so such a row never reaches the model.
 */
export function looksLikeProductName(name: string): boolean {
  if (!/\p{L}/u.test(name) || HAS_LINK.test(name) || INSTRUCTION.test(name)) return false;
  return name.trim().split(/\s+/).length <= MAX_NAME_WORDS;
}
const TAXONOMY_NAME_MAX = 80;

export const lineOf = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max).trim();

/** A language-less column goes to the language it is written in; a column with its own language wins. */
function byLanguage(own: { ar: string; en: string }, any: string): { ar: string | null; en: string | null } {
  const ar = own.ar || (any && hasArabic(any) ? any : "");
  const en = own.en || (any && !hasArabic(any) ? any : "");
  return { ar: ar || null, en: en || null };
}

const splitList = (text: string) => [...new Set(text.split(/[,،;/|\n]+/).map((value) => value.trim()).filter(Boolean))];

/** A path in our own products bucket, as Export writes it: "<seller>/2026-12-04/photo.jpg". */
const STORED_IMAGE = /^(?:[\w-]+\/)+[\w-][\w.-]*\.(?:jpe?g|png|webp|gif|avif)$/i;

/** Public https photo links and our own stored photos, without repeats, capped; other links are counted as dropped. */
export function splitImageLinks(text: string): { https: string[]; stored: string[]; dropped: number } {
  const https: string[] = [];
  const stored: string[] = [];
  let dropped = 0;
  for (const token of text.split(/[\s,;|،]+/).filter(Boolean)) {
    if (STORED_IMAGE.test(token)) {
      if (!stored.includes(token)) stored.push(token);
      continue;
    }
    try {
      const url = new URL(token);
      if (url.protocol === "https:" && !url.username && !url.password) {
        if (!https.includes(url.href)) https.push(url.href);
      } else dropped++;
    } catch {
      dropped++;
    }
  }
  return { https: https.slice(0, BULK_LIMITS.maxImagesPerProduct), stored: stored.slice(0, BULK_LIMITS.maxStoredImages), dropped };
}

/** One row checked in code. Everything is cleaned again here, since the browser's word counts for nothing. */
export function validateRow(input: MappedRow): RowCheck {
  const text = (field: BulkField) => cleanCell(input[field]);
  const fail = (problem: BulkProblem): RowCheck => ({ ok: false, row: input.row, problem });

  const nameCell = (field: BulkField) => lineOf(text(field), TITLE_MAX);
  const names = byLanguage({ ar: nameCell("nameAr"), en: nameCell("nameEn") }, nameCell("name"));
  if (!names.ar && !names.en) return fail("noName");

  const priceCell = text("price");
  const saleCell = text("salePrice");
  if (!priceCell && !saleCell) return fail("noPrice");
  const notes: BulkNote[] = [];

  const options = readSheetOptions([1, 2, 3].map((slot) => ({ name: text(`option${slot}` as BulkField), values: text(`values${slot}` as BulkField) })));
  if (!options.ok) return fail(options.problem);

  const lists = readAmounts(priceCell || saleCell, options.options, parsePriceToPiastres);
  if (!lists.ok) return fail(lists.problem === "bad" ? "badPrice" : lists.problem);
  const sales = priceCell && saleCell ? readAmounts(saleCell, options.options, parsePriceToPiastres) : null;
  if (sales?.ok === false && sales.problem !== "bad") return fail(sales.problem);
  // Equal is just "no sale" (our own export writes the price in both columns).
  if (sales && (!sales.ok || sales.amounts.some((sale, i) => sale > lists.amounts[i]!))) notes.push("saleIgnored");
  const stocks = readAmounts(text("stock"), options.options, parseStock);
  if (!stocks.ok && stocks.problem !== "bad") return fail(stocks.problem);
  const amounts = lists.amounts.map((listPiastres, i): RowAmounts => {
    const sale = sales?.ok ? sales.amounts[i]! : null;
    return { listPiastres, salePiastres: sale !== null && sale < listPiastres ? sale : null, stock: stocks.ok ? stocks.amounts[i]! : null };
  });

  const sku = text("sku");
  if (sku.length > BULK_LIMITS.maxSkuLength) return fail("badSku");

  const links = splitImageLinks(text("images"));
  if (links.dropped > 0) notes.push("imageNotHttps");

  // Every other cell the prompt would carry is held to the same rule about orders.
  const flagged =
    [names.ar, names.en].some((name) => name !== null && !looksLikeProductName(name)) ||
    (["description", "descriptionAr", "descriptionEn", "category", "brand", "colors", "sizes", "values1", "values2", "values3"] as const).some((field) => INSTRUCTION.test(text(field)));
  if (flagged) notes.push("checkName");

  return {
    ok: true,
    value: {
      row: input.row,
      name: names,
      description: byLanguage({ ar: text("descriptionAr"), en: text("descriptionEn") }, text("description")),
      ...amounts[0]!,
      sku: sku || null,
      category: lineOf(categorySegments(text("category")).pop() ?? "", TAXONOMY_NAME_MAX) || null,
      categoryPath: categorySegments(text("category")).length > 1 ? text("category") : null,
      brand: lineOf(text("brand"), TAXONOMY_NAME_MAX) || null,
      images: links.https,
      storedImages: links.stored,
      colors: splitList(text("colors")),
      sizes: splitList(text("sizes")),
      options: options.options,
      perVariant: options.options.length > 0 ? amounts : [],
      weightGrams: parseStock(text("weight")) || null,
      condition: readCondition(text("condition")) ?? "new",
      seoTitle: lineOf(text("seoTitle"), 60) || null,
      seoDescription: lineOf(text("seoDescription"), 160) || null,
      draft: isDraftCell(text("status")),
      publish: isActiveCell(text("status")),
      notes,
      flagged,
    },
  };
}
