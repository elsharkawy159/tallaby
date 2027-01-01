/**
 * Reads a file of leads into rows of text (ROADMAP.md F-202d), in the browser's worker.
 * Nothing is guessed about a number: one that lost digits stays as it was shown, and the
 * rules in `@workspace/lib/sales/leads` refuse it as a phone.
 */
import * as XLSX from "xlsx";
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS, parseCsv, sheetKind, type SheetRow } from "@workspace/lib/sales/leads";

/** `rows`: without the empty ones, each with its number in the file. `tooMany`: there are more than an import takes. */
export type Sheet = { name: string; rows: SheetRow[]; tooMany: boolean };
export type FileProblem = "too_big" | "unsupported" | "not_its_name" | "unreadable" | "empty";
export type ReadFile = { ok: true; sheets: Sheet[] } | { ok: false; error: FileProblem };

/** Titles and column names above the leads. */
const ABOVE = 10;
const MAX_COLUMNS = 100;

const textOfCell = (cell: XLSX.CellObject | undefined): string => {
  if (!cell || cell.t === "e" || cell.v === undefined || cell.v === null) return "";
  if (cell.t !== "n") return String(cell.v);
  const shown = cell.w ?? "";
  if (cell.z && XLSX.SSF.is_date(String(cell.z))) return shown;
  // `1.01E+09` that stands for exactly that: the other digits are gone.
  if (/^\d(?:\.\d+)?E\+\d+$/i.test(shown.trim()) && !isGeneral(cell.z) && Number(shown) === cell.v) return shown.trim();
  return String(cell.v);
};
const isGeneral = (format: unknown) => !format || /^general$/i.test(String(format));

function sheetOf(name: string, rows: Iterable<SheetRow>): Sheet {
  const kept: SheetRow[] = [];
  for (const { row, cells } of rows) {
    if (!cells.some((cell) => cell.trim())) continue;
    if (kept.length === IMPORT_MAX_ROWS + ABOVE) return { name, rows: kept, tooMany: true };
    kept.push({ row, cells: cells.slice(0, MAX_COLUMNS) });
  }
  return { name, rows: kept, tooMany: false };
}

function* rowsOfSheet(sheet: XLSX.WorkSheet): Generator<SheetRow> {
  // A dense sheet is its rows, with holes.
  const data = sheet as unknown as (XLSX.CellObject | undefined)[][];
  for (let row = 0; row < data.length; row += 1) {
    const cells = data[row];
    if (cells) yield { row: row + 1, cells: Array.from(cells.slice(0, MAX_COLUMNS), textOfCell) };
  }
}

/** Arabic Excel saves CSV in Windows-1256, and "Unicode text" in UTF-16. */
function textOf(bytes: Uint8Array): string {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1256").decode(bytes);
  }
}

export function readSheets(fileName: string, bytes: Uint8Array): ReadFile {
  if (bytes.length > IMPORT_MAX_BYTES) return { ok: false, error: "too_big" };
  if (bytes.length === 0) return { ok: false, error: "empty" };
  const kind = sheetKind(fileName, bytes);
  if (kind === "unsupported" || kind === "not_its_name") return { ok: false, error: kind };
  let sheets: Sheet[];
  try {
    if (kind === "csv") sheets = [sheetOf("", parseCsv(textOf(bytes)).map((cells, index) => ({ row: index + 1, cells })))];
    else {
      const book = XLSX.read(bytes, { type: "array", dense: true, cellNF: true, cellHTML: false, sheetRows: 20_000 });
      sheets = book.SheetNames.map((name) => sheetOf(name, rowsOfSheet(book.Sheets[name]!)));
    }
  } catch {
    return { ok: false, error: "unreadable" };
  }
  return sheets.some((sheet) => sheet.rows.length) ? { ok: true, sheets: sheets.filter((sheet) => sheet.rows.length) } : { ok: false, error: "empty" };
}
