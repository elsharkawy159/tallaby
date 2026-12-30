import { z } from "zod";
import { MAX_THEME_ZIP_BYTES, fileTooLarge } from "@workspace/lib/store-sites/site-files";
import { EDITOR_ERRORS } from "@workspace/store-editor/editor.dto";
import type { IdeErrorKey } from "@workspace/store-editor/ide/ide-adapter.types";
import { codePreviewInputSchema } from "../../server/code-preview.dto";

/** Cards one preview draws. */
export const MAX_PREVIEW_CARDS = 24;

const pageId = z.string().uuid();
/** A section id as a stored draft holds it. */
const sectionId = z.string().min(1).max(200);
const version = z.number().int().nonnegative();
/** Code, sections and pages stay `unknown` inside: the services check, clean and cap them like every draft save. */
const json = z.record(z.string(), z.unknown());
export const partSchema = z.enum(["header", "footer", "card"]);

export const saveFileSchema = z.object({
  fileId: z.string().min(1).max(300),
  text: z.string().refine((text) => !fileTooLarge(text)),
  baseVersion: z.union([version, z.string().min(1).max(100)]),
});
const themeFileName = z.string().min(1).max(100);
export const themeFileSchema = z
  .object({ type: z.enum(["section", "snippet"]), add: z.object({ name: themeFileName, text: saveFileSchema.shape.text }).optional(), remove: themeFileName.optional(), version })
  .refine(({ add, remove }) => add !== undefined || remove !== undefined);
/** The seller's field values; the save cleans and caps them against the code's schema. */
export const saveValuesSchema = z.object({
  fileId: saveFileSchema.shape.fileId,
  values: z.object({ settings: json, blocks: z.array(json).max(200) }),
  baseVersion: saveFileSchema.shape.baseVersion,
});
export const addSectionSchema = z.object({ pageId, afterSectionId: sectionId.nullable(), code: json, version });
export const removeSectionSchema = z.object({ pageId, sectionId, version });
export const moveSectionSchema = z.object({ pageId, sectionId, toIndex: z.number().int().nonnegative(), version });
export const hideSectionSchema = z.object({ pageId, sectionId, hidden: z.boolean(), version });
export const savePageSchema = z.object({ pageId, content: z.looseObject({ sections: z.array(json) }), version });
/** The part's version as the client saw it: a number for the header and footer, the card's own fingerprint or null for its original. */
const partVersion = z.union([
  z.object({ part: z.enum(["header", "footer"]), version }),
  z.object({ part: z.literal("card"), version: z.string().min(1).max(100).nullable() }),
]);
/** `converted`: the code is the header's or footer's own design ("Convert to code"). */
export const replacePartSchema = z.object({ code: json, converted: z.boolean().optional() }).and(partVersion);
export const restorePartSchema = partVersion;
/** The Code tab's caps, with the products of the list instead of a page. */
export const previewCardSchema = z.object({ productIds: z.array(z.string().uuid()).max(MAX_PREVIEW_CARDS) }).and(codePreviewInputSchema);

export const importThemeSchema = z.object({
  zip: z.instanceof(Uint8Array).refine((zip) => zip.length > 0 && zip.length <= MAX_THEME_ZIP_BYTES),
  apply: z.boolean(),
});

/** The file services' error codes; the rest are the editor's (`EDITOR_ERRORS`). */
const IDE_ERRORS: Record<string, IdeErrorKey> = {
  code_too_large: "codeTooLarge",
  block_too_large: "blockTooLarge",
  too_many_sections: "tooManySections",
  no_original: "noOriginal",
  not_code: "notCode",
  no_product_lists: "noProductLists",
  file_in_use: "fileInUse",
  file_name_taken: "fileNameTaken",
  file_name_invalid: "fileNameInvalid",
  zip_invalid: "zipInvalid",
  zip_too_big: "zipTooBig",
  zip_empty: "zipEmpty",
};

export const ideErrorOf = (code: string): IdeErrorKey => IDE_ERRORS[code] ?? EDITOR_ERRORS[code] ?? "generic";
