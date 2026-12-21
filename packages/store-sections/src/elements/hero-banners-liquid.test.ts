import { describe, expect, it } from "vitest";
import { storeContext } from "../code/from-tree/store.test-lib";
import { renderCodePreview } from "../code/preview-code.server";
import { joinSectionFile } from "../code/section-file";
import { renderCodeHtml } from "../code/render-code.server";
import type { CodeNodeProps } from "../code/code-node";
import type { SectionInstance } from "../config/schema";
import { DEFAULT_TEMPLATE } from "../templates/catalog";
import { classicHeroSection } from "../templates/classic/liquid";
import { kitSections } from "../templates/kit/compose";
import { heroEditorial } from "../templates/kit/sections/hero-editorial";
import { heroFull } from "../templates/kit/sections/hero-full";
import { heroMosaic } from "../templates/kit/sections/hero-mosaic";
import { heroSplit } from "../templates/kit/sections/hero-split";
import { promoTiles } from "../templates/kit/sections/promo-tiles";
import { applyHeroBanners, findHeroBanners, heroBannerSrcs, MAX_HERO_BANNERS, withHeroBanners, withLiquidHeroAlt } from "./hero-banners";
import { withStoreHeroBanners } from "./hero-banners-store";

/**
 * Store banner on a Liquid kit hero (F-146h): Tallaby Classic v11 opens with
 * the kit `hero-slideshow`, other themes with `hero-split`, `hero-full`,
 * `hero-editorial` or `hero-mosaic`.
 */
const kit = kitSections("t");
const notHero = () => false;
const code = (section: SectionInstance) => section.componentTree![0]!.children[0]!.props as CodeNodeProps;
const PHOTO = "https://cdn.example.com/products/s/2026-12-15/a.webp";
const PHOTO2 = "https://cdn.example.com/products/s/2026-12-15/b.webp";
const MP4 = "https://cdn.example.com/products/s/2026-12-15/clip.mp4";
const slidePhotos = (section: SectionInstance) => code(section).blocks.map((block) => block.settings.image);

