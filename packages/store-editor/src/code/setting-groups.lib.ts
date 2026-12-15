import {
  LABEL_SETTING_TYPES,
  asLocalized,
  groupSettings,
  settingValue,
  type CodeBlock,
  type CodeBlockDef,
  type CodeLabel,
  type CodeSettingDef,
} from "./code-file.lib";

/**
 * A section's settings as the inspector shows them (F-147c): the first group
 * open, every later one folded.
 * - `main`: the first group (the settings before the first header, or the first header's group).
 * - `group`: a later schema `header` and what follows it, under the header's title.
 * - `more`: with no headers, the display options (switches, sliders, choices, colours) under "More options".
 */
export type SettingGroup = {
  key: string;
  kind: "main" | "group" | "more";
  title?: CodeLabel;
  settings: CodeSettingDef[];
};

/** Settings that hold what the section shows (texts, photos, links, pickers); the rest only change how it looks. */
const CONTENT_SETTING_TYPES: ReadonlySet<string> = new Set([
  "text",
  "textarea",
  "inline_richtext",
  "richtext",
  "image_picker",
  "url",
  "video_url",
  "product",
  "collection",
  "product_list",
  "collection_list",
  "article_list",
  "form",
  "datetime",
]);

const isInput = (def: CodeSettingDef) => !LABEL_SETTING_TYPES.has(def.type);

/**
 * Splits a section's settings into the inspector's groups. Settings the
 * inspector has no input for (`isEditable` false) are left out, and so is a
 * group left with no input. A help paragraph stays with the setting after it.
 */
export function settingGroups(
  settings: readonly CodeSettingDef[],
  isEditable: (def: CodeSettingDef) => boolean,
): SettingGroup[] {
  const shown = settings.filter(
    (def) => def.type === "header" || isEditable(def),
  );
  if (shown.some((def) => def.type === "header")) {
    const groups = groupSettings(shown);
    // Help text alone before the first header leads the first real group.
    const lead: CodeSettingDef[] = [];
    const out: SettingGroup[] = [];
    for (const group of groups) {
      if (!group.settings.some(isInput)) {
        if (out.length === 0) lead.push(...group.settings);
        continue;
      }
      const kind = out.length === 0 ? "main" : "group";
      out.push({
        key: `g${out.length}`,
        kind,
        ...(group.title !== undefined && { title: group.title }),
        settings:
          kind === "main" ? [...lead, ...group.settings] : group.settings,
      });
    }
    return out.length || !lead.length
      ? out
      : [{ key: "g0", kind: "main", settings: lead }];
  }

  const main: CodeSettingDef[] = [];
  const more: CodeSettingDef[] = [];
  let pending: CodeSettingDef[] = [];
  for (const def of shown) {
    if (!isInput(def)) {
      pending.push(def);
      continue;
    }
    (CONTENT_SETTING_TYPES.has(def.type) ? main : more).push(...pending, def);
    pending = [];
  }
  if (pending.length)
    (more.length && !main.length ? more : main).push(...pending);
  // One kind only: nothing to fold.
  if (!main.some(isInput) || !more.some(isInput))
    return shown.length ? [{ key: "g0", kind: "main", settings: shown }] : [];
  return [
    { key: "g0", kind: "main", settings: main },
    { key: "more", kind: "more", settings: more },
  ];
}

/** The key of the group that holds a section setting, if any. */
export function groupOfSetting(
  groups: readonly SettingGroup[],
  settingId: string | undefined,
): string | undefined {
  if (!settingId) return undefined;
  return groups.find((group) =>
    group.settings.some((def) => def.id === settingId),
  )?.key;
}

/** The groups open at first: the main one, and the one that holds the setting clicked on the page. */
export function initialOpenGroups(
  groups: readonly SettingGroup[],
  focusSettingId?: string,
): Set<string> {
  const open = new Set<string>();
  const main = groups.find((group) => group.kind === "main");
  if (main) open.add(main.key);
  const focused = groupOfSetting(groups, focusSettingId);
  if (focused) open.add(focused);
  return open;
}

/** Text settings (all translatable, so stored as `{ ar, en }`). */
const TITLE_TYPES: ReadonlySet<string> = new Set([
  "text",
  "textarea",
  "inline_richtext",
  "richtext",
]);
const MAX_TITLE = 60;

/**
 * A block row's title in the inspector: its first text setting's value in the
 * language being edited (the default language when that is empty), without
 * HTML; undefined when there is none, so the row shows the block type's name.
 */
export function blockTitle(
  def: CodeBlockDef,
  block: CodeBlock,
  locale: string,
  defaultLocale: string,
): string | undefined {
  for (const setting of def.settings) {
    if (!setting.id || !TITLE_TYPES.has(setting.type)) continue;
    const plain = localizedText(
      settingValue(setting, block.settings),
      locale,
      defaultLocale,
    )
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    if (plain)
      return plain.length > MAX_TITLE
        ? `${plain.slice(0, MAX_TITLE - 1).trimEnd()}…`
        : plain;
  }
  return undefined;
}

function localizedText(
  value: unknown,
  locale: string,
  defaultLocale: string,
): string {
  const texts: Record<string, string | undefined> = asLocalized(value);
  return texts[locale]?.trim() ? texts[locale]! : (texts[defaultLocale] ?? "");
}
