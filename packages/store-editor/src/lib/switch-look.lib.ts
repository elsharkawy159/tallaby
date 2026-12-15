/**
 * "Switch look" (ROADMAP F-146d, spec 2026-12-15-liquid-only-editor §5.1):
 * a Liquid library section moves to another entry of the same kit section,
 * which is only a settings change, since entries of one kit share one file.
 * The seller's texts, photos, links, lists and blocks stay; only layout and
 * style settings (selects, toggles, ranges, colours) take the new look's
 * preset. Offered only while the section's code still hashes to its source
 * tag: a seller who edited the code keeps their settings but loses the
 * switch. Pure, safe in the browser (no kit code: cards come from the server).
 */
import type { ComponentNode, SectionInstance } from "@workspace/store-sections";
import type { LiquidLibraryCard } from "@workspace/store-sections/liquid-library";
import { codeFileHash, parseLiquidSource } from "@workspace/store-sections/liquid-source";
import type { SectionFileParts } from "@workspace/store-sections/code-file";

/** Setting types that make a look (as `isDesignProp` for trees); every other type is the seller's content. */
const LOOK_SETTING_TYPES = new Set(["select", "radio", "checkbox", "range", "color", "color_background", "text_alignment"]);

/** The section root's one `code` element, as `libraryEntryInstance` builds it. */
function codeNode(section: SectionInstance): ComponentNode | null {
  const root = section.componentTree?.length === 1 ? section.componentTree[0] : undefined;
  const code = root?.type === "section" && root.children.length === 1 ? root.children[0] : undefined;
  return code?.type === "code" ? code : null;
}

function readSettings(props: Record<string, unknown>): Record<string, unknown> {
  const settings = props.settings;
  return settings && typeof settings === "object" && !Array.isArray(settings) ? (settings as Record<string, unknown>) : {};
}

/** The type of each setting id in the stored schema. */
function settingTypes(props: Record<string, unknown>): Map<string, string> {
  const schema = props.schema as { settings?: unknown } | undefined;
  const defs = Array.isArray(schema?.settings) ? (schema.settings as { id?: unknown; type?: unknown }[]) : [];
  return new Map(defs.filter((d) => typeof d.id === "string" && typeof d.type === "string").map((d) => [d.id as string, d.type as string]));
}

export function canSwitchLook(section: SectionInstance): boolean {
  const tag = parseLiquidSource(section.source);
  const code = tag && codeNode(section);
  if (!tag || !code) return false;
  return codeFileHash(code.props as unknown as SectionFileParts) === tag.hash;
}

/** The other looks of the section's kit section, in library order. */
export function lookOptions(section: SectionInstance, cards: readonly LiquidLibraryCard[]): LiquidLibraryCard[] {
  const tag = parseLiquidSource(section.source);
  const current = tag && cards.find((card) => card.id === tag.entryId);
  return current ? cards.filter((card) => card.kit === current.kit && card.id !== current.id) : [];
}

/**
 * The section in `card`'s look: the card's layout and style presets are set,
 * and those the current look's preset set but the new one leaves out go back
 * to their defaults; every other setting, every block, the id, the section
 * frame and the code stay. `source` names the new entry with the same hash.
 * Returns the section itself when the card is of another kit section.
 */
export function switchLook(section: SectionInstance, card: LiquidLibraryCard, cards: readonly LiquidLibraryCard[]): SectionInstance {
  const tag = parseLiquidSource(section.source);
  const current = tag && cards.find((c) => c.id === tag.entryId);
  const code = codeNode(section);
  if (!tag || !current || !code || current.kit !== card.kit) return section;
  const props = code.props as Record<string, unknown>;
  const types = settingTypes(props);
  const isLook = (key: string) => LOOK_SETTING_TYPES.has(types.get(key) ?? "");
  const settings = { ...readSettings(props) };
  for (const key of Object.keys(current.settings)) if (isLook(key) && !(key in card.settings)) delete settings[key];
  for (const [key, value] of Object.entries(card.settings)) if (isLook(key)) settings[key] = value;
  const root = section.componentTree![0]!;
  return {
    ...section,
    source: `liquid:${card.id}@${tag.hash}`,
    componentTree: [{ ...root, children: [{ ...code, props: { ...code.props, settings } as ComponentNode["props"] }] }],
  };
}