describe("Tallaby Classic v11's Liquid slideshow hero", () => {
  const hero = classicHeroSection();
  const original = code(hero).blocks.map((block) => block.settings.image as string);

  it("is the home's hero, one banner per slide, at most the schema's max_blocks", () => {
    expect(original.length).toBeGreaterThan(1);
    expect(findHeroBanners([hero], notHero)).toEqual({
      sectionId: hero.id,
      kind: "carousel",
      imageIds: code(hero).blocks.map((block) => block.id),
      srcs: original,
      engine: "liquid",
      max: 6,
    });
  });

  it("is found on the default template's home page", () => {
    const home = DEFAULT_TEMPLATE.config().pages.find((page) => page.isHome)!;
    expect(findHeroBanners(home.content.sections, notHero)).toMatchObject({ engine: "liquid", kind: "carousel" });
  });

  it("replaces, drops and adds slides as blocks, keeping each slide's copy", () => {
    const one = applyHeroBanners([hero], findHeroBanners([hero], notHero)!, [PHOTO])[0]!;
    expect(slidePhotos(one)).toEqual([PHOTO]);
    expect(code(one).blocks[0]!.settings.heading).toEqual(code(hero).blocks[0]!.settings.heading);
    // The old photo's description goes with it; an unchanged photo keeps its own.
    expect(code(one).blocks[0]!.settings.image_alt).toEqual({ ar: "", en: "" });
    const same = applyHeroBanners([hero], findHeroBanners([hero], notHero)!, [original[0]!])[0]!;
    expect(code(same).blocks[0]!.settings.image_alt).toEqual(code(hero).blocks[0]!.settings.image_alt);

    const wanted = [PHOTO, PHOTO2, PHOTO, PHOTO2, PHOTO];
    const grown = applyHeroBanners([hero], findHeroBanners([hero], notHero)!, wanted)[0]!;
    expect(slidePhotos(grown)).toEqual(wanted);
    const ids = code(grown).blocks.map((block) => block.id);
    expect(new Set(ids).size).toBe(ids.length);
    // A new slide clones the last one (its words and link too).
    expect(code(grown).blocks[4]!.settings.link).toEqual(code(hero).blocks.at(-1)!.settings.link);
    // The section is untouched apart from its blocks.
    expect(code(grown).settings).toEqual(code(hero).settings);
    expect(hero.componentTree![0]!.children[0]!.props).toEqual(code(classicHeroSection()));
  });

  it("never goes past the schema's max_blocks", () => {
    const many = Array.from({ length: MAX_HERO_BANNERS }, (_, i) => `https://cdn.example.com/${i}.webp`);
    const found = findHeroBanners([hero], notHero)!;
    expect(heroBannerSrcs(found, many)).toHaveLength(6);
    expect(code(applyHeroBanners([hero], found, many)[0]!).blocks).toHaveLength(6);
  });

  it("drops the slide's phone crop, so phones show the banner too", () => {
    const withTall = { ...hero, componentTree: structuredClone(hero.componentTree) } as SectionInstance;
    code(withTall).blocks[0]!.settings.image_tall = "https://cdn.example.com/tall.webp";
    const out = applyHeroBanners([withTall], findHeroBanners([withTall], notHero)!, [PHOTO])[0]!;
    expect(code(out).blocks[0]!.settings).toMatchObject({ image: PHOTO });
    expect(code(out).blocks[0]!.settings.image_tall).toBeUndefined();
  });

  it("keeps videos and photos in slide order, bypassing photo resizing for MP4s", () => {
    const found = findHeroBanners([hero], notHero)!;
    expect(heroBannerSrcs(found, [MP4, PHOTO])).toEqual([MP4, PHOTO]);
    const [mixed] = withHeroBanners([hero], [MP4, PHOTO], notHero);
    expect(slidePhotos(mixed!)).toEqual([MP4, PHOTO]);
    const resized: string[] = [];
    const ctx = storeContext("en");
    const html = renderCodeHtml(mixed!.componentTree![0]!.children[0]!, { ...ctx, optimizeImage: (src) => {
      resized.push(src);
      return { src };
    } });
    expect(html).toMatch(/<video[^>]* autoplay muted loop playsinline/);
    expect(html).toContain(MP4);
    expect(html).toContain(PHOTO);
    expect(html).not.toContain("<picture><video");
    expect(resized).toContain(PHOTO);
    expect(resized).not.toContain(MP4);
  });

  it("renders an all-video slideshow in the editor preview", () => {
    const props = code(withStoreHeroBanners([hero], [MP4])[0]!);
    const preview = renderCodePreview({
      nodeId: "hero1",
      file: joinSectionFile({ ...props, css: props.css ?? "" }),
      settings: props.settings,
      blocks: props.blocks,
      locale: "en",
      pageType: "page",
      storeId: "store-a",
      store: { name: "Store", url: "https://x.tallaby.com" },
      currency: "EGP",
      catalog: { products: {}, categories: [] },
      imageUrl: (path) => path,
    });
    expect(preview.issues).toEqual([]);
    expect(preview.html).toMatch(/<video[^>]* autoplay muted loop playsinline/);
    expect(preview.html).toContain(MP4);
    expect(preview.html).not.toMatch(/<img[^>]*\.mp4/);
  });

  it("wins at render (storefront and editor canvas), and is stable once applied", () => {
    const sections = [hero];
    const out = withStoreHeroBanners(sections, [PHOTO, PHOTO2]);
    expect(slidePhotos(out[0]!)).toEqual([PHOTO, PHOTO2]);
    expect(withStoreHeroBanners(out, [PHOTO, PHOTO2])).toBe(out);
    expect(withStoreHeroBanners(sections, null)).toBe(sections);
    expect(withStoreHeroBanners(sections, original)).toBe(sections);
  });
});

