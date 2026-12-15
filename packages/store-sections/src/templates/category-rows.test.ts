/**
 * No lone category tile (2026-12-15, card re-shoot: Nada's fifth category sat
 * alone on a second row). Every template's category grid or bento is drawn by
 * the kit section that fills its rows for any number of categories
 * (`kit/sections/bento-fill.test.ts`), so a store's own count never leaves a
 * hole either. Tallaby Classic keeps its captured v11 source (CLAUDE.md
 * rule 12): its four categories fill one row of four.
 */
import { describe, expect, it } from "vitest";
import type { CodeNodeProps } from "../code/code-node";
import { isLiquidSection } from "./_liquid";
import { CODE_TEMPLATES } from "./catalog";
import type { TemplateDefinition } from "./types";

function categorySources(template: TemplateDefinition): { at: string; source: string }[] {
  const config = template.config();
  return config.pages.flatMap((page) =>
    page.content.sections.flatMap((s) => {
      if (!isLiquidSection(s)) return [];
      const props = s.componentTree![0]!.children[0]!.props as CodeNodeProps;
      return props.source.includes('class="cg cg--') ? [{ at: `${page.slug || "home"}#${s.id}`, source: props.source }] : [];
    }),
  );
}

describe("every template's category grid fills its rows", () => {
  it.each(CODE_TEMPLATES.filter((t) => t.key !== "tallaby-classic").map((t) => [t.key, t] as const))("%s", (key, template) => {
    for (const { at, source } of categorySources(template)) expect(source, `${key} ${at}`).toContain("cg__item--fill");
  });

  it("Tallaby Classic keeps its four categories in one row of four", () => {
    const classic = CODE_TEMPLATES.find((t) => t.key === "tallaby-classic")!;
    const sections = classic.config().pages.flatMap((p) => p.content.sections).filter(isLiquidSection);
    const grid = sections.map((s) => s.componentTree![0]!.children[0]!.props as CodeNodeProps).find((p) => p.source.includes('class="cg cg--'))!;
    expect(grid.settings).toMatchObject({ layout: "grid", columns: 4, categories: { limit: 4 } });
  });
});
