/**
 * Arena (`arena`) as a Liquid theme on the kit (F-146h): the Liquid template
 * checks, the home of the quality bar and the pc-gaming pack through its
 * binds, and its own: the full-screen hero and the interests chips.
 */
import { describe, expect, it } from "vitest";
import { testLiquidTemplate } from "../_liquid.test-lib";
import { getCodeTemplate } from "../catalog";
import { applyEdition, isEditionReady } from "../editions/apply";
import { getEdition } from "../editions/index";
import { nicheTemplateFor } from "../editions/niche-templates";
import { codeSettings } from "../kit/home.test-lib";
import { homeSection, testThemeHome } from "../theme-home.test-lib";
import { ARENA } from "./index";

testLiquidTemplate(ARENA);
testThemeHome(ARENA, {
  home: ["hero", "collections", "products", "setup", "products-category-carousel", "promises", "products-grid", "newsletter"],
  pack: "pc-gaming",
  ownWords: ["Level Up", "Play at a higher level", "30469973", "8774458"],
});

type Props = { blocks: { type: string; settings: { label?: { en: string } } }[] };
const topics = (template = ARENA) => (homeSection(template, "newsletter").componentTree![0]!.children[0]!.props as Props).blocks.map((block) => block.settings.label!.en);

describe("arena is the PC gaming niche's Liquid theme", () => {
  it("keeps its key and niche row, and takes the pc-gaming pack", () => {
    expect(getCodeTemplate("arena")).toBe(ARENA);
    expect(isEditionReady("arena")).toBe(true);
    expect(nicheTemplateFor("pc-gaming")).toMatchObject({ template: "arena", edition: "pc-gaming", status: "ready" });
  });

  it("opens on a full-screen photo and ends on the player's interests", () => {
    expect(codeSettings(homeSection(ARENA, "hero"))).toMatchObject({ height: "screen", frame: "bleed", tone: "dark" });
    expect(topics()).toEqual(["PC", "Console", "Mobile", "Streaming"]);
    const pack = getEdition("pc-gaming")!;
    expect(topics(applyEdition(ARENA, pack))).toEqual(pack.copy.newsletter.interests!.map((interest) => interest.en));
  });
});
