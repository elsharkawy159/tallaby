/**
 * Importing leads from Excel or CSV (ROADMAP.md F-202d): the rules without the file and the
 * database. The browser reads the file with them and the server checks every row again with
 * the same ones. Pure, safe on the client. A reason never repeats what the cell says.
 */
import type { InviteIndustry } from "../invites/invites.lib";
import { INVITE_LINKS_MAX } from "../invites/invites.lib";
import { leadFields, phoneKey, phoneText, searchWords, type LeadFields, type LeadFilter, type LeadRow, type PhoneCountry } from "./leads.lib";

export const IMPORT_MAX_ROWS = 5000;
/** How far down an Excel sheet is read, with its empty rows. */
export const READ_ROWS = 20_000;
export const IMPORT_MAX_BYTES = 5 * 1024 * 1024;
/** Rows in one request. */
export const IMPORT_BATCH = 200;
/** And their size: a server action takes 1 MB. */
export const IMPORT_BATCH_BYTES = 600_000;
/** More leads than this don't fit one export. */
export const EXPORT_MAX = 20_000;

/** What a column can be. No follow-up day: a lead with one is never deleted, so a file could keep its leads for ever. */
export const LEAD_FIELDS = ["businessName", "contactName", "phone", "email", "industry", "city", "website", "socialLinks", "source", "score", "note"] as const;
export type LeadField = (typeof LEAD_FIELDS)[number];
/** The column of each field, counted from 0. */
export type ColumnMapping = Partial<Record<LeadField, number>>;

/** A row as it travels: its number in the file, and the text of the chosen columns. */
export type ImportRow = { row: number; cells: Partial<Record<LeadField, string>> };
export type WrongReason = "missing" | "unreadable" | "too_long";
export type WrongCell = { field: LeadField; reason: WrongReason };
/** `left`: extras that couldn't be read. The lead comes in without them. */
export type ReadRow = { lead: LeadFields; left: LeadField[] } | { wrong: WrongCell[] };

export const ROW_RESULTS = ["new", "duplicate_in_file", "is_lead", "is_merchant", "wrong"] as const;
export type RowOutcome = (typeof ROW_RESULTS)[number];
export type RowResult = {
  row: number;
  result: RowOutcome;
  /** Of a new one: its phone is also a merchant's (ruling L-3). */
  phoneOfMerchant?: boolean;
  left?: LeadField[];
  /** Of a duplicate: the row that came first, when it is known. */
  sameAs?: number;
  wrong?: WrongCell[];
};
export type ImportCounts = Record<RowOutcome, number> & { phoneOfMerchant: number };
/** One file that was imported. Without `finishedAt` it stopped half-way: what is in stays. */
export type LeadImport = { id: string; fileName: string; rows: number; counts: ImportCounts; by: string | null; startedAt: string; finishedAt: string | null };

/** A lead in an admin's export. */
export type LeadExportRow = Pick<LeadRow, "businessName" | "contactName" | "phone" | "email" | "industry" | "city" | "score" | "status" | "nextFollowUp" | "lastContactedAt" | "createdAt"> & {
  website: string | null;
  socialLinks: string[];
  source: string | null;
  note: string | null;
  owner: string | null;
  team: string | null;
};
export type ExportFilter = Omit<LeadFilter, "page" | "sort">;

export const noCounts = (): ImportCounts => ({ new: 0, duplicate_in_file: 0, is_lead: 0, is_merchant: 0, wrong: 0, phoneOfMerchant: 0 });
export function countResults(results: Pick<RowResult, "result" | "phoneOfMerchant">[]): ImportCounts {
  const counts = noCounts();
  for (const { result, phoneOfMerchant } of results) {
    counts[result] += 1;
    if (phoneOfMerchant) counts.phoneOfMerchant += 1;
  }
  return counts;
}

/* -------------------------------------------------------------- the file */

export type SheetKind = "excel" | "csv" | "unsupported" | "not_its_name";

/** What the file is, by its name and its first bytes, which must say the same. */
export function sheetKind(name: string, bytes: Uint8Array): SheetKind {
  const extension = /\.(xlsx|xls|csv)$/i.exec(name)?.[1]?.toLowerCase();
  if (!extension) return "unsupported";
  const starts = (...first: number[]) => first.every((byte, at) => bytes[at] === byte);
  const isZip = starts(0x50, 0x4b);
  const isOldExcel = starts(0xd0, 0xcf, 0x11, 0xe0);
  if (extension === "xlsx") return isZip ? "excel" : "not_its_name";
  if (extension === "xls") return isOldExcel || isZip ? "excel" : "not_its_name";
  // Text holds no zero byte, except Excel's "Unicode text", which starts with its mark.
  const isText = starts(0xff, 0xfe) || starts(0xfe, 0xff) || !bytes.subarray(0, 4096).includes(0);
  return isZip || isOldExcel || starts(0x25, 0x50, 0x44, 0x46) || !isText ? "not_its_name" : "csv";
}

