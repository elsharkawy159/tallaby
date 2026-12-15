/**
 * Zaki (`zaki`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar and the lighting-smart-home pack
 * through its binds, and its own: the questions answered on the home.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ZAKI } from "./index";

testLiquidTemplate(ZAKI);
testThemeHome(ZAKI, {
  home: ["hero", "collections", "products", "specs", "products-category-carousel", "banner", "questions", "products-grid", "newsletter"],
  pack: "lighting-smart-home",
  ownWords: ["Beit Zaki", "Smart TVs and home devices", "6020432", "29292011"],
});

type Props = { blocks: { type: string; settings: { question?: { en: string } } }[] };
const questions = (template = ZAKI) => (homeSection(template, "questions").componentTree![0]!.children[0]!.props as Props).blocks.map((block) => block.settings.question!.en);

describe("zaki is the lighting and smart home niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the lighting-smart-home pack", () => {
    expect(getCodeTemplate("zaki")).toBe(ZAKI);
    expect(isEditionReady("zaki")).toBe(true);
    expect(nicheTemplateFor("lighting-smart-home")).toMatchObject({ template: "zaki", edition: "lighting-smart-home", status: "ready" });
  });

  it("opens on the split hero with the photo in a panel, and answers the shop's questions on the home", () => {
    expect(codeSettings(homeSection(ZAKI, "hero"))).toMatchObject({ frame: "panel" });
    expect(questions()).toHaveLength(5);
    const pack = getEdition("lighting-smart-home")!;
    expect(questions(applyEdition(ZAKI, pack))).toEqual(pack.copy.faq.items!.map((item) => item.question.en));
  });
});
