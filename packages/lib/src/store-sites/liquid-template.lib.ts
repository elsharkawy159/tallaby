/**
 * Templates for new sellers start as Liquid (owner, 2026-12-02; ROADMAP
 * F-121f): when a template is applied, its page sections are saved as code
 * sections that look the same (`treeToCode`). The templates themselves stay
 * element trees (CLAUDE.md rules 12 and 17), so a store that starts with
 * Drag & Drop gets exactly what it always got.
 *
 * What other screens edit stays Drag & Drop: the home page's photo hero
 * (Website › Design › Store banner), the header and the footer (their options,
 * and the pages where code never runs: cart, checkout, account) and the
 * product page. So does any section that can't look the same: the home page's
 * main product grid, which has page numbers. A section that is Liquid already
 * (a Liquid template's, Tallaby Classic's since v11) is kept as it is. Pure.
 */
import type { PageContent, SectionInstance } from "@workspace/store-sections";
import { treeToCode } from "@workspace/store-sections/code-from-tree";
import { findHeroBanners } from "@workspace/store-sections/hero-banners";
import { isLiquidSection } from "@workspace/store-sections/templates";
import { codeSection, type MakeId } from "./blocks.lib";

/** Code a page's template may bring (`MAX_PAGE_CODE_BYTES` is 400 KB): the rest is the seller's to add. */
const MAX_TEMPLATE_CODE_BYTES = 300 * 1024;

/**
 * Who starts with Liquid: sellers who signed up since `liquid_templates` was
 * turned on, while the code they get can be drawn (`code_sections`) and edited
 * (`code_blocks`). Everyone else, and anything unclear, gets Drag & Drop.
 */
export function startsWithLiquid(switches: readonly { key: string; enabled: unknown; changedAt: string | null }[], sellerCreatedAt: string | null | undefined): boolean {
  const on = (key: string) => switches.find((row) => row.key === key && row.enabled === true);
  const since = on("code_sections") && on("code_blocks") && on("liquid_templates")?.changedAt;
  return Boolean(since && sellerCreatedAt && Date.parse(sellerCreatedAt) >= Date.parse(since));
}

type Options = { defaultLocale: "ar" | "en"; isHome: boolean; makeId: MakeId; isNotHero: (designId: string) => boolean };

const encoder = new TextEncoder();

/** The section as code in the same place: it keeps its id and its own settings (colours, width, animation, hidden). */
function asCode(section: SectionInstance, first: boolean, { defaultLocale, makeId }: Options): { section: SectionInstance; bytes: number } | null {
  const label = section.componentTree?.[0]?.props.label;
  const result = treeToCode(section, { defaultLocale, first, ...(typeof label === "string" && label && { name: label }) });
  if (!result.ok) return null;
  const { source: _source, libraryRef: _libraryRef, savedBlockRef: _savedBlockRef, slots: _slots, ...settings } = section;
  return {
    section: { ...settings, componentTree: codeSection(result.props, makeId).componentTree },
    bytes: encoder.encode(result.props.source + (result.props.css ?? "")).length,
  };
}

/** A template's page (never the product page) with its sections as code. The same object when nothing changes. */
export function pageAsLiquid(content: PageContent, options: Options): PageContent {
  const hero = options.isHome ? findHeroBanners(content.sections, options.isNotHero)?.sectionId : undefined;
  let left = MAX_TEMPLATE_CODE_BYTES;
  let changed = false;
  const sections = content.sections.map((section, index) => {
    // A section already in Liquid (a Liquid template, Tallaby Classic since v11) stays as it is: never converted twice.
    if (section.id === hero || isLiquidSection(section)) return section;
    const code = asCode(section, index === 0, options);
    if (!code || code.bytes > left) return section;
    left -= code.bytes;
    changed = true;
    return code.section;
  });
  return changed ? { ...content, sections } : content;
}