/** Rows of raw text, with everything as it stands in the file. */
function splitCsv(text: string, separator: string, limit = Infinity): string[][] {
  const rows: string[][] = [];
  let cells: string[] = [];
  let at = 0;
  while (at < text.length && rows.length < limit) {
    let cell = "";
    // `="010…"` is how a zero is kept from Excel.
    const quote = text.startsWith('="', at) ? at + 1 : at;
    if (text[quote] === '"') {
      at = quote + 1;
      for (;;) {
        const end = text.indexOf('"', at);
        cell += text.slice(at, end < 0 ? text.length : end);
        at = end < 0 ? text.length : end + 1;
        if (text[at] !== '"') break;
        cell += '"';
        at += 1;
      }
    }
    const start = at;
    while (at < text.length && text[at] !== separator && text[at] !== "\n" && text[at] !== "\r") at += 1;
    cells.push(cell + text.slice(start, at));
    if (text[at] === separator) {
      at += 1;
      if (at < text.length) continue;
      cells.push("");
    }
    if (text[at] === "\r" && text[at + 1] === "\n") at += 1;
    at += 1;
    rows.push(cells);
    cells = [];
  }
  if (cells.length) rows.push(cells);
  return rows;
}

/**
 * A CSV with commas, semicolons or tabs, as raw text: `1.01E+09` must stay that text, or a
 * phone that lost its digits would look like a whole one.
 */
export function parseCsv(text: string): string[][] {
  const body = text.replace(/^\uFEFF/, "");
  const said = /^sep=([,;\t])\r?\n/i.exec(body);
  if (said) return splitCsv(body.slice(said[0].length), said[1]!);
  const fits = (separator: string) => {
    const widths = splitCsv(body, separator, 50).map((cells) => cells.length);
    const usual = Math.max(0, ...widths.map((width) => (width > 1 ? widths.filter((other) => other === width).length : 0)));
    return { separator, usual, first: widths[0] ?? 0 };
  };
  const [best] = [",", ";", "\t"].map(fits).sort((a, b) => b.usual - a.usual || b.first - a.first);
  return splitCsv(body, best!.separator);
}

/* ----------------------------------------------------------- the columns */

/** The names a column of this field has, the usual ones first. Arabic in any spelling. */
const NAMES: Record<LeadField, readonly string[]> = {
  email: ["email", "e-mail", "email address", "mail", "gmail", "البريد الإلكتروني", "البريد", "بريد", "الإيميل", "ايميل", "إيميل", "الميل"],
  phone: ["phone", "phone number", "mobile", "mobile number", "whatsapp", "whatsapp number", "telephone", "tel", "cell", "contact number", "number", "رقم الهاتف", "الهاتف", "هاتف", "رقم الموبايل", "الموبايل", "موبايل", "رقم الواتساب", "الواتساب", "واتساب", "واتس", "رقم التليفون", "التليفون", "تليفون", "الجوال", "جوال", "رقم التواصل", "المحمول", "رقم المحمول", "الرقم"],
  website: ["website", "web site", "web", "site", "url", "domain", "store link", "link", "الموقع الإلكتروني", "الموقع", "موقع", "رابط المتجر", "رابط الموقع", "الرابط", "لينك"],
  socialLinks: ["social", "social links", "social media", "instagram", "facebook", "facebook page", "tiktok", "page", "فيسبوك", "فيس بوك", "فيس", "إنستجرام", "انستجرام", "انستقرام", "انستا", "تيك توك", "السوشيال", "السوشيال ميديا", "التواصل الاجتماعي", "الصفحة", "البيدج"],
  industry: ["industry", "category", "niche", "sector", "business type", "type", "field", "المجال", "مجال", "النشاط", "نوع النشاط", "مجال النشاط", "التصنيف", "القسم", "الفئة", "القطاع", "التخصص"],
  city: ["city", "governorate", "town", "location", "area", "region", "المدينة", "مدينة", "المحافظة", "محافظة", "المنطقة", "المكان"],
  source: ["source", "lead source", "origin", "المصدر", "مصدر", "مصدر العميل"],
  score: ["score", "rating", "lead score", "priority", "التقييم", "تقييم", "الدرجة", "النقاط", "الأولوية"],
  note: ["note", "notes", "comment", "comments", "remarks", "description", "ملاحظات", "ملاحظة", "الملاحظات", "تعليق", "تعليقات", "الوصف"],
  contactName: ["contact", "contact name", "contact person", "owner", "owner name", "full name", "person", "اسم المسؤول", "اسم المسئول", "المسؤول", "المسئول", "اسم العميل", "العميل", "اسم صاحب المتجر", "صاحب المتجر", "المالك", "اسم المالك", "جهة الاتصال", "الشخص المسؤول", "الاسم بالكامل"],
  businessName: ["business name", "business", "store name", "store", "shop name", "shop", "company", "company name", "brand", "brand name", "merchant", "اسم المتجر", "المتجر", "متجر", "اسم النشاط التجاري", "اسم المحل", "المحل", "محل", "اسم الشركة", "الشركة", "شركة", "اسم البراند", "البراند", "العلامة التجارية", "اسم الصفحة"],
};
const PLAIN_NAMES = ["name", "title", "الاسم", "اسم"];
/** In this order: "Company phone" is a phone. */
const FIELD_ORDER = Object.keys(NAMES) as LeadField[];
const folded = (names: readonly string[]) => new Set(names.map((name) => searchWords(name)));
const FOLDED = Object.fromEntries(FIELD_ORDER.map((field) => [field, folded(NAMES[field])])) as Record<LeadField, Set<string>>;
const PLAIN = folded(PLAIN_NAMES);
/** Only when it is the whole name: "Number of orders" is no phone. */
const GENERAL = folded(["number", "type", "page", "link", "field", "area", "site", "web", "person", "الرقم", "الصفحة", "الرابط", "المكان"]);

