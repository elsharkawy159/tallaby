import { describe, expect, it } from "vitest";
import { validateSiteConfig } from "../../config/validate";
import { CODE_TEMPLATES, getCodeTemplate, getStoredTemplate } from "../catalog";
import { NICHE_ALTERNATES, NICHE_TEMPLATES } from "../editions/niche-templates";
import { RETIRED_TEMPLATES, RETIRED_THEMES, replacementTheme } from "./index";

const offered = new Set(CODE_TEMPLATES.map(({ key }) => key));

describe("themes that left the gallery", () => {
  it("has the code of every retired key, and no other", () => {
    expect(RETIRED_TEMPLATES.map(({ key }) => key).sort()).toEqual(Object.keys(RETIRED_THEMES).sort());
  });

  it.each(RETIRED_TEMPLATES.map((template) => [template.key, template] as const))("%s is offered nowhere, still readable by its stores, and has an offered replacement", (key, template) => {
    expect(getCodeTemplate(key)).toBeUndefined();
    expect(getStoredTemplate(key)).toBe(template);
    expect([...NICHE_TEMPLATES.map((row) => row.template), ...Object.values(NICHE_ALTERNATES).flat()]).not.toContain(key);
    expect(offered.has(replacementTheme(key)!)).toBe(true);
    expect(validateSiteConfig(template.config()).success).toBe(true);
  });

  it("knows no replacement for an offered or unknown key", () => {
    expect(replacementTheme("vella")).toBeUndefined();
    expect(replacementTheme("constructor")).toBeUndefined();
  });
});
