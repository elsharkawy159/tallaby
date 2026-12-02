import { renderToStaticMarkup } from "react-dom/server";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { resolveSectionForLocale } from "../../core/locale";
import { collectCatalogQueries } from "../../core/registry";
import { DESIGNS, instantiateDesign } from "../../designs";
import { renderElementTree } from "../../elements/render";
import { storeSectionRegistry } from "../../sections";
import { codeNodeFromFile } from "../code-node.server";
import { cardButtons, formatPrice, sampleCatalog } from "../import/sample-store.test-lib";
import { joinSectionFile } from "../section-file";
import { withContent } from "./interactive.test-lib";
import { convertBlockers, treeToCode } from "./index";
import { drawCode, storeContext } from "./store.test-lib";

/** Library sections that move or hold a form, a video or a countdown (headers and footers are `chrome.ts`'s). */
const MOVING = /^(?:carousel|video|videoPlaylist|countdown|marquee|beforeAfter|hotspot|storeForm)$/;
const uses = (node: ComponentNode): boolean => MOVING.test(node.type) || node.props.countUp === true || node.children.some(uses);
const library = DESIGNS.filter((design) => design.category !== "headers" && design.category !== "footers")
  .map((design) => ({ design, instance: withContent(instantiateDesign(design, { id: "s1", defaultLocale: "ar" })) }))
  .filter(({ instance }) => instance.componentTree!.some(uses));
const byId = (id: string) => library.find(({ design }) => design.id === id)!.instance;

const convert = (instance: SectionInstance, first = false) => {
  const result = treeToCode(instance, { defaultLocale: "ar", first });
  if (!result.ok) throw new Error(result.blockers.join());
  return result.props;
};
const section = (children: ComponentNode[], style?: unknown) =>
  ({ id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "n-root", type: "section", props: { label: "Box" }, children }], ...(style ? { style } : {}) }) as SectionInstance;
const node = (type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = [], id = `n-${type}`) => ({ id, type, props, children }) as ComponentNode;
const slide = (id: string, children: ComponentNode[] = []) => node("slide", {}, children, id);

/** What a visitor reads, clicks, sees and watches. */
const content = (html: string) => ({
  text: html.replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim(),
  links: [...html.matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => m[1]!.replace(/^\/en(?=\/|$)/, "") || "/"),
  images: [...html.matchAll(/<img [^>]*?src="([^"]*)"/g)].map((m) => m[1]),
  players: [...html.matchAll(/<(?:iframe|video) [^>]*?src="([^"]*)"/g)].map((m) => m[1]),
  posters: [...html.matchAll(/(?:srcDoc|poster)="([^"]*)"/g)].map((m) => m[1]),
  fields: [...html.matchAll(/<(?:input|textarea) [^>]*?name="([^"]*)"/g)].map((m) => m[1]),
});

// Both drawings of a countdown say the same time.
beforeAll(() => void vi.useFakeTimers({ toFake: ["Date"], now: new Date("2026-12-02T12:00:00Z") }));
afterAll(() => void vi.useRealTimers());

describe("sections that move", () => {
  it("all convert", () => {
    expect(library.length).toBeGreaterThanOrEqual(43);
    expect(library.filter(({ instance }) => convertBlockers(instance).length).map(({ design, instance }) => [design.id, convertBlockers(instance)])).toEqual([]);
  });

  it("keep every text, link, photo, video and form, in both languages", () => {
    for (const { design, instance } of library) {
      const { source, css = "", schema, settings, blocks } = convert(instance);
      const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks });
      expect(saved.issues, design.id).toEqual([]);
      expect(saved.props.settings, design.id).toEqual(settings);
      expect(saved.props.blocks, design.id).toEqual(blocks);
      for (const locale of ["ar", "en"] as const) {
        const ctx = { ...storeContext(locale), ...cardButtons(locale), formatPrice: formatPrice(locale), catalog: sampleCatalog(collectCatalogQueries([instance], storeSectionRegistry), locale) };
        const before = renderToStaticMarkup(<>{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, ctx)}</>);
        const after = drawCode(saved.props, ctx);
        expect(after.cssIssues, design.id).toEqual([]);
        expect(content(after.html), `${design.id} ${locale}`).toEqual(content(before));
      }
    }
  }, 120_000);
});