/** The field of each column by its name, in Arabic or English. A plain "Name" is the business, unless that has its own column. */
export function guessColumns(headers: string[]): ColumnMapping {
  const names = headers.map((header) => searchWords(header));
  const mapping: ColumnMapping = {};
  const used = new Set<number>();
  const take = (field: LeadField, fits: (name: string) => boolean) => {
    if (mapping[field] !== undefined) return;
    const at = names.findIndex((name, index) => name !== "" && !used.has(index) && fits(name));
    if (at < 0) return;
    mapping[field] = at;
    used.add(at);
  };
  for (const field of FIELD_ORDER) take(field, (name) => FOLDED[field].has(name));
  for (const field of FIELD_ORDER) take(field, (name) => [...FOLDED[field]].some((known) => !GENERAL.has(known) && ` ${name} `.includes(` ${known} `)));
  take(mapping.businessName === undefined ? "businessName" : "contactName", (name) => PLAIN.has(name));
  return mapping;
}

export type SheetRow = { row: number; cells: string[] };
const looksLikeContact = (cell: string) => phoneKey(cell) !== null || /\S@\S+\.\S/.test(cell);

/** Which of the first rows has the names of the columns: a file can have a title above them. Null: it starts with data. */
export function findHeader(rows: SheetRow[]): number | null {
  let best: { at: number; known: number } | null = null;
  for (const [at, { cells }] of rows.slice(0, 10).entries()) {
    // From here on there are leads.
    if (cells.some(looksLikeContact)) break;
    const known = Object.keys(guessColumns(cells)).length;
    if (known > (best?.known ?? 0)) best = { at, known };
  }
  return best && best.at;
}

/* -------------------------------------------------------------- one row */

