/**
 * What the editor agent's model returns (ROADMAP F-83c). Flat and nullable on
 * purpose: Gemini structured output has a complexity limit, and a union of
 * thirteen op shapes or free-form objects would hit it. Free-form values
 * (styles, setting values, blocks) come as JSON strings. `toSectionOpCandidates`
 * turns each row into a `SectionOp` candidate, which `applySectionOps` parses
 * strictly; a row that doesn't fit is refused there as `invalid_op`.
 *
 * The model never writes ids for new things (`newSectionId`, `newNodeId`):
 * the rows have no field for them, so the code makes every new id.
 */
import { z } from "zod";
import { MAX_PHOTO_SLOTS } from "./photo-slots";
import { stripReplyGreeting } from "./reply-text";
import { AGENT_DEVICES, MAX_OPS_PER_TURN, SECTION_OP_NAMES, type SectionOpName } from "./section-ops";

export const MAX_AGENT_REPLY_LENGTH = 600;

const text = (describe: string) => z.string().nullable().describe(describe);

export const editorAgentModelOpSchema = z.object({
  op: z.enum(SECTION_OP_NAMES as [SectionOpName, ...SectionOpName[]]),
  sectionId: text("The id of an existing section this op changes. Null only for add_code_section and add_library_section."),
  nodeId: text("The id of an existing element of that section, for element ops. Else null."),
  after: text('add_code_section, add_library_section: insert after this section id, or "start" or "end". Else null.'),
  to: z.number().int().nullable().describe("move_section, move_block: the new 0-based position; add_block: where (null: at the end). Else null."),
  file: text("Code ops: the whole section file (HTML + Liquid, {% stylesheet %}, {% schema %}). Else null."),
  name: text("Code ops: a short section name. Else null."),
  prop: text("set_text: the text prop of the element (as listed). Else null."),
  ar: text("set_text: the Arabic text; set_image: the Arabic photo description. Null to leave it."),
  en: text("set_text: the English text; set_image: the English photo description. Null to leave it."),
  src: text("set_image: the photo, exactly as listed. Else null."),
  breakpoint: z.enum(AGENT_DEVICES).nullable().describe("set_style: desktop (default, all sizes), tablet or mobile."),
  device: z.enum(AGENT_DEVICES).nullable().describe("hide_node: the device to hide on; null hides everywhere."),
  styleJson: text('set_style: a JSON object of style keys, e.g. {"fontSize":"4xl","color":"#d92d20"}. Else null.'),
  css: text("set_custom_css: the CSS. Else null."),
  href: text("set_link: the link. Else null."),
  settingsJson: text('Code ops, set_section_settings, add_block, set_block_settings: a JSON object of setting values by setting id, text as {"ar","en"}. Else null.'),
  blocksJson: text('Code ops: a JSON array of blocks, [{"type":"…","settings":{…}}]. Else null.'),
  editsJson: text('patch_code_section: a JSON array of edits, [{"find":"exact text of the current file","replace":"new text"}]. Else null.'),
  kit: text("add_library_section: the id of a ready section, exactly as listed. Else null."),
  // Optional so older rows and hosts' rows without them stay valid.
  blockId: z.string().nullable().optional().describe("remove_block, move_block, set_block_settings: the id of an existing block of that section. Else null."),
  blockType: z.string().nullable().optional().describe("add_block: the block type, exactly as listed. Else null."),
});
export type EditorAgentModelOp = z.infer<typeof editorAgentModelOpSchema>;

/** A place that needs a photo the seller hasn't sent: the host shows real photos for it (`photo-slots.ts` checks the place). */
export const editorAgentPhotoSchema = z.object({
  sectionId: text("The section that holds the photo. Null for a category."),
  nodeId: text("The image element, or the section's root element for its background photo. Else null."),
  settingId: text("The image_picker setting of a code section, or of its block. Else null."),
  blockId: text("The block that holds that setting. Else null."),
  categoryId: text("A category exactly as listed (c1, c2, …). Else null."),
  query: z.string().describe("2 to 5 English words to search stock photos: what the photo shows, fitting this store."),
});

export const editorAgentModelOutputSchema = z.object({
  reply: z.string().describe(`One or two short sentences in the seller's language: what you did or what you need. No greeting. Never over ${MAX_AGENT_REPLY_LENGTH} characters.`),
  ops: z.array(editorAgentModelOpSchema).describe(`The edits, in order. At most ${MAX_OPS_PER_TURN}. Empty when you only answer.`),
  // Optional so older rows and hosts that show no photos stay valid.
  photos: z.array(editorAgentPhotoSchema).nullable().optional().describe(`Places to show the seller photos for, at most ${MAX_PHOTO_SLOTS}, only when the rules offer it. Else null.`),
});
export type EditorAgentModelOutput = z.infer<typeof editorAgentModelOutputSchema> & { suggestions?: string[] | null };

export const MAX_AGENT_SUGGESTIONS = 3;
/** Long enough for a whole request ("Add an FAQ about delivery and returns to the About page"), the chat's own cap. */
export const MAX_AGENT_SUGGESTION_LENGTH = 80;

/**
 * The same answer plus follow-up suggestions, for hosts that show them
 * ("Edit with AI"). One flat, nullable list of short strings, so the schema
 * stays well under the structured-output complexity limit. The editor's dock
 * keeps `editorAgentModelOutputSchema` (no extra output tokens there).
 */
