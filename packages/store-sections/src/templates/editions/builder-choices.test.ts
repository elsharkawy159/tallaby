/**
 * The first AI builder's template pool (`builderChoices`, ROADMAP F-143m):
 * the same rule as the v2 shortlist. With the store niche's pack on a template
 * of the pool, a Liquid theme is offered only with that pack; with none, every
 * template the builder may install, Liquid themes included, each with its own
 * demo content. The fixture theme is never registered.
 */
import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES, isLiquidTemplate } from "../catalog";
import { FIXTURE_KEY, FIXTURE_THEME } from "../kit/__fixtures__/theme.fixture";
import { isEditionReady } from "./apply";
import { BUILDER_AS_IS_TEMPLATES, builderChoices, builderNeedsPack, builderTemplates, editionOnLook } from "./index";
import { DRESSES } from "./packs/fashion/dresses";
import type { Edition } from "./types";

const CATALOG = [...CODE_TEMPLATES, FIXTURE_THEME];
const ON_FIXTURE: readonly Edition[] = [{ ...DRESSES, looks: [FIXTURE_KEY, ...DRESSES.looks] }];
/** The hand-written Liquid templates, except Tallaby Classic, which the builder installs as is (`BUILDER_AS_IS_TEMPLATES`). */
const NATIVE_LIQUID = CODE_TEMPLATES.filter(
  (template) => isLiquidTemplate(template.key) && !isEditionReady(template.key) && !BUILDER_AS_IS_TEMPLATES.includes(template.key),
);

describe("builderChoices", () => {
  it("offers a Liquid theme with the niche's pack on it, installed with that edition", () => {
    const choices = builderChoices(CATALOG, "dresses", ON_FIXTURE);
    expect(choices).toContain(FIXTURE_THEME);
    expect(editionOnLook(FIXTURE_KEY, "dresses", ON_FIXTURE)?.niche).toBe("dresses");
  });

  it("keeps a Liquid theme out when the niche's pack is on other templates only (unchanged)", () => {
    const editions = [DRESSES];
    const choices = builderChoices(CATALOG, "dresses", editions);
    expect(choices.some((template) => editionOnLook(template.key, "dresses", editions))).toBe(true);
    expect(choices).not.toContain(FIXTURE_THEME);
    for (const template of choices) {
      if (builderNeedsPack(template)) expect(editionOnLook(template.key, "dresses", editions), template.key).toBeDefined();
    }
    // Tallaby Classic (Liquid since v11) stays offered, with its own content, as when it was a tree.
    expect(choices.map((template) => template.key)).toEqual(expect.arrayContaining([...BUILDER_AS_IS_TEMPLATES]));
  });

  it("offers every template the builder may install, Liquid themes too, when the niche is unknown or has no pack", () => {
    for (const niche of [null, undefined, "no-such-niche", "skincare"]) {
      const choices = builderChoices(CATALOG, niche, ON_FIXTURE);
      expect(choices, String(niche)).toEqual(builderTemplates(CATALOG));
      expect(choices, String(niche)).toContain(FIXTURE_THEME);
      // No edition: the theme installs with its own demo content.
      expect(editionOnLook(FIXTURE_KEY, niche, ON_FIXTURE), String(niche)).toBeUndefined();
    }
  });

  it("never offers a hand-written Liquid template other than Tallaby Classic", () => {
    expect(NATIVE_LIQUID.map((template) => template.key)).toEqual(expect.arrayContaining(["yasmin", "noura", "dafa", "mihna"]));
    for (const niche of [null, "dresses"]) {
      const choices = builderChoices(CATALOG, niche, ON_FIXTURE);
      for (const template of NATIVE_LIQUID) expect(choices, `${template.key} ${niche}`).not.toContain(template);
    }
  });
});
