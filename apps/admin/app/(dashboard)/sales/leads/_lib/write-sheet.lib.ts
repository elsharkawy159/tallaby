/**
 * An Excel file whose every cell is text (ROADMAP.md F-202d): one that starts with =, +, - or @
 * is never a formula, and a phone keeps its zero.
 */
import * as XLSX from "xlsx";

/** What a cell of Excel holds. */
const CELL_MAX = 32_000;

export function textSheet(header: string[], rows: string[][]): ArrayBuffer {
  const cells = [header, ...rows].map((row) => row.map((text): XLSX.CellObject => ({ t: "s", v: text.slice(0, CELL_MAX) })));
  const sheet = XLSX.utils.aoa_to_sheet(cells);
  sheet["!cols"] = header.map((name, at) => ({ wch: Math.min(50, Math.max(name.length, ...rows.slice(0, 200).map((row) => row[at]?.length ?? 0)) + 2) }));
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, "Leads");
  return XLSX.write(book, { bookType: "xlsx", type: "array", compression: true }) as ArrayBuffer;
}
