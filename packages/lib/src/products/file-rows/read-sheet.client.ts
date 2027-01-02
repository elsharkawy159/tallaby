"use client";

import { BULK_LIMITS } from "./file-rows.dto";
import { buildSheetModel, type SheetModel } from "./file-rows.lib";

/**
 * Reads a sheet in the browser, never on a server: SheetJS 0.18.5 has unpatched
 * advisories for crafted files, and here a bad file can only hurt its own tab.
 */

export const SHEET_EXTENSIONS = [".xlsx", ".xls", ".csv", ".tsv"] as const;

export class FileReadError extends Error {
  constructor(readonly code: "tooLarge" | "tooManyProducts" | "pdfTooLong" | "invalid" | "empty" | "unsupported") {
    super(code);
    this.name = "FileReadError";
  }
}

/** A CSV or text file from an Arabic Windows is often not UTF-8. */
export function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    return new TextDecoder("windows-1256").decode(buffer);
  }
}

/** A number shown as "1,200" is read as 1200, so its comma is never taken for one between two prices. */
function dropThousandsMarks(sheet: Record<string, unknown>): void {
  for (const cell of Object.values(sheet) as ({ t?: string; w?: string } | undefined)[]) {
    if (cell?.t === "n" && cell.w && /^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(cell.w)) cell.w = cell.w.replace(/,/g, "");
  }
}

export type ReadSheet = { model: SheetModel; sheetCount: number; sheetName: string };

/**
 * The first sheet with anything in it, as rows of text. Formulas are not read
 * (only the value a spreadsheet saved), and a CSV stays raw text so a code like
 * 00123 keeps its zeros. Rows are arrays, so a header can't name an object key.
 */
export async function readSheetFile(file: File, buffer: ArrayBuffer, maxProducts: number = BULK_LIMITS.maxProducts): Promise<ReadSheet> {
  // Enough to notice a file is over the limit without reading a huge sheet to its end.
  const sheetRows = maxProducts * 4;
  const XLSX = await import("xlsx");
  const isText = /\.(csv|tsv)$/i.test(file.name);
  const workbook = isText
    ? XLSX.read(decodeText(buffer), { type: "string", raw: true, sheetRows })
    : XLSX.read(buffer, { type: "array", cellFormula: false, cellHTML: false, cellStyles: false, sheetRows });

  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet?.["!ref"]) continue;
    dropThousandsMarks(sheet);
    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, raw: false, defval: "", blankrows: true });
    const offset = XLSX.utils.decode_range(sheet["!ref"]).s.r;
    const model = buildSheetModel(rows, offset);
    if (model.rows.length === 0) continue;
    if (model.rows.length > maxProducts) throw new FileReadError("tooManyProducts");
    return { model, sheetCount: workbook.SheetNames.length, sheetName: name };
  }
  throw new FileReadError("empty");
}
