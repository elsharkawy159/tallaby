/**
 * Reads a file of leads into rows of text (ROADMAP.md F-202d), in the browser's worker.
 * Nothing is guessed about a number: one that lost digits stays as it was shown, and the
 * rules in `@workspace/lib/sales/leads` refuse it as a phone.
 */
import * as XLSX from "xlsx";
import { IMPORT_MAX_BYTES, IMPORT_MAX_ROWS, parseCsv, READ_ROWS, sheetKind, type SheetRow } from "@workspace/lib/sales/leads";

/**
 * `rows`: without the empty ones, each with its number in the file; `hidden`: the numbers of those
 * that Excel hides or filters out. `tooMany`: there are more than an import takes. `isCut`: the
 * sheet goes on below the last row that is read.
 */
export type Sheet = { name: string; rows: SheetRow[]; hidden: number[]; tooMany: boolean; isCut: boolean };
export type FileProblem = "too_big" | "unsupported" | "not_its_name" | "unreadable" | "empty";
export type ReadFile = { ok: true; sheets: Sheet[] } | { ok: false; error: FileProblem };

/** Titles and column names above the leads. */
const ABOVE = 10;
const MAX_COLUMNS = 100;

/** A value that lost digits has zeros there: `1.01235E+09` in a CSV that Excel opened is 1012350000, and then shown as `1.01E+09`. */
const hasLostDigits = (value: number, format: string, shown: string) => (/[0#?.]E[+-]/i.test(format) || /^\d(?:\.\d+)?E\+\d+$/i.test(shown)) && /[1-9]0{4,}$/.test(String(value));

/** A date as it is shown, but never one that could be read as a phone, as 20241205 in Kuwait. A phone in a date's format is no date at all: Excel shows ##### too. */
const textOfDate = (value: number, shown: string, date1904: boolean) => (!shown ? "#####" : /^[\d\s().+-]+$/.test(shown) ? XLSX.SSF.format("yyyy/mm/dd", value, { date1904 }) : shown);

/** `date1904`: the workbook counts its days from 1904, as old ones of a Mac do. */
const textOfCell = (cell: XLSX.CellObject | undefined, date1904: boolean): string => {
  if (!cell || cell.v === undefined || cell.v === null) return "";
  // `#N/A`: refused as a phone or an email, and left out of anything else.
  if (cell.t === "e") return cell.w ?? "#N/A";
  if (cell.t !== "n") return String(cell.v);
  const shown = (cell.w ?? "").trim();
  if (cell.z && XLSX.SSF.is_date(String(cell.z))) return textOfDate(Number(cell.v), shown, date1904);
  if (hasLostDigits(Number(cell.v), String(cell.z ?? ""), shown)) return /E/i.test(shown) ? shown : Number(cell.v).toExponential();
  return String(cell.v);
};

function sheetOf(name: string, rows: Iterable<SheetRow>, { isHidden = () => false, isCut = false }: { isHidden?: (row: number) => boolean; isCut?: boolean } = {}): Sheet {
  const kept: SheetRow[] = [];
  const made = (tooMany: boolean): Sheet => ({ name, rows: kept, hidden: kept.map(({ row }) => row).filter(isHidden), tooMany, isCut });
  for (const { row, cells } of rows) {
    if (!cells.some((cell) => cell.trim())) continue;
    if (kept.length === IMPORT_MAX_ROWS + ABOVE) return made(true);
    kept.push({ row, cells: cells.slice(0, MAX_COLUMNS) });
  }
  return made(false);
}

function* rowsOfSheet(book: XLSX.WorkBook, name: string): Generator<SheetRow> {
  const date1904 = book.Workbook?.WBProps?.date1904 === true;
  // A dense sheet is its rows, with holes.
  const data = book.Sheets[name] as unknown as (XLSX.CellObject | undefined)[][];
  for (let row = 0; row < data.length; row += 1) {
    const cells = data[row];
    if (cells) yield { row: row + 1, cells: Array.from(cells.slice(0, MAX_COLUMNS), (cell) => textOfCell(cell, date1904)) };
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
      // A file can leave out how long its sheets are, or say it wrong, and nothing tells. So every file is read once more, in full,
      // only to look below; not when a sheet says by itself that it goes on.
      let whole: XLSX.WorkBook | undefined;
      const hasMore = (name: string) => {
        whole ??= XLSX.read(bytes, { type: "array", dense: true, cellHTML: false, cellFormula: false });
        for (const { row, cells } of rowsOfSheet(whole, name)) if (row > READ_ROWS && cells.some((cell) => cell.trim())) return true;
        return false;
      };
      // `cellStyles` tells which rows are hidden.
      const book = XLSX.read(bytes, { type: "array", dense: true, cellNF: true, cellHTML: false, cellStyles: true, sheetRows: READ_ROWS });
      sheets = book.SheetNames.map((name) => {
        const sheet = book.Sheets[name]!;
        return sheetOf(name, rowsOfSheet(book, name), { isHidden: (row) => sheet["!rows"]?.[row - 1]?.hidden === true, isCut: sheet["!fullref"] !== undefined || hasMore(name) });
      });
    }
  } catch {
    return { ok: false, error: "unreadable" };
  }
  return sheets.some((sheet) => sheet.rows.length) ? { ok: true, sheets: sheets.filter((sheet) => sheet.rows.length) } : { ok: false, error: "empty" };
}
