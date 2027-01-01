"use client";

import { DOCUMENT_CHARS, DOCUMENT_MAX_BYTES, DOCUMENT_NAME_MAX, type DocumentInput } from "@workspace/chat-agent/documents";
import { decodeText, readSheetFile } from "@workspace/lib/products/file-rows/read-sheet";
import { pdfLines, type PdfPiece } from "./pdf-lines.lib";

/** Reads a document in the browser: a bad file can only hurt its own tab, and the file itself is never sent. */

const KINDS: Record<string, DocumentInput["kind"]> = { pdf: "pdf", docx: "word", xlsx: "sheet", xls: "sheet", csv: "sheet", tsv: "sheet", txt: "text", md: "text" };
export const DOCUMENT_EXTENSIONS = Object.keys(KINDS).map((extension) => `.${extension}`).join(",");
const SHEET_ROWS = 2_000;

export type DocumentError = "too_big" | "kind" | "no_text" | "unreadable";
/** `cut`: only the first part fits. */
export type ReadDocument = { ok: true; document: DocumentInput; cut: boolean } | { ok: false; error: DocumentError };

async function readPdf(data: ArrayBuffer): Promise<string> {
  const pdf = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
  // pdf.js types its own default, null, as the only port.
  const port = new pdf.PDFWorker({ port: worker as unknown as null });
  const task = pdf.getDocument({ data, worker: port });
  try {
    const file = await task.promise;
    let text = "";
    for (let number = 1; number <= file.numPages && text.length <= DOCUMENT_CHARS; number++) {
      const { items } = await (await file.getPage(number)).getTextContent();
      text += `${pdfLines(items.filter((item) => "str" in item) as PdfPiece[]).join("\n")}\n`;
    }
    return text;
  } finally {
    await task.destroy();
    worker.terminate();
  }
}

async function readSheet(file: File, data: ArrayBuffer): Promise<string> {
  const { model } = await readSheetFile(file, data, SHEET_ROWS);
  // The column's name beside each value, so a row still makes sense alone.
  return model.rows.map(({ cells }) => cells.flatMap((cell, index) => (cell ? [model.headers[index] ? `${model.headers[index]}: ${cell}` : cell] : [])).join(" · ")).join("\n");
}

const tidy = (text: string) =>
  text
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join("\n");

export async function readDocument(file: File): Promise<ReadDocument> {
  const kind = KINDS[file.name.toLowerCase().split(".").pop() ?? ""];
  if (!kind) return { ok: false, error: "kind" };
  if (file.size > DOCUMENT_MAX_BYTES) return { ok: false, error: "too_big" };
  try {
    const data = await file.arrayBuffer();
    const text = tidy(kind === "pdf" ? await readPdf(data) : kind === "word" ? (await import("./word-text.lib")).wordText(new Uint8Array(data)) : kind === "sheet" ? await readSheet(file, data) : decodeText(data));
    // A scan is pictures of pages: a few stray letters at most.
    if (text.replace(/\s/g, "").length < 20) return { ok: false, error: "no_text" };
    const end = text.lastIndexOf("\n", DOCUMENT_CHARS);
    return { ok: true, cut: text.length > DOCUMENT_CHARS, document: { kind, name: file.name.slice(-DOCUMENT_NAME_MAX), text: text.length > DOCUMENT_CHARS ? text.slice(0, end > 0 ? end : DOCUMENT_CHARS) : text } };
  } catch {
    return { ok: false, error: "unreadable" };
  }
}