describe("sliders", () => {
  it("gives the seller the pace, and only the first slide's photos load at once", () => {
    const { source, settings, schema } = convert(byId("hero-carousel-images"), true);
    expect(settings).toMatchObject({ autoplay: true, interval: 5 });
    expect(schema.settings.find((def) => def.id === "interval")).toMatchObject({ type: "range", min: 3, max: 15, default: 5 });
    expect([...source.matchAll(/loading="(\w+)"/g)].map((m) => m[1])).toEqual(["eager", "lazy", "lazy"]);
  });

  it("names its controls in the page's language, as the renderer does", () => {
    const instance = byId("hero-carousel");
    const names = (html: string) => [...html.matchAll(/aria-label="([^"]*)"/g)].map((m) => m[1]);
    for (const locale of ["ar", "en"] as const) {
      const before = renderToStaticMarkup(<>{renderElementTree(resolveSectionForLocale(instance, locale, "ar").componentTree, storeContext(locale))}</>);
      expect(names(drawCode(convert(instance), storeContext(locale)).html)).toEqual(names(before));
    }
  });

  it("marks what moves in a slide, and nothing outside one", () => {
    const source = convert(section([node("heading", { text: "Out" }, [], "out"), node("carousel", {}, [slide("a", [node("heading", { text: "In" }, [], "in")]), slide("b")])])).source;
    expect(source.match(/data-tl-slide="heading"/g)).toHaveLength(1);
  });

  it("follows the section's width, and has no controls with one slide", () => {
    const one = section([node("carousel", {}, [slide("a")])]);
    expect(convert(one).source).not.toContain("data-carousel-bar");
    expect(convert(one).css).not.toContain("padding-inline: clamp");
    expect(convert(section([node("carousel", {}, [slide("a")])], { shell: { width: "contained" } })).css).toContain("padding-inline: clamp(16px, 4vw, 48px)");
  });

  it("refuses what the runtime would take for a slide, and a second slider", () => {
    expect(convertBlockers(section([node("carousel", {}, [slide("a"), node("div")])]))).toEqual(["carousel"]);
    expect(convertBlockers(section([node("carousel")]))).toEqual(["carousel"]);
    expect(convertBlockers(section([node("carousel", {}, [slide("a")], "c1"), node("carousel", {}, [slide("b")], "c2")]))).toEqual(["carousel"]);
  });
});

describe("forms, videos and countdowns", () => {
  it("become store elements with the section's own values", () => {
    const { source, settings } = convert(section([node("storeForm", { formId: "f-1", layout: "inline" }), node("video", { url: "youtu.be/abcdefghijk", title: "Film", controls: false, loop: true, start: 5 }), node("countdown", { endsAt: "2030-01-01T10:00", caption: "Ends in" })]));
    expect(source).toContain("{% store_element 'form', form: section.settings.form, layout: 'inline', class: 'box__store-form' %}");
    expect(source).toContain("autoplay: section.settings.video_autoplay, loop: true, controls: false, start: 5, class: 'box__video' %}");
    expect(source).toMatch(/store_element 'countdown', ends_at: section\.settings\.ends_at, caption: section\.settings\.countdown_text, class: 'box__countdown', reveal: 'fade-up'/);
    expect(settings).toMatchObject({ form: "f-1", video_url: "https://www.youtube.com/watch?v=abcdefghijk", video_autoplay: false, ends_at: new Date("2030-01-01T10:00").toISOString() });
  });

  it("the section goes with its form, except in the editor", () => {
    const props = convert(section([node("heading", { text: "Join" }), node("storeForm", { formId: "form-1" })]));
    expect(drawCode(props, storeContext("en")).html).toContain("<form");
    expect(drawCode(props, { ...storeContext("en"), forms: {} }).html).toBe("");
    expect(props.source).toMatch(/^\{% if section\.settings\.form or request\.design_mode %\}/);
  });

  it("leaves a video or date not chosen yet empty", () => {
    const props = convert(section([node("heading", { text: "Soon" }), node("video"), node("countdown")]));
    expect(props.settings).not.toHaveProperty("video_url");
    expect(props.settings).not.toHaveProperty("ends_at");
    expect(drawCode(props, storeContext("en")).html).not.toMatch(/iframe|timer/);
  });

  it("a playlist's videos are blocks", () => {
    const { source, blocks, schema } = convert(byId("video-playlist"));
    expect(source).toContain("{% store_element 'video_playlist', videos: section.blocks");
    expect(schema.blocks).toMatchObject([{ type: "video", settings: [{ id: "url", type: "video_url" }, { id: "title" }, { id: "duration" }, { id: "poster" }] }]);
    expect(blocks).toHaveLength(4);
    expect(blocks[0]).toMatchObject({ id: "video-1", settings: { title: { ar: "فتح العلبة", en: "Unboxing" } } });
    const list = (id: string) => node("videoPlaylist", {}, [node("videoItem", { url: "https://youtu.be/abcdefghijk" }, [], `${id}-v`)], id);
    expect(convertBlockers(section([list("a"), list("b")]))).toEqual(["video"]);
  });
});

