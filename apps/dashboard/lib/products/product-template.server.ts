import ExcelJS from "exceljs";
import {
  PRODUCT_SHEET_HEADERS,
  PRODUCT_SHEET_KEYS,
  SHEET_CONDITIONS,
  SHEET_STATUS,
  type ProductSheetKey,
  type ProductSheetRow,
  type SheetLocale,
} from "@/lib/product-sheet.lib";

/** The file behind "Download Template": the products sheet with one test product, then how to fill it. */

/** Rows that get the lists, checks and text format; the import itself has no such limit. */
const READY_ROWS = 1000;
const FONT = "Arial";
const COLORS = { required: "FF0F766E", other: "FF334155", options: "FFB45309", example: "FFF1F5F9", line: "FFCBD5E1", white: "FFFFFFFF", muted: "FF64748B" };

export const TEMPLATE_PHOTO = "https://www.tallaby.com/samples/cotton-tshirt.jpg?v=2";

type Text = Record<SheetLocale, string>;
type Column = { width: number; note: Text; text?: boolean };

const optionColumn = (example: Text): Column => ({
  width: 14,
  text: true,
  note: { ar: `اسم الخيار، مثل: ${example.ar}. اتركه فارغًا إذا لم يكن للمنتج خيارات.`, en: `The option's name, such as ${example.en}. Leave it empty if the product has no options.` },
});
const valuesColumn = (example: Text): Column => ({
  width: 26,
  text: true,
  note: { ar: `كل القيم في خانة واحدة وبينها فاصلة، مثل: ${example.ar}`, en: `All the values in one cell with commas between them, such as: ${example.en}` },
});

const COLUMNS: Record<ProductSheetKey, Column> = {
  titleAr: { width: 26, text: true, note: { ar: "مطلوب بلغة واحدة على الأقل.", en: "Needed in at least one language." } },
  titleEn: { width: 26, text: true, note: { ar: "مطلوب بلغة واحدة على الأقل.", en: "Needed in at least one language." } },
  // Text, or Excel turns "350,400" into the number 350400.
  price: { width: 18, text: true, note: { ar: "مطلوب. السعر قبل العرض. رقم واحد لكل الأنواع، أو سعر لكل قيمة بالترتيب: 350, 400, 450", en: "Needed. The price before any sale. One number for every variant, or one for each value in order: 350, 400, 450" } },
  salePrice: { width: 18, text: true, note: { ar: "اختياري. أقل من السعر، ويدفعه العميل بدلًا منه. رقم واحد، أو سعر لكل قيمة: 299, 350, 400", en: "Optional. Lower than the price; customers pay it instead. One number, or one for each value: 299, 350, 400" } },
  quantity: {
    width: 18,
    text: true,
    note: { ar: "الكمية لكل نوع وليست المجموع. رقم واحد لكل الأنواع، أو كمية لكل قيمة بالترتيب: 10, 5, 0", en: "For each variant, not the total. One number for every variant, or one for each value in order: 10, 5, 0" },
  },
  option1: optionColumn({ ar: "المقاس", en: "Size" }),
  values1: valuesColumn({ ar: "S, M, L", en: "S, M, L" }),
  option2: optionColumn({ ar: "اللون", en: "Color" }),
  values2: valuesColumn({ ar: "أسود، أبيض", en: "Black, White" }),
  option3: optionColumn({ ar: "الخامة", en: "Material" }),
  values3: valuesColumn({ ar: "قطن، كتان", en: "Cotton, Linen" }),
  images: { width: 34, text: true, note: { ar: "روابط تبدأ بـ https وبينها ; والأولى هي الصورة الرئيسية. بدون صورة يُحفظ المنتج كمسودة.", en: "Links that start with https, with ; between them. The first is the main photo. With no photo the product is saved as a draft." } },
  category: { width: 22, text: true, note: { ar: "اختر من فئات متجرك، أو اكتب فئة جديدة وسنضيفها.", en: "Choose one of your store's categories, or write a new one and we add it." } },
  brand: { width: 18, text: true, note: { ar: "اختياري.", en: "Optional." } },
  descriptionAr: { width: 40, text: true, note: { ar: "اختياري.", en: "Optional." } },
  descriptionEn: { width: 40, text: true, note: { ar: "اختياري.", en: "Optional." } },
  sku: { width: 18, text: true, note: { ar: "رمز لا يتكرر. اتركه فارغًا لننشئه لك. تأخذ الأنواع الرمز نفسه مع رقم: TSHIRT-01-1.", en: "A code you use once. Leave it empty and we make one. Variants get it with a number: TSHIRT-01-1." } },
  weight: { width: 14, note: { ar: "اختياري. رقم صحيح بالجرام: 250.", en: "Optional. Whole grams: 250." } },
  condition: { width: 16, note: { ar: "اختر من القائمة. الفارغ يعني جديد.", en: "Choose from the list. Empty means new." } },
  seoTitle: { width: 28, text: true, note: { ar: "اختياري. العنوان في نتائج جوجل، حتى 60 حرفًا.", en: "Optional. The title in Google results, up to 60 letters." } },
  seoDescription: { width: 40, text: true, note: { ar: "اختياري. الوصف في نتائج جوجل، حتى 160 حرفًا.", en: "Optional. The text in Google results, up to 160 letters." } },
  status: { width: 12, note: { ar: "اختر نشط أو مسودة. الفارغ يعني نشط. يحتاج المنتج إلى صورة ليُنشر.", en: "Choose Active or Draft. Empty means active. A product needs a photo to be published." } },
};

