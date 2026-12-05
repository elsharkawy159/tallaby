/**
 * docs/template-rules.md §2a: the section order every template keeps (owner,
 * 2026-10-27). The hero is always the first section under the header, the
 * categories come right after it, there is one hero only, and the page stays
 * short. What comes after the categories follows each template's own trade,
 * so it is not checked here.
 */
import { describe, expect, it } from "vitest";
import type { SectionInstance } from "../config/schema";
import { isLiquidSection } from "./_liquid";
import { CODE_TEMPLATES } from "./catalog";
import { isLandingCategory } from "./editions/landing-templates";
import type { TemplateDefinition } from "./types";

describe.each(CODE_TEMPLATES.map((template) => [template.key, template] as const))("section order: %s", (_key, template: TemplateDefinition) => {
  const home = template.config().pages.find((p) => p.isHome)!.content.sections;
  // A Liquid section has no library category: its id says what it is.
  const liquid: Record<string, string> = { [`${template.key}-hero`]: "hero", [`${template.key}-collections`]: "categories" };
  const categoryOf = (section: SectionInstance) => (isLiquidSection(section) ? liquid[section.id] : template.designs.find((d) => d.id === section.id)?.category);

  it("opens with the hero, and has only one", () => {
    expect(categoryOf(home[0]!), home[0]!.id).toBe("hero");
    expect(home.filter((s) => categoryOf(s) === "hero")).toHaveLength(1);
  });

  // A landing theme follows its own order (references/landing-pages.md §1): no categories, at most 11 sections.
  const landing = isLandingCategory(template.category);

  it.skipIf(landing)("shows the categories right after the hero", () => {
    expect(categoryOf(home[1]!), home[1]?.id).toBe("categories");
  });

  it(landing ? "keeps the landing page short (at most 11 sections)" : "keeps the home page short (at most 9 sections)", () => {
    expect(home.length).toBeLessThanOrEqual(landing ? 11 : 9);
  });
});