describe("photos, marquees and numbers", () => {
  it("a before and after needs its two photos", () => {
    const photo = (id: string) => node("div", {}, [node("image", { src: "https://a.b/c.jpg" }, [], `${id}-i`)], id);
    expect(convertBlockers(section([node("beforeAfter", {}, [photo("a")])]))).toEqual(["motion"]);
    expect(convert(section([node("beforeAfter", { start: 30 }, [photo("a"), photo("b")])])).settings).toMatchObject({ start: 30 });
  });

  it("a marquee prints its row twice, so it can't hold a form", () => {
    expect(convertBlockers(section([node("marquee", {}, [node("storeForm", { formId: "f" })])]))).toEqual(["motion"]);
    const html = drawCode(convert(byId("promo-marquee")), storeContext("en")).html;
    expect(html).toMatch(/data-marquee-copy="" aria-hidden="true" inert=""|data-marquee-copy aria-hidden="true" inert/);
  });

  it("dots that show the store's products read one list, and go with their product", () => {
    const { source, settings } = convert(byId("gallery-shop-look"));
    expect(settings.products).toEqual({ source: "newest", limit: 8 });
    expect(source.match(/assign product = section\.settings\.products\[\d\]/g)).toHaveLength(3);
    expect(convertBlockers(section([node("hotspot", { kind: "product" })]))).toEqual(["products"]);
    const empty = drawCode(convert(byId("gallery-shop-look")), storeContext("en"), true);
    expect(empty.html).not.toContain("data-sf-hotspot");
  });

  it("steps keep the marks the renderer gives them", () => {
    const instance = instantiateDesign(DESIGNS.find((design) => design.id === "image-text-steps")!, { id: "s1", defaultLocale: "ar" });
    const marks = (html: string) => [...html.matchAll(/ (data-sf-(?:step|steps|scroll|axis|track)[a-z-]*)(?:="([^"]*)")?/g)].map((m) => `${m[1]}=${m[2] ?? ""}`).sort();
    const before = renderToStaticMarkup(<>{renderElementTree(instance.componentTree, storeContext("ar"))}</>);
    expect(marks(before).length).toBeGreaterThan(8);
    expect(marks(drawCode(convert(instance), storeContext("ar")).html)).toEqual(marks(before));
  });

  it("refuses a section whose cards slide sideways with the scroll", () => {
    const cards = node("grid", {}, Array.from({ length: 5 }, (_, i) => node("card", {}, [node("text", { text: "x" }, [], `t${i}`)], `c${i}`)));
    const pinned = section([node("container", {}, [cards])], { shell: { scrollEffect: "horizontal" } });
    expect(convertBlockers(pinned)).toEqual(["motion"]);
    expect(convertBlockers({ ...pinned, style: { shell: { scrollEffect: "fade-exit" } } } as SectionInstance)).toEqual([]);
  });

  it("counts only a number, and only where the renderer does", () => {
    const stat = (props: Record<string, unknown>) => convert(section([node("text", props)])).source;
    expect(stat({ role: "value", countUp: true, text: "25K+" })).toContain("data-sf-count-live");
    expect(stat({ role: "value", countUp: true, text: "Many" })).not.toContain("data-sf-count");
    expect(stat({ countUp: true, text: "25" })).not.toContain("data-sf-count");
  });
});