const REQUIRED: readonly ProductSheetKey[] = ["titleAr", "titleEn", "price"];

/** One complete product: 3 sizes × 2 colors. */
export const templateExample = (locale: SheetLocale): ProductSheetRow => {
  const ar = locale === "ar";
  return {
    titleAr: "تيشيرت قطن (منتج تجريبي)",
    titleEn: "Cotton T-shirt (test product)",
    price: "350, 350, 400",
    salePrice: "299, 299, 350",
    quantity: "10, 10, 5",
    option1: ar ? "المقاس" : "Size",
    values1: "S, M, L",
    option2: ar ? "اللون" : "Color",
    values2: ar ? "أسود، أبيض" : "Black, White",
    option3: "",
    values3: "",
    images: TEMPLATE_PHOTO,
    category: ar ? "تيشيرتات" : "T-shirts",
    brand: ar ? "علامتي" : "My brand",
    descriptionAr: "تيشيرت من القطن بأكمام قصيرة ورقبة دائرية، خفيف ومريح للاستخدام اليومي.",
    descriptionEn: "A cotton T-shirt with short sleeves and a round neck, light and comfortable for every day.",
    sku: "TSHIRT-TEST-01",
    weight: 200,
    condition: SHEET_CONDITIONS.new[locale],
    seoTitle: ar ? "تيشيرت قطن بأكمام قصيرة" : "Cotton T-shirt with short sleeves",
    seoDescription: ar ? "تيشيرت قطن خفيف ومريح، متوفر بثلاثة مقاسات ولونين." : "A light, comfortable cotton T-shirt in three sizes and two colors.",
    status: SHEET_STATUS.active[locale],
  };
};