/** The two names of each industry, English and Arabic. */
export const INDUSTRY_LABELS: Record<InviteIndustry, { en: string; ar: string }> = {
  fashion: { en: "Fashion", ar: "أزياء وملابس" },
  "shoes-bags": { en: "Shoes & bags", ar: "أحذية وحقائب" },
  electronics: { en: "Electronics", ar: "إلكترونيات" },
  "mobile-accessories": { en: "Phone accessories", ar: "إكسسوارات الهواتف" },
  beauty: { en: "Beauty & cosmetics", ar: "تجميل ومستحضرات" },
  home: { en: "Home & furniture", ar: "منزل وأثاث" },
  kitchen: { en: "Kitchen & appliances", ar: "مطبخ وأجهزة منزلية" },
  food: { en: "Food & groceries", ar: "أغذية وبقالة" },
  sweets: { en: "Sweets & coffee", ar: "حلويات وقهوة" },
  kids: { en: "Kids & toys", ar: "أطفال وألعاب" },
  sports: { en: "Sports & fitness", ar: "رياضة ولياقة" },
  jewelry: { en: "Accessories & jewelry", ar: "إكسسوارات ومجوهرات" },
  books: { en: "Books & stationery", ar: "كتب وأدوات مكتبية" },
  health: { en: "Health & pharmacy", ar: "صحة وصيدلية" },
  pets: { en: "Pets", ar: "حيوانات أليفة" },
  auto: { en: "Car accessories", ar: "إكسسوارات سيارات" },
  handmade: { en: "Handmade & gifts", ar: "أعمال يدوية وهدايا" },
  "digital-products": { en: "Digital products", ar: "منتجات رقمية" },
};
/** What else people write for one. */
const ALSO: Record<InviteIndustry, readonly string[]> = {
  fashion: ["clothes", "clothing", "apparel", "ملابس", "أزياء", "موضة"],
  "shoes-bags": ["shoes", "bags", "أحذية", "حقائب", "شنط", "أحذية وشنط", "جزم"],
  electronics: ["electronic", "computers", "أجهزة إلكترونية", "كمبيوتر"],
  "mobile-accessories": ["mobiles", "mobile", "phones", "mobile accessories", "موبايلات", "موبايل", "هواتف", "إكسسوارات موبايل"],
  beauty: ["cosmetics", "makeup", "skin care", "skincare", "perfumes", "تجميل", "مكياج", "عناية بالبشرة", "عطور"],
  home: ["furniture", "home decor", "decor", "أثاث", "ديكور", "مفروشات", "موبيليا"],
  kitchen: ["appliances", "home appliances", "مطبخ", "أجهزة منزلية", "أدوات منزلية"],
  food: ["groceries", "grocery", "supermarket", "restaurant", "أغذية", "بقالة", "سوبر ماركت", "مطعم", "مطاعم", "مأكولات"],
  sweets: ["coffee", "cafe", "bakery", "chocolate", "حلويات", "قهوة", "كافيه", "مخبوزات", "شوكولاتة"],
  kids: ["toys", "children", "baby", "أطفال", "ألعاب", "ملابس أطفال", "لعب أطفال"],
  sports: ["sport", "fitness", "gym", "رياضة", "لياقة", "أدوات رياضية"],
  jewelry: ["accessories", "jewellery", "watches", "إكسسوارات", "مجوهرات", "ساعات", "ذهب", "فضة"],
  books: ["stationery", "library", "كتب", "مكتبة", "أدوات مكتبية"],
  health: ["pharmacy", "medical", "صيدلية", "صحة", "مستلزمات طبية"],
  pets: ["pet shop", "pet supplies", "حيوانات"],
  auto: ["cars", "car", "auto parts", "automotive", "سيارات", "قطع غيار"],
  handmade: ["gifts", "crafts", "هاند ميد", "هدايا", "يدوي", "هاند ميد وهدايا"],
  "digital-products": ["digital", "software", "courses", "رقمي", "كورسات"],
};
const INDUSTRY_WORDS = new Map((Object.keys(INDUSTRY_LABELS) as InviteIndustry[]).flatMap((id) => [id, INDUSTRY_LABELS[id].en, INDUSTRY_LABELS[id].ar, ...ALSO[id]].map((name) => [searchWords(name), id] as const)));
export const readIndustry = (text: string): InviteIndustry | null => INDUSTRY_WORDS.get(searchWords(text)) ?? null;

/** A cell longer than any field is only known to be too long. */
const CELL_MAX = 2100;
const textOf = (cell: unknown) => (typeof cell === "string" || typeof cell === "number" ? String(cell).trim().slice(0, CELL_MAX) : "");

/** The text of the chosen columns. */
export function pickCells(cells: unknown[], mapping: ColumnMapping): ImportRow["cells"] {
  return Object.fromEntries(LEAD_FIELDS.flatMap((field) => {
    const text = mapping[field] === undefined ? "" : textOf(cells[mapping[field]]);
    return text ? [[field, text]] : [];
  }));
}

const isEmptyValue = (value: unknown) => value === null || (Array.isArray(value) && value.length === 0);

/** What Excel writes in a cell whose formula failed: #N/A, #NAME?, #DIV/0!; and ##### for a date that can't be. */
const CELL_ERROR = /^#(?:N\/A|[A-Z_]+[?!]|DIV\/0!|#+)$/;

