import { PRODUCT_SHEET_HEADERS, PRODUCT_SHEET_KEYS, type ProductSheetKey } from "./product-sheet.lib";

/**
 * Header contract for the vendor product spreadsheet.
 *
 * `bulkUploadProductsAction` reads sheets through this map, and
 * `PRODUCT_EXCEL_COLUMNS` (lib/product-excel.ts) writes them — keeping both on
 * one map is what makes Export → edit → Import round-trip. `product-excel.test.ts`
 * asserts every exported header normalizes to a key that exists here.
 */
export const normalizeHeaderKey = (key: string) =>
  String(key || "")
    .toLowerCase()
    .replace(/\s+/g, "");

/**
 * The photos in one "Images" cell: links, or the storage paths Export writes,
 * with `;` between them. Links may also sit on new lines or have a comma or a
 * space between them. Never split on dots or on every comma: links contain both.
 */
export const splitImageCell = (cell: unknown): string[] =>
  String(cell ?? "")
    .split(/[;؛\r\n]|[,،](?=\s*https?:\/\/)|\s+(?=https?:\/\/)/i)
    .map((image) => image.trim())
    .filter(Boolean);

/** Our sheet's columns whose value is kept under another name. */
const RECORD_KEYS: Partial<Record<ProductSheetKey, string>> = { price: "price.base", salePrice: "price.final", status: "isActive" };

/** Human header (normalized) → internal key. `price.*` keys nest under `price`. */
export const PRODUCT_IMPORT_HEADER_MAP: Record<string, string> = {
  // Both languages of the sheet Download Template and Export write.
  ...Object.fromEntries(
    PRODUCT_SHEET_KEYS.flatMap((key) => Object.values(PRODUCT_SHEET_HEADERS[key]).map((header) => [normalizeHeaderKey(header), RECORD_KEYS[key] ?? key])),
  ),
  seo_title: "seoTitle",
  seo_description: "seoDescription",
  // The columns before 2026-12-31; files made from the old template keep working.
  title: "title",
  name: "title",
  sku: "sku",
  description: "description",
  category: "category",
  categoryname: "category",
  brand: "brand",
  brandname: "brand",
  quantity: "quantity",
  stock: "quantity",
  base: "price.base",
  baseprice: "price.base",
  price: "price.base",
  list: "price.list",
  listprice: "price.list",
  final: "price.final",
  finalprice: "price.final",
  discounttype: "price.discountType",
  discountvalue: "price.discountValue",
  images: "images",
  imageurls: "images",
  isactive: "isActive",
  isfeatured: "isFeatured",
  condition: "condition",
  conditiondescription: "conditionDescription",
  fulfillmenttype: "fulfillmentType",
  handlingtime: "handlingTime",
  maxorderquantity: "maxOrderQuantity",
  isplatformchoice: "isPlatformChoice",
  ismostselling: "isMostSelling",
  freedelivery: "freeDelivery",
  taxclass: "taxClass",
};
