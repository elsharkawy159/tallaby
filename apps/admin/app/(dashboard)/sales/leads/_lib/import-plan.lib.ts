/**
 * The import wizard without its pages (ROADMAP.md F-202d): which rows go to the server, what a
 * check of batches says about the whole file, and the sending itself, which can be repeated.
 */
import { keysOf, pickCells, readCells, settleDuplicates, type ColumnMapping, type ImportRow, type PhoneCountry, type RowResult, type SheetRow } from "@workspace/lib/sales/leads";
import { LEAD_FIELD_LABELS, reasonOf } from "../../_lib/leads.copy";

/** The rows below the names of the columns; `header: null`: the file starts with leads. */
export const leadRows = (rows: SheetRow[], header: number | null): SheetRow[] => (header === null ? rows : rows.slice(header + 1));
/** Every row goes, the wrong ones too: the server counts them all. */
export const rowsToSend = (rows: SheetRow[], mapping: ColumnMapping): ImportRow[] => rows.map(({ row, cells }) => ({ row, cells: pickCells(cells, mapping) }));

/** A name, and a way to reach them. */
export const isMapped = (mapping: ColumnMapping) => (mapping.businessName ?? mapping.contactName) !== undefined && (mapping.phone ?? mapping.email) !== undefined;
export const isTwice = (mapping: ColumnMapping) => new Set(Object.values(mapping)).size < Object.values(mapping).length;

/** The checks of all batches as one: the server looks for duplicates in each alone. */
export function joinChecks(rows: ImportRow[], results: RowResult[], country: PhoneCountry): RowResult[] {
  const all = results.map((result, at) => ({ ...result, ...(result.result === "duplicate_in_file" && { result: "new" as const, sameAs: undefined }), keys: keysOf(readCells(rows[at]!.cells, country)) }));
  return settleDuplicates(all).map(({ keys: _, ...result }) => result);
}

/** Phones and emails that can't be read, as they were typed. */
export function unreadContacts(rows: ImportRow[], results: RowResult[]) {
  return results.flatMap(({ row, wrong }, at) =>
    (wrong ?? []).flatMap(({ field, reason }) => (reason === "unreadable" && (field === "phone" || field === "email") ? [{ row, label: LEAD_FIELD_LABELS[field], value: rows[at]!.cells[field] ?? "" }] : [])),
  );
}

/** The rows that don't come in, in their own columns, with the reason: corrected, the file can be imported again. */
export function refusedRows(header: string[], rows: SheetRow[], results: RowResult[]): { header: string[]; rows: string[][] } {
  const refused = results.flatMap((result, at) => (result.result === "new" ? [] : [{ result, cells: rows[at]!.cells }]));
  const width = Math.max(header.length, ...refused.map(({ cells }) => cells.length));
  const fill = (cells: string[]) => Array.from({ length: width }, (_, at) => cells[at] ?? "");
  return { header: [...fill(header), "Row in your file", "Why it was refused"], rows: refused.map(({ result, cells }) => [...fill(cells), String(result.row), reasonOf(result)]) };
}

type Answer = { ok: true } | { ok: false; error: string };
type Refusal<R extends Answer> = Extract<R, { ok: false }> | { ok: false; error: "failed"; assigneeIds?: undefined };
export type Sent<R extends Answer> = { next: number; stopped?: true; refusal?: Refusal<R> };

/** Worth another try by itself: the connection, or somebody else who was saving. */
const PASSING = ["failed", "busy"];
const WAITS = [1000, 4000];

/**
 * Sends batches one after the other from `from`. One that doesn't answer is sent again, with its
 * number, so nothing comes in twice. `next`: the first that wasn't answered.
 */
export async function sendBatches<R extends Answer>({
  batches,
  from,
  send,
  onAnswer,
  isStopped,
  wait = (ms) => new Promise((done) => setTimeout(done, ms)),
}: {
  batches: ImportRow[][];
  from: number;
  send: (batch: number, rows: ImportRow[]) => Promise<R>;
  onAnswer: (batch: number, answer: Extract<R, { ok: true }>) => void;
  isStopped: () => boolean;
  wait?: (ms: number) => Promise<unknown>;
}): Promise<Sent<R>> {
  for (let batch = from; batch < batches.length; batch += 1) {
    for (let attempt = 0; ; attempt += 1) {
      if (isStopped()) return { next: batch, stopped: true };
      const answer = await send(batch, batches[batch]!).catch((): Refusal<R> => ({ ok: false, error: "failed" }));
      if (answer.ok) {
        onAnswer(batch, answer as Extract<R, { ok: true }>);
        break;
      }
      if (!PASSING.includes(answer.error) || attempt >= WAITS.length) return { next: batch, refusal: answer as Refusal<R> };
      await wait(WAITS[attempt]!);
    }
  }
  return { next: batches.length };
}
