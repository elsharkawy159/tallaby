import { describe, expect, it } from "vitest";
import { DEFAULT_TEMPLATE, getEdition } from "@workspace/store-sections/templates";
import { codeTemplateConfig, loadDefaultTemplate } from "./template-rows.server";

/** The first hero slide's title, in Arabic and English. */
function heroTitle(config: NonNullable<ReturnType<typeof codeTemplateConfig>>) {
  type Node = { type: string; props?: Record<string, unknown>; children?: Node[] };
  const home = config.pages.find((p) => p.isHome)!;
  const hero = home.content.sections.find((s) => s.id === "tallaby-classic-hero-carousel") as unknown as { componentTree: Node[] };
  const find = (nodes: Node[]): Node | undefined => {
    for (const node of nodes) {
      if (node.type === "heading" && node.props?.role === "title") return node;
      const found = find(node.children ?? []);
      if (found) return found;
    }
    return undefined;
  };
  const title = find(hero.componentTree)!;
  return { ar: title.props!.text, en: (title.props!.translations as { en: { text: string } }).en.text };
}

describe("loadDefaultTemplate with a niche (ROADMAP F-139)", () => {
  it("is plain Classic without a niche, with an unknown niche and with a niche that has no pack", async () => {
    const plain = JSON.stringify(codeTemplateConfig(DEFAULT_TEMPLATE.key));
    expect(JSON.stringify((await loadDefaultTemplate())?.config)).toBe(plain);
    expect(JSON.stringify((await loadDefaultTemplate(undefined, null))?.config)).toBe(plain);
    expect(JSON.stringify((await loadDefaultTemplate(undefined, "no-such-niche"))?.config)).toBe(plain);
    expect(getEdition("abayas")).toBeUndefined();
    expect(JSON.stringify((await loadDefaultTemplate(undefined, "abayas"))?.config)).toBe(plain);
  });

  it("gives Classic the pack's hero for a niche with a pack, keeping Classic's key and design system", async () => {
    const tshirts = getEdition("tshirts")!;
    const result = await loadDefaultTemplate(undefined, "tshirts");
    expect(result?.key).toBe(DEFAULT_TEMPLATE.key);
    expect(heroTitle(result!.config)).toEqual(tshirts.copy.hero.title);
    expect(result!.config.designSystem).toEqual(codeTemplateConfig(DEFAULT_TEMPLATE.key)!.designSystem);
  });
});