/** A lead of some cells, or what is wrong with them. Names, phone, email and too long texts refuse the row; any other field that can't be read is left out. */
export function readCells(cells: ImportRow["cells"], country: PhoneCountry = "20"): ReadRow {
  const wrong: WrongCell[] = [];
  const left: LeadField[] = [];
  const text = (field: LeadField) => textOf(cells[field]);
  const read = <F extends LeadField>(field: F, value: unknown): LeadFields[F] => {
    const answer = leadFields.shape[field].safeParse(value);
    if (answer.success) return answer.data as LeadFields[F];
    wrong.push({ field, reason: field === "email" || field === "phone" ? "unreadable" : "too_long" });
    return null as LeadFields[F];
  };
  /** An extra: read, or empty and named in `left`. */
  const extra = <F extends LeadField>(field: F, value: unknown, empty: LeadFields[F]): LeadFields[F] => {
    if (!text(field)) return empty;
    const answer = leadFields.shape[field].safeParse(value);
    if (answer.success && !isEmptyValue(answer.data)) return answer.data as LeadFields[F];
    left.push(field);
    return empty;
  };
  const line = (field: "businessName" | "contactName" | "city" | "source" | "note") => {
    const isError = CELL_ERROR.test(text(field));
    if (isError) left.push(field);
    return read(field, isError ? "" : text(field));
  };

  const names = { businessName: line("businessName"), contactName: line("contactName") };
  if (!names.businessName && !names.contactName && !wrong.length) wrong.push({ field: "businessName", reason: "missing" });
  const typedPhone = text("phone");
  const key = typedPhone ? phoneKey(typedPhone, country) : null;
  if (typedPhone && !key) wrong.push({ field: "phone", reason: "unreadable" });
  const email = read("email", text("email"));
  if (!typedPhone && !text("email")) wrong.push({ field: "phone", reason: "missing" });
  const lead: LeadFields = {
    ...names,
    phone: key ? { text: phoneText(key), key } : null,
    email,
    industry: extra("industry", readIndustry(text("industry")), null),
    city: line("city"),
    website: extra("website", text("website"), null),
    socialLinks: extra("socialLinks", text("socialLinks").split(/[\s,;،|]+/).filter(Boolean).slice(0, INVITE_LINKS_MAX + 1), []),
    source: line("source"),
    score: extra("score", scoreOf(text("score")), null),
    note: line("note"),
    nextFollowUp: null,
  };
  return wrong.length ? { wrong } : { lead, left };
}

/** "90", "٩٠" and "90.0"; anything else is no score. */
function scoreOf(text: string): number | undefined {
  const digits = text.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) & 0xf));
  return /^\d{1,3}(?:\.0+)?$/.test(digits) ? Number(digits) : undefined;
}

export const readRow = (cells: unknown[], mapping: ColumnMapping, country?: PhoneCountry): ReadRow => readCells(pickCells(cells, mapping), country);

/* ---------------------------------------------------------- the whole file */

export type RowKeys = { phoneKey: string | null; emailKey: string | null };
export const keysOf = (read: ReadRow): RowKeys | null => ("lead" in read ? { phoneKey: read.lead.phone?.key ?? null, emailKey: read.lead.email?.key ?? null } : null);

/** Rows with the phone or email of an earlier one that comes in. One that was refused takes nothing. */
export function settleDuplicates<T extends RowResult & { keys: RowKeys | null }>(rows: T[]): T[] {
  const taken = new Map<string, number>();
  return rows.map((row) => {
    if (row.result !== "new" || !row.keys) return row;
    const own = [row.keys.phoneKey && `p${row.keys.phoneKey}`, row.keys.emailKey && `e${row.keys.emailKey}`].filter((key) => typeof key === "string");
    const first = own.map((key) => taken.get(key)).find((found) => found !== undefined);
    if (first !== undefined) return { ...row, result: "duplicate_in_file", sameAs: first, phoneOfMerchant: undefined, left: undefined };
    for (const key of own) taken.set(key, row.row);
    return row;
  });
}

/** The file in requests: 200 rows each, or fewer when their texts are long. The same rows always give the same batches. */
export function batchesOf(rows: ImportRow[]): ImportRow[][] {
  const size = new TextEncoder();
  const batches: ImportRow[][] = [];
  let bytes = 0;
  for (const row of rows) {
    const own = size.encode(JSON.stringify(row)).length + 1;
    const last = batches.at(-1);
    if (!last || last.length >= IMPORT_BATCH || bytes + own > IMPORT_BATCH_BYTES) {
      batches.push([row]);
      bytes = own;
    } else {
      last.push(row);
      bytes += own;
    }
  }
  return batches;
}
