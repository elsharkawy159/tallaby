import { describe, expect, it } from "vitest";
import type { ComponentNode, SectionInstance, SiteConfig } from "@workspace/store-sections";
import { applyStoreHeroBanners } from "./hero-banners.lib";

const node = (id: string, type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = []) =>
  ({ id, type, props, children }) as ComponentNode;
const slide = (id: string, src: string) => node(id, "slide", {}, [node(`${id}-img`, "image", { src, role: "image" })]);
const hero: SectionInstance = {
  id: "hero",
  sectionId: "custom-section",
  version: 1,
  props: {},
  source: "hero-carousel@1",
  componentTree: [node("s", "section", {}, [node("c", "carousel", {}, [slide("a", "https://t/1.jpg"), slide("b", "https://t/2.jpg")])])],
};
const site = (sections: SectionInstance[]) =>
  ({
    pages: [
      { slug: "home", isHome: true, name: "Home", seo: {}, content: { sections } },
      { slug: "about", isHome: false, name: "About", seo: {}, content: { sections } },
    ],
  }) as unknown as SiteConfig;
const homeSrcs = (config: SiteConfig) =>
  config.pages[0]!.content.sections[0]!.componentTree![0]!.children[0]!.children.map((s) => s.children[0]!.props.src);

describe("applyStoreHeroBanners", () => {
  it("shows the saved banners in the home hero only, without mutating the cached site", () => {
    const original = site([hero]);
    const snapshot = JSON.stringify(original);
    const result = applyStoreHeroBanners(original, ["https://u/9.jpg"]);
    expect(homeSrcs(result)).toEqual(["https://u/9.jpg"]);
    expect(result.pages[1]).toBe(original.pages[1]);
    expect(JSON.stringify(original)).toBe(snapshot);
  });

  it("returns the same site when no banners are saved, or nothing changes", () => {
    const original = site([hero]);
    expect(applyStoreHeroBanners(original, null)).toBe(original);
    expect(applyStoreHeroBanners(original, [])).toBe(original);
    expect(applyStoreHeroBanners(original, ["https://t/1.jpg", "https://t/2.jpg"])).toBe(original);
    expect(applyStoreHeroBanners(null, ["https://u/9.jpg"])).toBeNull();
  });

  it("leaves a video hero alone", () => {
    const video = site([{ ...hero, source: undefined, componentTree: [node("s", "section", {}, [node("v", "video", { src: "x" })])] }]);
    expect(applyStoreHeroBanners(video, ["https://u/9.jpg"])).toBe(video);
  });
});