const GUIDE: Record<SheetLocale, { sheet: string; guide: string; title: string; steps: string[]; column: string; how: string; required: string }> = {
  ar: {
    sheet: "المنتجات",
    guide: "طريقة الاستخدام",
    title: "كيف تملأ ملف المنتجات",
    steps: [
      "اكتب كل منتج في صف واحد في ورقة «المنتجات»، ولا تغيّر أسماء الأعمدة.",
      "لمنتج له مقاسات أو ألوان: اكتب اسم الخيار في «الخيار 1» وقيمه في «قيم الخيار 1» وبينها فاصلة. ننشئ كل الأنواع لك.",
      "المقاس: S, M, L واللون: أسود، أبيض = 6 أنواع. حتى 3 خيارات و100 نوع لكل منتج.",
      "السعر وسعر العرض والكمية: رقم واحد لكل الأنواع، أو رقم لكل قيمة بنفس ترتيبها. مع S, M, L اكتب السعر 350, 350, 400 ليكون سعر L هو 400.",
      "اترك مسافة بعد كل فاصلة بين الأرقام: 350, 400.",
      "لتغيير سعر نوع واحد أو كميته بعد الإضافة: «استيراد / تصدير» ثم «تحديث المنتجات من Excel».",
      "الصف الأول منتج تجريبي. احذفه قبل رفع ملفك.",
      "ارفع الملف من المنتجات ← استيراد / تصدير ← استيراد المنتجات. ترى كل شيء قبل إضافته.",
    ],
    column: "العمود",
    how: "ما تكتبه",
    required: "مطلوب",
  },
  en: {
    sheet: "Products",
    guide: "How to use",
    title: "How to fill in your products file",
    steps: [
      "Write each product in one row of the “Products” sheet, and don't change the column names.",
      "For a product with sizes or colors: write the option's name in “Option 1” and its values in “Values 1” with commas between them. We make every variant for you.",
      "Size: S, M, L and Color: Black, White = 6 variants. Up to 3 options and 100 variants for each product.",
      "Price, sale price and stock: one number for every variant, or one for each value in the same order. With S, M, L, write the price 350, 350, 400 to make L cost 400.",
      "Leave a space after each comma between numbers: 350, 400.",
      "To change one variant's price or stock after adding: “Import / Export”, then “Update products from Excel”.",
      "The first row is a test product. Delete it before you upload your file.",
      "Upload the file from Products → Import / Export → Import Products. You see everything before it is added.",
    ],
    column: "Column",
    how: "What to write",
    required: "Needed",
  },
};

const fill = (argb: string): ExcelJS.Fill => ({ type: "pattern", pattern: "solid", fgColor: { argb } });
const line: Partial<ExcelJS.Borders> = { bottom: { style: "thin", color: { argb: COLORS.line } }, left: { style: "thin", color: { argb: COLORS.line } }, right: { style: "thin", color: { argb: COLORS.line } } };

const headerColor = (key: ProductSheetKey) => (REQUIRED.includes(key) ? COLORS.required : /^(option|values)\d$/.test(key) ? COLORS.options : COLORS.other);

