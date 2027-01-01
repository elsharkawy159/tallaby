import { applyMapping, guessMapping, templateMapping, type SheetModel } from "@workspace/lib/products/file-rows";
import { normalizeHeaderKey } from "@workspace/lib/products/file-rows/import-headers";
import type { FileRow } from "@workspace/chat-agent/types";

/** As many as the server takes from one file. */
export const FILE_MAX_ROWS = 2_000;
/** Enough for an answer about a product; the rest would only make the upload slower. */
const DESCRIPTION_MAX = 600;

const LINKS = ["url", "link", "producturl", "productlink", "permalink", "رابط", "الرابط", "رابطالمنتج"];

/** A sheet's rows as the server takes them, or null when it has no name and price we can tell. */
export function toFileRows(model: SheetModel): FileRow[] | null {
  const mapping = templateMapping(model.headers) ?? guessMapping(model.headers);
  if ((mapping.name ?? mapping.nameAr ?? mapping.nameEn) === null || (mapping.price ?? mapping.salePrice) === null) return null;
  const link = model.headers.findIndex((header) => LINKS.includes(normalizeHeaderKey(header).replace(/[_-]/g, "")));
  const links = new Map(model.rows.map(({ row, cells }) => [row, cells[link] ?? ""]));
  return applyMapping(model, mapping).map(({ row, name, nameAr, nameEn, description, descriptionAr, descriptionEn, price, salePrice, stock, images, colors, sizes }) => {
    const cut = (text?: string) => text?.slice(0, DESCRIPTION_MAX);
    const url = links.get(row);
    return { row, name, nameAr, nameEn, description: cut(description), descriptionAr: cut(descriptionAr), descriptionEn: cut(descriptionEn), price, salePrice, stock, images, colors, sizes, ...(url && url.length <= 2_000 && { link: url }) };
  });
}
