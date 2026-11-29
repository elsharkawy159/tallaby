import { describe, expect, it } from "vitest";
import { applyStoreBanner } from "./store-banner";

type N = { id: string; type: string; props: Record<string, unknown>; children: N[] };
const n = (id: string, type: string, props: Record<string, unknown> = {}, children: N[] = []): N => ({ id, type, props, children });
const BANNER = "https://cdn.example.com/banner.jpg";

const tree = (section: { componentTree?: N[] | null } | undefined) => section?.componentTree ?? [];
const nodeOf = (nodes: N[], id: string): N | undefined => {
  for (const node of nodes) {
    if (node.id === id) return node;
    const found = nodeOf(node.children, id);
    if (found) return found;
  }
};

describe("applyStoreBanner", () => {
  const photoHero = {
    source: "hero-split@2",
    componentTree: [n("s", "section", {}, [n("h", "heading", { level: "h1" }), n("p1", "image", { role: "image", src: "a.jpg", translations: { en: { src: "a-en.jpg", alt: "A" } } }), n("p2", "image", { role: "image", src: "b.jpg" })])],
  };

  it("puts the banner on the hero's first photo, in every language, and keeps the others", () => {
    const out = applyStoreBanner([photoHero], BANNER, "Store");
    const p1 = nodeOf(tree(out[0]), "p1")!;
    expect(p1.props).toMatchObject({ src: BANNER, alt: "Store", translations: { en: {} } });
    expect(nodeOf(tree(out[0]), "p2")!.props.src).toBe("b.jpg");
    // The stored sections are untouched.
    expect(nodeOf(tree(photoHero), "p1")!.props.src).toBe("a.jpg");
  });

  it("shows the banner as the poster alone on a video hero", () => {
    const video = { source: "hero-video@2", componentTree: [n("s", "section", {}, [n("v", "video", { role: "video", background: true, url: "https://x.com/a.mp4", poster: "p.jpg" })])] };
    expect(nodeOf(tree(applyStoreBanner([video], BANNER)[0]), "v")!.props).toMatchObject({ url: "", poster: BANNER, background: true });
  });

  it("uses the first carousel slide's photo", () => {
    const carousel = {
      source: "hero-carousel@1",
      componentTree: [n("s", "section", {}, [n("c", "carousel", {}, [n("sl1", "slide", {}, [n("i1", "image", { src: "1.jpg" })]), n("sl2", "slide", {}, [n("i2", "image", { src: "2.jpg" })])])])],
    };
    const out = tree(applyStoreBanner([carousel], BANNER)[0]);
    expect(nodeOf(out, "i1")!.props.src).toBe(BANNER);
    expect(nodeOf(out, "i2")!.props.src).toBe("2.jpg");
  });

  it("finds the hero after an announcement bar, and a template hero by its h1", () => {
    const bar = { source: "announcement-bar@1", componentTree: [n("b", "section", {}, [n("bi", "image", { role: "image", src: "logo.png" })])] };
    const hero = { source: "vella-hero@1", componentTree: [n("s", "section", {}, [n("h", "heading", { level: "h1" }), n("p", "image", { role: "image", src: "a.jpg" })])] };
    const out = applyStoreBanner([bar, hero], BANNER);
    expect(nodeOf(tree(out[0]), "bi")!.props.src).toBe("logo.png");
    expect(nodeOf(tree(out[1]), "p")!.props.src).toBe(BANNER);
  });

  it("changes nothing without a banner, a hero or media, or past the first two sections", () => {
    const sections = [photoHero];
    expect(applyStoreBanner(sections, null)).toBe(sections);
    expect(applyStoreBanner(sections, "  ")).toBe(sections);
    expect(applyStoreBanner(sections, "http://insecure.example/b.jpg")).toBe(sections);
    const textOnly = [{ source: "hero-big-word@1", componentTree: [n("s", "section", {}, [n("h", "heading", { level: "h1" })])] }];
    expect(applyStoreBanner(textOnly, BANNER)).toBe(textOnly);
    const late = [{ componentTree: [] }, { componentTree: [] }, photoHero];
    expect(applyStoreBanner(late, BANNER)).toBe(late);
  });
});
