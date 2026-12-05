/**
 * Landing themes (ROADMAP F-132, owner 2026-12-05): their own list, one per
 * niche, beside the niche's store theme (`NICHE_TEMPLATES`, untouched).
 */
import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES } from "../catalog";
import { LANDING_CATEGORY, LANDING_TEMPLATES, isLandingCategory, landingOfTemplate } from "./landing-templates";
import { NICHE_TEMPLATES, isRetiredTemplate, nicheOfTemplate } from "./niche-templates";
import { getNiche } from "./niches";

describe("LANDING_TEMPLATES", () => {
  it("names real niches and landing templates", () => {
    for (const row of LANDING_TEMPLATES) {
      expect(getNiche(row.niche), row.niche).toBeDefined();
      expect(CODE_TEMPLATES.find((t) => t.key === row.template)?.category, row.template).toBe(LANDING_CATEGORY);
    }
  });

  it("lists a niche and a template once, and every landing template has a row", () => {
    const niches = LANDING_TEMPLATES.map((row) => row.niche);
    const templates = LANDING_TEMPLATES.map((row) => row.template);
    expect(niches.filter((id, i) => niches.indexOf(id) !== i)).toEqual([]);
    expect(templates.filter((key, i) => templates.indexOf(key) !== i)).toEqual([]);
    expect(CODE_TEMPLATES.filter((t) => t.category === LANDING_CATEGORY && !templates.includes(t.key)).map((t) => t.key)).toEqual([]);
  });

  it("is a separate kind: a landing template is no niche's store theme, and no gallery retires it", () => {
    for (const row of LANDING_TEMPLATES) {
      expect(nicheOfTemplate(row.template), row.template).toBeUndefined();
      expect(isRetiredTemplate({ key: row.template, category: LANDING_CATEGORY })).toBe(false);
    }
    // Vitamins & supplements keeps its store theme too.
    expect(NICHE_TEMPLATES.find((row) => row.niche === "vitamins-supplements")?.template).toBe("nada");
    expect(landingOfTemplate("khodra")?.niche).toBe("vitamins-supplements");
    expect(landingOfTemplate("nada")).toBeUndefined();
    expect(isLandingCategory("landing")).toBe(true);
    expect(isLandingCategory("health")).toBe(false);
  });
});
