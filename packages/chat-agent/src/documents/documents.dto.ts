import { z } from "zod";

/** A file the seller picks. It is read in their browser; only its text comes here. */
export const DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
/** About 15 full pages. */
export const DOCUMENT_CHARS = 40_000;
export const DOCUMENT_NAME_MAX = 120;

export const documentInputSchema = z.object({
  name: z.string().trim().min(1).max(DOCUMENT_NAME_MAX),
  kind: z.enum(["pdf", "word", "sheet", "text"]),
  text: z.string().trim().min(1).max(DOCUMENT_CHARS),
});
export type DocumentInput = z.infer<typeof documentInputSchema>;