export async function buildProductTemplate(locale: SheetLocale, categories: readonly string[]): Promise<Uint8Array<ArrayBuffer>> {
  const text = GUIDE[locale];
  const rtl = locale === "ar";
  const align = rtl ? ("right" as const) : ("left" as const);
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Tallaby";

  // First, because the importers read the first sheet; its headers are the first row.
  const sheet = workbook.addWorksheet(text.sheet, { views: [{ state: "frozen", ySplit: 1, rightToLeft: rtl }] });
  sheet.columns = PRODUCT_SHEET_KEYS.map((key) => ({
    key,
    header: PRODUCT_SHEET_HEADERS[key][locale],
    width: COLUMNS[key].width,
    // As text, Excel leaves "38,39" and codes such as 0012 as they are typed.
    style: { font: { name: FONT, size: 11 }, alignment: { vertical: "middle", horizontal: align }, ...(COLUMNS[key].text ? { numFmt: "@" } : {}) },
  }));

  const header = sheet.getRow(1);
  header.height = 32;
  PRODUCT_SHEET_KEYS.forEach((key, index) => {
    const cell = header.getCell(index + 1);
    cell.style = {
      font: { name: FONT, size: 11, bold: true, color: { argb: COLORS.white } },
      fill: fill(headerColor(key)),
      alignment: { vertical: "middle", horizontal: "center", wrapText: true },
      border: line,
    };
    cell.note = { texts: [{ text: COLUMNS[key].note[locale] }] };
  });

  const example = sheet.addRow(templateExample(locale));
  example.height = 48;
  example.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = fill(COLORS.example);
    cell.border = line;
    cell.alignment = { vertical: "middle", horizontal: align, wrapText: true };
  });

  const lists = workbook.addWorksheet("Lists", { state: "veryHidden" });
  const listRange = (column: number, values: readonly string[]) => {
    values.forEach((value, i) => (lists.getCell(i + 1, column).value = value));
    const letter = lists.getColumn(column).letter;
    return `Lists!$${letter}$1:$${letter}$${values.length}`;
  };
  // exceljs has this at runtime; its types only know the cell-by-cell form, which would write 1,000 empty rows.
  const { dataValidations } = sheet as unknown as { dataValidations: { add(range: string, rule: ExcelJS.DataValidation): void } };
  const check = (key: ProductSheetKey, rule: ExcelJS.DataValidation) => {
    const letter = sheet.getColumn(key).letter;
    dataValidations.add(`${letter}2:${letter}${READY_ROWS + 1}`, { allowBlank: true, ...rule });
  };
  const note = (key: ProductSheetKey) => ({ showErrorMessage: true, errorTitle: PRODUCT_SHEET_HEADERS[key][locale], error: COLUMNS[key].note[locale] });
  check("status", { type: "list", formulae: [listRange(1, Object.values(SHEET_STATUS).map((label) => label[locale]))], ...note("status") });
  check("condition", { type: "list", formulae: [listRange(2, Object.values(SHEET_CONDITIONS).map((label) => label[locale]))], ...note("condition") });
  // A new category may be typed, so this list never refuses.
  if (categories.length > 0) check("category", { type: "list", formulae: [listRange(3, categories)], showErrorMessage: false });
  check("weight", { type: "whole", operator: "greaterThan", formulae: [0], ...note("weight") });
  check("seoTitle", { type: "textLength", operator: "lessThanOrEqual", formulae: [60], ...note("seoTitle") });
  check("seoDescription", { type: "textLength", operator: "lessThanOrEqual", formulae: [160], ...note("seoDescription") });

  const guide = workbook.addWorksheet(text.guide, { views: [{ rightToLeft: rtl, showGridLines: false }] });
  guide.columns = [{ width: 26 }, { width: 100 }, { width: 14 }];
  const write = (values: string[], style: Partial<ExcelJS.Style>) => {
    const row = guide.addRow(values);
    row.eachCell((cell) => (cell.style = { alignment: { vertical: "middle", horizontal: align, wrapText: true, readingOrder: rtl ? "rtl" : "ltr" }, ...style }));
    return row;
  };
  write([text.title], { font: { name: FONT, size: 18, bold: true, color: { argb: COLORS.required } }, alignment: { vertical: "middle", horizontal: align } }).height = 36;
  text.steps.forEach((step, index) => {
    const row = write([`${index + 1}. ${step}`], { font: { name: FONT, size: 11 } });
    guide.mergeCells(row.number, 1, row.number, 3);
    row.height = 34;
  });
  guide.addRow([]);
  write([text.column, text.how, ""], { font: { name: FONT, size: 11, bold: true, color: { argb: COLORS.white } }, fill: fill(COLORS.other), border: line });
  for (const key of PRODUCT_SHEET_KEYS) {
    const row = write([PRODUCT_SHEET_HEADERS[key][locale], COLUMNS[key].note[locale], REQUIRED.includes(key) ? text.required : ""], { font: { name: FONT, size: 11 }, border: line });
    row.getCell(1).font = { name: FONT, size: 11, bold: true, color: { argb: headerColor(key) } };
    row.height = 32;
  }

  return new Uint8Array(await workbook.xlsx.writeBuffer());
}
