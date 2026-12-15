/**
 * Volt (`volt`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar and the phone-cases pack through its
 * binds, and its own: the bento hero with the store's featured product and
 * the first promise as its note.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { VOLT } from "./index";

testLiquidTemplate(VOLT);
testThemeHome(VOLT, {
  home: ["hero", "collections", "products", "banner", "products-category-carousel", "kinds", "products-grid", "promises", "newsletter"],
  pack: "phone-cases",
  ownWords: ["Shahn", "Power and sound for your phone", "27355743", "3921830"],
});

describe("volt is the phone cases niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the phone-cases pack", () => {
    expect(getCodeTemplate("volt")).toBe(VOLT);
    expect(isEditionReady("volt")).toBe(true);
    expect(nicheTemplateFor("phone-cases")).toMatchObject({ template: "volt", edition: "phone-cases", status: "ready" });
  });

  it("opens on the bento: the featured product beside the words, the first promise as its note", () => {
    expect(codeSettings(homeSection(VOLT, "hero"))).toMatchObject({ layout: "bento", note_value: { en: "Clear specs" } });
    const pack = getEdition("phone-cases")!;
    expect(codeSettings(homeSection(applyEdition(VOLT, pack), "hero"))).toMatchObject({ note_value: pack.copy.trust![0]!.title });
  });
});
