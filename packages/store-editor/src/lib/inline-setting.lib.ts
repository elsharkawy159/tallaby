/**
 * Editing a Liquid section's text right on the page (ROADMAP F-147h). An
 * element its code marks with `data-setting` (F-146d) can be typed in when the
 * mark names a plain `text` or `textarea` setting and the element shows that
 * setting's value as it is (no filter or condition changed it). Anything else
 * keeps the click-to-input of F-146d. The text is read as plain text only and
 * written to the language being edited, the way the sidebar's field writes it.
 * Pure.
 */
import type { ComponentNode, SiteLocale } from "@workspace/store-sections";
import {
  LOCALIZED_SETTING_TYPES,
  asLocalized,
  readBlocks,
  readCodeSchema,
  readSettings,
  setBlockSetting,
  setSetting,
  settingValue,
  withLocaleText,
  type CodeSettingDef,
} from "../code/code-file.lib";
import { parseSettingMark } from "./section-only.lib";

/** Longest value per language (`TEXT_MAX_LENGTH` in store-sections' `section-schema.ts`; the host cuts longer ones). */
export const INLINE_TEXT_MAX_LENGTH = { text: 1000, textarea: 5000 } as const;

type InlineType = keyof typeof INLINE_TEXT_MAX_LENGTH;
const isInlineType = (type: string): type is InlineType => Object.hasOwn(INLINE_TEXT_MAX_LENGTH, type);

export type InlineSetting = {
  mark: string;
  settingId: string;
  blockId?: string;
  /** A `textarea`: Enter adds a line (Ctrl/Cmd+Enter keeps it). */
  multiline: boolean;
  maxLength: number;
  /** The value shown now, in the language being edited ('' when none). */
  value: string;
};

/** The schema setting a mark names in a code node, with the values it reads from. */
function resolve(node: ComponentNode, mark: string): { def: CodeSettingDef; values: Record<string, unknown>; blockId?: string; settingId: string } | null {
  const parsed = parseSettingMark(mark);
  if (!parsed) return null;
  const schema = readCodeSchema(node.props.schema);
  if (parsed.blockId) {
    const block = readBlocks(node.props.blocks).find((b) => b.id === parsed.blockId);
    const blockDef = block && schema.blocks.find((d) => d.type === block.type);
    const def = blockDef?.settings.find((d) => d.id === parsed.settingId);
    return block && def ? { def, values: block.settings, blockId: block.id, settingId: parsed.settingId } : null;
  }
  const def = schema.settings.find((d) => d.id === parsed.settingId);
  return def ? { def, values: readSettings(node.props.settings), settingId: parsed.settingId } : null;
}

const localeText = (value: unknown, locale: SiteLocale): string =>
  value === undefined ? "" : ((asLocalized(value) as Record<string, string>)[locale] ?? "");

/**
 * The plain text setting a mark names, or null when it can't be typed on the
 * page: an unknown mark, a missing block, rich text, a link, a photo or any
 * other type. Read-only stores and locked fields are refused too (text is
 * stored per language, so translating never locks it, as in the sidebar).
 */
export function inlineSettingOf(
  node: ComponentNode | null | undefined,
  mark: string | null | undefined,
  target: { locale: SiteLocale; defaultLocale: SiteLocale; readOnly: boolean },
): InlineSetting | null {
  if (!node || !mark || target.readOnly) return null;
  const found = resolve(node, mark);
  if (!found || !isInlineType(found.def.type)) return null;
  // Same lock as the sidebar's field: while translating, only text changes.
  if (target.locale !== target.defaultLocale && !LOCALIZED_SETTING_TYPES.has(found.def.type)) return null;
  return {
    mark,
    settingId: found.settingId,
    ...(found.blockId && { blockId: found.blockId }),
    multiline: found.def.type === "textarea",
    maxLength: INLINE_TEXT_MAX_LENGTH[found.def.type],
    value: localeText(settingValue(found.def, found.values), target.locale),
  };
}

/** Text with every run of white space (no-break spaces too) as one space, trimmed. */
export function normalizeSpace(text: string): string {
  return text.replace(/[\s ]+/g, " ").trim();
}

/**
 * Whether an element shows the setting's value itself: its text equals the
 * value once white space is normalised. A filter (`upcase`, `truncate`), a
 * fallback or a condition that changed the text fails, and the click opens
 * the sidebar field instead.
 */
export function showsSettingValue(elementText: string | null | undefined, value: string): boolean {
  return normalizeSpace(elementText ?? "") === normalizeSpace(value);
}

// Control characters other than tab and line feed.
const CONTROL = /[\u0000-\u0008\u000b-\u001f\u007f]/g;

/** Pasted or dropped text made plain: no control characters, and one line for a `text` setting. */
export function plainPaste(text: string, multiline: boolean): string {
  const clean = text.replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(CONTROL, "").replace(/ /g, " ");
  return multiline ? clean : clean.replace(/\s*\n\s*/g, " ");
}

/** The value kept from the edited element's text: plain, trimmed, one line for `text`, cut at the setting's length. */
export function inlineValue(text: string, setting: Pick<InlineSetting, "multiline" | "maxLength">): string {
  const plain = plainPaste(text, setting.multiline);
  const trimmed = setting.multiline ? plain.replace(/^[ \n]+|[ \n]+$/g, "") : plain.trim();
  return trimmed.slice(0, setting.maxLength);
}

/**
 * The code node with one text setting changed in one language (the other
 * languages kept). The same values the sidebar's field writes: `withLocaleText`
 * over the shown value, through `setSetting` or `setBlockSetting`. Unchanged
 * when the mark names no plain text setting.
 */
export function writeSettingText(node: ComponentNode, mark: string, locale: SiteLocale, text: string): ComponentNode {
  const found = resolve(node, mark);
  if (!found || !isInlineType(found.def.type)) return node;
  const value = withLocaleText(settingValue(found.def, found.values), locale, text.slice(0, INLINE_TEXT_MAX_LENGTH[found.def.type]));
  if (found.blockId) {
    return { ...node, props: { ...node.props, blocks: setBlockSetting(readBlocks(node.props.blocks), found.blockId, found.settingId, value) } };
  }
  return { ...node, props: { ...node.props, settings: setSetting(readSettings(node.props.settings), found.settingId, value) } };
}

/**
 * What ending a typing session keeps: the new value, or null to put the old
 * text back (Escape, nothing typed, or the same text as before).
 */
export function inlineEditResult(end: { commit: boolean; dirty: boolean; text: string }, setting: Pick<InlineSetting, "multiline" | "maxLength" | "value">): string | null {
  if (!end.commit || !end.dirty) return null;
  const value = inlineValue(end.text, setting);
  return value === setting.value ? null : value;
}
