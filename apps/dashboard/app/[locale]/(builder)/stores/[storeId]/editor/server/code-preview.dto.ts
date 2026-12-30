import { z } from "zod";
import { MAX_THEME_CSS_BYTES, isThemeFileName, sectionInstanceSchema, themeChangeSchema } from "@workspace/store-sections";
import { fileTooLarge } from "@workspace/lib/store-sites/site-files";

/** Cap on the values sent for one preview (ROADMAP F-101e); the file's is the one it is saved with. */
export const CODE_PREVIEW_MAX_VALUES_BYTES = 200 * 1024;

const encoder = new TextEncoder();

/** UTF-8 size of a value as JSON; Infinity when it can't be written as JSON (cycles, BigInt). */
function jsonBytes(value: unknown): number {
  try {
    return encoder.encode(JSON.stringify(value ?? null)).length;
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

/**
 * The input of the code preview action. `settings` and `blocks` stay
 * `unknown`: the file's own schema cleans them (`normalizeCodeNodeProps`);
 * here they are only size-capped, together.
 */
export const codePreviewInputSchema = z
  .object({
    nodeId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
    file: z.string().refine((file) => !fileTooLarge(file)),
    settings: z.unknown(),
    blocks: z.unknown(),
    locale: z.enum(["ar", "en"]),
    pageId: z.string().uuid().optional(),
    productId: z.string().uuid().optional(),
    /** One shared theme file as it is typed (F-148): drawn in this code, and checked itself. */
    unsaved: z
      .union([
        z.object({ snippet: z.object({ name: z.string().refine(isThemeFileName), text: z.string().refine((text) => !fileTooLarge(text)) }).strict() }).strict(),
        z.object({ css: z.string().max(MAX_THEME_CSS_BYTES * 2) }).strict(),
        z.object({ settings: themeChangeSchema.shape.settings.unwrap() }).strict(),
        z.object({ words: themeChangeSchema.shape.words.unwrap() }).strict(),
      ])
      .optional(),
    /** The draft header or footer a theme file shows (F-148), checked as it is when it is saved. */
    chrome: z.object({ part: z.enum(["header", "footer"]), instance: sectionInstanceSchema }).strict().optional(),
  })
  .refine((input) => jsonBytes([input.settings, input.blocks]) <= CODE_PREVIEW_MAX_VALUES_BYTES)
  .refine((input) => jsonBytes(input.unsaved) <= CODE_PREVIEW_MAX_VALUES_BYTES)
  .refine((input) => !input.chrome || jsonBytes(input.chrome) <= CODE_PREVIEW_MAX_VALUES_BYTES);

export type CodePreviewActionInput = z.infer<typeof codePreviewInputSchema>;
