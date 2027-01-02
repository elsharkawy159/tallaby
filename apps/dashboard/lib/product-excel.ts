import { optionsOfVariants, variantsInSheetOrder, PRODUCT_SHEET_HEADERS, PRODUCT_SHEET_KEYS, readCondition, SHEET_CONDITIONS, SHEET_STATUS, type ProductSheetRow, type SheetLocale } from "./product-sheet.lib";

/** One product as Export reads it, with the texts of both languages. */
export type ExportProduct = {
  title: Record<SheetLocale, string>;
  description: Record<SheetLocale, string>;
  seo: { title: string; description: string };
  sku: string | null;
  category: string | null;
  brand: string | null;
  images: string[];
  status: string;
  condition: string | null;
  quantity: number;
  trackStock: boolean;
  price: number | null;
  salePrice: number | null;
  weightGrams: number | null;
  variants: { position: number | null; stock: number | null; option1: string | null; option2: string | null; option3: string | null; localized: unknown; price: number | null; salePrice: number | null }[];
};

/** One number when every variant has it, else one for each: "350, 400, 450", as the import reads it. */
const amountCell = (amounts: readonly number[]) => (new Set(amounts).size === 1 ? amounts[0]! : amounts.join(", "));

/** The price and stock cells of a product with options. A combination the product doesn't have gets the product's price and no stock. */
function variantCells(product: ExportProduct, options: ReturnType<typeof optionsOfVariants>, locale: SheetLocale) {
  const variants = variantsInSheetOrder(product.variants, options, locale).map((variant) => {
    const price = variant?.price ?? product.price ?? 0;
    const sale = (variant ? variant.salePrice : product.salePrice) ?? price;
    return { price, sale: Math.min(sale, price), stock: variant?.stock ?? 0 };
  });
  const priced = variants.every(({ price }) => price > 0);
  return {
    price: priced ? amountCell(variants.map(({ price }) => price)) : "",
    // With a sale on only some variants, the others repeat their price: the import reads that as no sale.
    salePrice: priced && variants.some(({ price, sale }) => sale < price) ? amountCell(variants.map(({ sale }) => sale)) : "",
    quantity: amountCell(variants.map(({ stock }) => stock)),
  };
}

/** Products as rows of the template, so an exported file can be edited and imported. */
export function productsToSheetRows(products: readonly ExportProduct[], locale: SheetLocale): Record<string, string | number>[] {
  return products.map((product) => {
    const options = optionsOfVariants(product.variants, locale);
    const cells =
      options.length > 0
        ? variantCells(product, options, locale)
        : {
            price: product.price ?? "",
            salePrice: product.salePrice !== null && product.price !== null && product.salePrice < product.price ? product.salePrice : "",
            quantity: product.quantity,
          };
    const condition = (readCondition(product.condition) ?? "new") as keyof typeof SHEET_CONDITIONS;
    const row: ProductSheetRow = {
      titleAr: product.title.ar,
      titleEn: product.title.en,
      price: cells.price,
      salePrice: cells.salePrice,
      // Unlimited stock (0138, F-51) has no count.
      quantity: product.trackStock ? cells.quantity : "",
      option1: options[0]?.name ?? "",
      values1: options[0]?.values.join(", ") ?? "",
      option2: options[1]?.name ?? "",
      values2: options[1]?.values.join(", ") ?? "",
      option3: options[2]?.name ?? "",
      values3: options[2]?.values.join(", ") ?? "",
      // The importer splits on `;`: links can hold commas.
      images: product.images.join(";"),
      category: product.category ?? "",
      brand: product.brand ?? "",
      descriptionAr: product.description.ar,
      descriptionEn: product.description.en,
      sku: product.sku ?? "",
      weight: product.weightGrams ?? "",
      condition: SHEET_CONDITIONS[condition][locale],
      seoTitle: product.seo.title,
      seoDescription: product.seo.description,
      status: SHEET_STATUS[product.status === "active" ? "active" : "draft"][locale],
    };
    return Object.fromEntries(PRODUCT_SHEET_KEYS.map((key) => [PRODUCT_SHEET_HEADERS[key][locale], row[key]]));
  });
}

/**
 * Builds an .xlsx client-side and hands it to the browser. SheetJS is pulled
 * in dynamically so it stays out of the products page bundle until a vendor
 * actually clicks Export or Download Template.
 */
export async function downloadXlsx(
  rows: Record<string, string | number>[],
  options: {
    fileName: string;
    sheetName?: string;
    header?: readonly string[];
  }
) {
  const XLSX = await import("xlsx");

  const worksheet = XLSX.utils.json_to_sheet(rows, {
    header: options.header ? [...options.header] : undefined,
  });
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    worksheet,
    options.sheetName ?? "Products"
  );

  const buffer = XLSX.write(workbook, { type: "array", bookType: "xlsx" });
  saveFile(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    options.fileName
  );
}

function saveFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

/** The styled template comes from the server, with the store's own categories in it. Throws when it can't. */
export async function downloadProductTemplate(storeId: string, locale: string) {
  const response = await fetch(`/api/stores/${encodeURIComponent(storeId)}/product-template?locale=${locale === "en" ? "en" : "ar"}`);
  if (!response.ok) throw new Error(`Template download failed: ${response.status}`);
  saveFile(await response.blob(), "tallaby-products-template.xlsx");
}

export const todayStamp = () => new Date().toISOString().split("T")[0];
