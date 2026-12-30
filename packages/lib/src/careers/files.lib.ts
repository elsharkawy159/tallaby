/** What may be uploaded with an application, judged by the bytes and not by the name. Pure. */
import type { FileKind, Question } from "./form.lib";

export const CAREERS_BUCKET = "careers";

const TYPES = {
  pdf: { mime: "application/pdf", kind: "pdf" },
  doc: { mime: "application/msword", kind: "word" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", kind: "word" },
  jpg: { mime: "image/jpeg", kind: "image" },
  png: { mime: "image/png", kind: "image" },
} as const satisfies Record<string, { mime: string; kind: FileKind }>;
export type FileType = keyof typeof TYPES;

export const mimeOf = (type: FileType) => TYPES[type].mime;
/** For the file picker. */
export const acceptOf = (kinds: readonly FileKind[]) => (Object.keys(TYPES) as FileType[]).filter((type) => kinds.includes(TYPES[type].kind)).map((type) => `.${type}`).concat(kinds.includes("image") ? [".jpeg"] : []).join(",");

const starts = (bytes: Uint8Array, signature: readonly number[]) => signature.every((byte, index) => bytes[index] === byte);
/** Zip entry names are plain bytes, so a Word file names `word/document.xml` in clear. */
const contains = (bytes: Uint8Array, text: string) => Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).includes(text, 0, "latin1");

export function fileTypeOf(bytes: Uint8Array): FileType | null {
  if (starts(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "pdf";
  if (starts(bytes, [0xff, 0xd8, 0xff])) return "jpg";
  if (starts(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  // A document with macros is refused, old or new.
  if (starts(bytes, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])) return contains(bytes, "W\0o\0r\0d\0D\0o\0c\0u\0m\0e\0n\0t\0") && !contains(bytes, "V\0B\0A\0") ? "doc" : null;
  if (starts(bytes, [0x50, 0x4b, 0x03, 0x04])) return contains(bytes, "word/document.xml") && !contains(bytes, "vbaProject") ? "docx" : null;
  return null;
}

export type FileProblem = "empty" | "too_big" | "wrong_type";
export function fileProblem(question: Pick<Question, "fileKinds" | "maxMb">, bytes: Uint8Array): FileProblem | null {
  if (bytes.byteLength === 0) return "empty";
  if (bytes.byteLength > question.maxMb * 1024 * 1024) return "too_big";
  const type = fileTypeOf(bytes);
  return type && question.fileKinds.includes(TYPES[type].kind) ? null : "wrong_type";
}

/** The person's own file name, safe in a header and on a page, with the ending its bytes earned. */
export function cleanFileName(name: string, type: FileType): string {
  const base = name.normalize("NFC").replace(/\.[^.]*$/, "").replace(/[\p{C}\\/:*?"<>|]/gu, "").trim().slice(0, 100);
  return `${base || "file"}.${type}`;
}