export const editorAgentModelOutputWithSuggestionsSchema = editorAgentModelOutputSchema.extend({
  suggestions: z
    .array(z.string())
    .nullable()
    .describe(`Up to ${MAX_AGENT_SUGGESTIONS} next edits the seller can ask for with one tap, each at most ${MAX_AGENT_SUGGESTION_LENGTH} characters, in the reply's language. When part of the request is left undone, that part comes first, as a complete request. Null when you ask a question.`),
});

/** A row that can never be a valid op (its JSON doesn't parse): `applySectionOps` refuses it as `invalid_op`. */
const INVALID = Object.freeze({ op: "invalid" });

function parseJson(value: string | null | undefined): { ok: true; value: unknown } | { ok: false } {
  if (value == null || value.trim() === "") return { ok: true, value: undefined };
  try {
    return { ok: true, value: JSON.parse(value) };
  } catch {
    return { ok: false };
  }
}

/** One model row as a `SectionOp` candidate (fields the op doesn't use are left out). */
export function toSectionOpCandidate(row: EditorAgentModelOp): unknown {
  const style = parseJson(row.styleJson);
  const settings = parseJson(row.settingsJson);
  const blocks = parseJson(row.blocksJson);
  // Older rows (and hosts' tests) may leave the field out entirely.
  const edits = parseJson(row.editsJson);
  if (!style.ok || !settings.ok || !blocks.ok || !edits.ok) return INVALID;
  // The small model often names a block in "nodeId" (measured 2026-12-25); the block must still exist, or the op is refused.
  const blockId = row.blockId ?? row.nodeId;
  const json: Record<string, unknown> = { style: style.value, settings: settings.value, blocks: blocks.value, edits: edits.value, blockId };
  const pick = <K extends string>(...keys: K[]) => {
    const out: Record<string, unknown> = { op: row.op };
    for (const key of keys) {
      const value = key in json ? json[key] : (row as Record<string, unknown>)[key];
      if (value !== null && value !== undefined) out[key] = value;
    }
    return out;
  };
  const rename = (out: Record<string, unknown>, from: string, to: string) => {
    if (!(from in out)) return out;
    const { [from]: value, ...rest } = out;
    return { ...rest, [to]: value };
  };
  switch (row.op) {
    case "add_code_section":
      return pick("after", "file", "settings", "blocks", "name");
    case "add_kit_section":
      return pick("after", "kit", "settings", "blocks", "name");
    case "add_library_section": {
      const { kit, ...rest } = pick("after", "kit", "settings", "blocks", "name");
      return { ...rest, ...(kit !== undefined && { entryId: kit }) };
    }
    case "set_section_settings":
      return rename(pick("sectionId", "settings"), "settings", "values");
    case "add_block":
      return rename(rename(pick("sectionId", "blockType", "settings", "to"), "blockType", "type"), "to", "at");
    case "remove_block":
      return pick("sectionId", "blockId");
    case "move_block":
      return pick("sectionId", "blockId", "to");
    case "set_block_settings":
      return rename(pick("sectionId", "blockId", "settings"), "settings", "values");
    case "update_code_section":
      return pick("sectionId", "file", "settings", "blocks", "name");
    case "patch_code_section":
      return pick("sectionId", "edits", "settings", "blocks", "name");
    case "convert_to_code_section":
      return pick("sectionId", "file", "settings", "blocks", "name");
    case "set_text":
      return pick("sectionId", "nodeId", "prop", "ar", "en");
    case "set_style":
      return pick("sectionId", "nodeId", "breakpoint", "style");
    case "set_custom_css":
      return pick("sectionId", "nodeId", "css");
    case "set_link":
      return pick("sectionId", "nodeId", "href");
    case "set_image": {
      const out = pick("sectionId", "nodeId", "src");
      const alt = { ...(row.ar != null && { ar: row.ar }), ...(row.en != null && { en: row.en }) };
      return Object.keys(alt).length ? { ...out, alt } : out;
    }
    case "remove_node":
    case "duplicate_node":
      return pick("sectionId", "nodeId");
    case "hide_node":
      return pick("sectionId", "nodeId", "device");
    case "move_section":
      return pick("sectionId", "to");
    case "remove_section":
    case "duplicate_section":
      return pick("sectionId");
  }
}

/** The reply, plain, with no greeting, and capped (`max` for hosts with a longer answer, such as advice). */
export function cleanAgentReply(reply: unknown, max = MAX_AGENT_REPLY_LENGTH): string {
  if (typeof reply !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return stripReplyGreeting(reply.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim()).slice(0, max);
}

/**
 * The follow-up suggestions: plain one-line strings, no markup, each at most
 * `MAX_AGENT_SUGGESTION_LENGTH` characters (a longer one is dropped, never
 * cut mid-sentence), no repeats, at most `MAX_AGENT_SUGGESTIONS`.
 */
export function cleanAgentSuggestions(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string") continue;
    // eslint-disable-next-line no-control-regex
    const text = item.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/<[^>]{0,200}>/g, " ").replace(/\s+/g, " ").trim();
    const key = text.toLowerCase();
    if (!text || text.length > MAX_AGENT_SUGGESTION_LENGTH || seen.has(key)) continue;
    seen.add(key);
    out.push(text);
    if (out.length === MAX_AGENT_SUGGESTIONS) break;
  }
  return out;
}