describe("a single-photo Liquid kit hero", () => {
  const split = kit("hero", heroSplit(), { image: "https://cdn.example.com/own.webp", image_tall: "https://cdn.example.com/own-tall.webp", heading: "Hi" });

  it("reads its photo as one fixed banner", () => {
    expect(findHeroBanners([split], notHero)).toEqual({
      sectionId: split.id,
      kind: "fixed",
      imageIds: ["image"],
      srcs: ["https://cdn.example.com/own.webp"],
      engine: "liquid",
    });
  });

  it("writes the banner into its image setting and drops the phone crop", () => {
    const out = withStoreHeroBanners([split], [PHOTO])[0]!;
    expect(code(out).settings).toMatchObject({ image: PHOTO, heading: { ar: "Hi", en: "Hi" } });
    expect(code(out).settings.image_tall).toBeUndefined();
    expect(withStoreHeroBanners([out], [PHOTO])[0]).toBe(out);
  });

  it("plays an MP4 in a fixed slot and switches back to an image", () => {
    const [video] = withStoreHeroBanners([split], [MP4]);
    expect(findHeroBanners([video!], notHero)!.srcs).toEqual([MP4]);
    const draw = (section: SectionInstance) => renderCodeHtml(section.componentTree![0]!.children[0]!, storeContext("ar"));
    expect(draw(video!)).toMatch(/<video[^>]* autoplay muted loop playsinline/);
    const [photo] = withStoreHeroBanners([video!], [PHOTO]);
    expect(draw(photo!)).toContain(PHOTO);
    expect(draw(photo!)).not.toContain("<video");
  });

  it("is not a banner hero without a photo", () => {
    expect(findHeroBanners([kit("hero", heroSplit(), {})], notHero)).toBeNull();
  });

  it("plays a video banner in hero-full, and turns back into a photo", () => {
    const full = kit("hero", heroFull(), { image: "https://cdn.example.com/own.webp" });
    expect(findHeroBanners([full], notHero)).toMatchObject({ kind: "fixed", imageIds: ["image"] });
    const video = withStoreHeroBanners([full], [MP4])[0]!;
    expect(code(video).settings).toMatchObject({ media: "video", video: MP4, image: "https://cdn.example.com/own.webp" });
    expect(findHeroBanners([video], notHero)!.srcs).toEqual([MP4]);
    const photo = withStoreHeroBanners([video], [PHOTO])[0]!;
    expect(code(photo).settings).toMatchObject({ media: "image", image: PHOTO });
  });

  it("fills hero-editorial's two photos and hero-mosaic's main photo and tiles in order", () => {
    const editorial = kit("hero", heroEditorial(), { image: "https://cdn.example.com/1.webp", image_2: "https://cdn.example.com/2.webp" });
    expect(findHeroBanners([editorial], notHero)).toMatchObject({ kind: "fixed", imageIds: ["image", "image_2"] });
    expect(code(withStoreHeroBanners([editorial], [PHOTO, PHOTO2])[0]!).settings).toMatchObject({ image: PHOTO, image_2: PHOTO2 });

    const mosaic = kit("hero", heroMosaic(), { image: "https://cdn.example.com/1.webp" }, [{ type: "tile", settings: { image: "https://cdn.example.com/t.webp" } }]);
    const found = findHeroBanners([mosaic], notHero)!;
    expect(found).toMatchObject({ kind: "fixed", imageIds: ["image", "tile:tile-1"], srcs: ["https://cdn.example.com/1.webp", "https://cdn.example.com/t.webp"] });
    const out = applyHeroBanners([mosaic], found, [PHOTO, PHOTO2])[0]!;
    expect(code(out).settings.image).toBe(PHOTO);
    expect(code(out).blocks[0]!.settings.image).toBe(PHOTO2);
  });

  it("never takes another Liquid section with photos for the hero", () => {
    const tiles = kit("promo", promoTiles(), {}, [{ type: "tile", settings: { image: PHOTO } }]);
    expect(findHeroBanners([tiles], notHero)).toBeNull();
  });
});

describe("withLiquidHeroAlt", () => {
  it("describes every banner photo of a Liquid hero, and leaves other sections alone", () => {
    const hero = classicHeroSection();
    const other = kit("promo", promoTiles(), {}, [{ type: "tile", settings: { image: PHOTO } }]);
    const alt = { ar: "رياضة", en: "Sports" };
    const out = withLiquidHeroAlt([hero, other], findHeroBanners([hero], notHero)!, alt);
    expect(code(out[0]!).blocks.map((block) => block.settings.image_alt)).toEqual(code(hero).blocks.map(() => alt));
    expect(out[1]).toBe(other);
  });
});
