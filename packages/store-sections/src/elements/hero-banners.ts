import type { CodeNodeProps } from "../code/code-node";
import { MAX_BLOCKS, normalizeBlocks, normalizeSettings, type SectionSchema, type StoredBlock } from "../code/section-schema";
import type { ComponentNode, SectionInstance } from "../config/schema";
import { recommendedImageSize, type RecommendedImageSize } from "./image-size";

/**
 * Website › Design "Store banner" (owner, 2026-10-31): the photos of the
 * home page's hero, edited as a list. Shown only when the home page has a
 * hero with photos. A carousel hero gives one banner per slide (add and
 * remove clone or drop slides); any other hero gives its fixed photos
 * (`role: "image"`).
 *
 * "Design always wins" (owner, 2026-12-02): once saved on Website › Design,
 * the list is `stores.settings.heroBanners`, and the storefront (live site and
 * verified builder preview) and the website editor draw the home hero with it
 * (`withHeroBanners`), whatever photos the hero itself has. A store that never
 * saved banners there keeps the hero's own photos. No React and no design
 * catalog here (the dashboard client and both apps' servers share it): the
 * caller says which design ids are not heroes.
 *
 * A banner can be a video file (an `.mp4` link, owner 2026-12-08): its photo
 * node becomes a background `video` node (muted, autoplay, loop, no controls)
 * with the same id, style and role, marked `heroBanner` so it stays a banner
 * slot and turns back into a photo when a photo is chosen again.
 *
 * A Liquid kit hero (F-146h; Tallaby Classic since v11 and every Liquid theme)
 * is a `custom-section` holding one `code` element, so its photos are settings
 * and blocks, not nodes: see "Liquid heroes" below.
 */

export type HeroBanners = {
  /** The hero section's instance id on the home page. */
  sectionId: string;
  /** `carousel`: one banner per slide, the list can grow and shrink. `fixed`: the hero's own photos. */
  kind: "carousel" | "fixed";
  /** Image node ids, in order (the slide's photo for a carousel). */
  imageIds: string[];
  /** Each slot's banner: a photo URL, or a video file URL (`isHeroBannerVideo`). */
  srcs: string[];
  /** What to tell the seller to upload, from the first photo's ratio. */
  size?: RecommendedImageSize;
  /**
   * Set for a Liquid kit hero: `imageIds` are then its photo slots (a slide's
   * block id for a carousel; `image`, `image_2` or `tile:<block id>` for a
   * fixed hero), not node ids.
   */
  engine?: "liquid";
  /** Most banners a carousel takes, when fewer than MAX_HERO_BANNERS (a Liquid slideshow's `max_blocks`). */
  max?: number;
  /** False when the hero can't play a video banner (a Liquid slide or photo setting): a video banner keeps the hero's own photo there. */
  video?: boolean;
};

/** Most slides a carousel hero takes from this list. */
export const MAX_HERO_BANNERS = 8;

/** Only the first sections can be the hero (an announcement bar may come first). */
const HERO_SEARCH_DEPTH = 2;

const walk = (nodes: readonly ComponentNode[], visit: (node: ComponentNode) => void) => {
  for (const node of nodes) {
    visit(node);
    walk(node.children ?? [], visit);
  }
};

const find = (nodes: readonly ComponentNode[], test: (node: ComponentNode) => boolean): ComponentNode | undefined => {
  let found: ComponentNode | undefined;
  walk(nodes, (node) => {
    if (!found && test(node)) found = node;
  });
  return found;
};

/** A banner that is a video file (an `.mp4` link): the hero plays it muted and looping, like a cover photo. */
export function isHeroBannerVideo(src: string): boolean {
  return /.mp4$/i.test(src.split(/[?#]/)[0] ?? "");
}

/** A banner slot: a photo, or a photo a video banner replaced. */
const isImage = (node: ComponentNode) => node.type === "image" || (node.type === "video" && node.props.heroBanner === true);
const str = (value: unknown) => (typeof value === "string" ? value : "");
const srcOf = (node: ComponentNode) => (node.type === "video" ? str(node.props.url) : str(node.props.src));

/** The props only a video banner has, dropped when it turns back into a photo. */
const VIDEO_BANNER_PROPS = ["url", "background", "autoplay", "muted", "loop", "controls", "poster", "heroBanner"] as const;

/** The slot showing `src`: a background video for a video file, else a photo (its alt, role and style kept). */
function asBanner(node: ComponentNode, src: string): ComponentNode {
  if (isHeroBannerVideo(src)) {
    const { src: _photo, ...props } = node.props;
    return { ...node, type: "video", props: { ...props, url: src, background: true, autoplay: true, muted: true, loop: true, controls: false, poster: "", heroBanner: true } };
  }
  if (node.type !== "video") return { ...node, props: { ...node.props, src } };
  const props: Record<string, unknown> = { ...node.props, src };
  for (const key of VIDEO_BANNER_PROPS) delete props[key];
  return { ...node, type: "image", props };
}

/** The slide's main photo: its `role: "image"` photo, else its first photo. */
const slidePhoto = (slide: ComponentNode) => find([slide], (n) => isImage(n) && n.props.role === "image") ?? find([slide], isImage);

const sizeOf = (photo: ComponentNode) => {
  const size = recommendedImageSize(photo);
  return size ? { size } : {};
};

/** The design id a section started from (`hero-carousel@1` → `hero-carousel`). */
const designIdOf = (section: SectionInstance) => section.source?.split("@")[0];

/**
 * The home page's hero photos, or null when it has none (a video hero, a
 * text-only hero, or no hero). `isNotHero(designId)` is true for designs of
 * another category; such sections are skipped.
 */
export function findHeroBanners(sections: readonly SectionInstance[], isNotHero: (designId: string) => boolean): HeroBanners | null {
  for (const section of sections.slice(0, HERO_SEARCH_DEPTH)) {
    const tree = section.componentTree;
    const designId = designIdOf(section);
    if (!tree?.length || (designId && isNotHero(designId))) continue;

    const code = liquidHeroCode(section);
    if (code) {
      const hero = findLiquidHero(section.id, code);
      if (hero) return hero;
      continue;
    }

    const carousel = find(tree, (n) => n.type === "carousel");
    if (carousel) {
      const photos = carousel.children.map(slidePhoto).filter((n): n is ComponentNode => Boolean(n));
      if (photos.length) return { sectionId: section.id, kind: "carousel", imageIds: photos.map((n) => n.id), srcs: photos.map(srcOf), ...sizeOf(photos[0]!) };
    }

    const photos: ComponentNode[] = [];
    walk(tree, (n) => {
      if (isImage(n) && n.props.role === "image") photos.push(n);
    });
    if (photos.length) return { sectionId: section.id, kind: "fixed", imageIds: photos.map((n) => n.id), srcs: photos.map(srcOf), ...sizeOf(photos[0]!) };
  }
  return null;
}

const setSrc = (node: ComponentNode, ids: ReadonlyMap<string, string>): ComponentNode => {
  const src = ids.get(node.id);
  const next = src === undefined ? node : asBanner(node, src);
  return { ...next, children: (node.children ?? []).map((child) => setSrc(child, ids)) };
};

/** A copy of `node` with fresh ids (`<id>-b<n>`, cut to the 64-character id limit). */
const cloneWithIds = (node: ComponentNode, suffix: string, imageId: string, src: string): ComponentNode => {
  const id = `${node.id.slice(0, 60 - suffix.length)}-${suffix}`;
  const next = node.id === imageId ? asBanner(node, src) : node;
  return { ...next, id, children: (node.children ?? []).map((child) => cloneWithIds(child, suffix, imageId, src)) };
};

/** Every node id in the sections, so new slide ids never collide. */
const allIds = (sections: readonly SectionInstance[]) => {
  const ids = new Set<string>();
  for (const section of sections) walk(section.componentTree ?? [], (n) => ids.add(n.id));
  return ids;
};

/**
 * The home sections with the hero showing `srcs`. A fixed hero keeps its
 * photo count (`srcs` fills it in order). A carousel keeps one slide per
 * banner: existing photo slides are reused in order, extra ones are dropped,
 * and new banners clone the last photo slide (its text and style too).
 * Slides without a photo stay where they are.
 */
export function applyHeroBanners(sections: readonly SectionInstance[], hero: HeroBanners, srcs: readonly string[]): SectionInstance[] {
  return sections.map((section) => {
    if (section.id !== hero.sectionId || !section.componentTree) return section;
    if (hero.engine === "liquid") return applyLiquidHero(section, hero, srcs);
    if (hero.kind === "fixed") {
      const ids = new Map(hero.imageIds.map((id, i) => [id, srcs[i] ?? ""] as const));
      return { ...section, componentTree: section.componentTree.map((node) => setSrc(node, ids)) };
    }
    const taken = allIds(sections);
    const rebuild = (node: ComponentNode): ComponentNode => {
      if (node.type !== "carousel") return { ...node, children: (node.children ?? []).map(rebuild) };
      const wanted = srcs.slice(0, MAX_HERO_BANNERS);
      const children: ComponentNode[] = [];
      let used = 0;
      let last: { slide: ComponentNode; imageId: string } | undefined;
      for (const slide of node.children) {
        const photo = slidePhoto(slide);
        if (!photo) {
          children.push(slide);
          continue;
        }
        last = { slide, imageId: photo.id };
        if (used >= wanted.length) continue;
        children.push(setSrc(slide, new Map([[photo.id, wanted[used]!]])));
        used += 1;
      }
      for (let n = 1; used < wanted.length && last; n += 1) {
        const suffix = `b${n}`;
        if (taken.has(`${last.slide.id.slice(0, 60 - suffix.length)}-${suffix}`)) continue;
        children.push(cloneWithIds(last.slide, suffix, last.imageId, wanted[used]!));
        used += 1;
      }
      return { ...node, children };
    };
    return { ...section, componentTree: section.componentTree.map(rebuild) };
  });
}

/**
 * The banner list as this hero takes it. A fixed hero keeps its photo count,
 * and a missing banner keeps the hero's own photo (the hero may have changed
 * since the banners were saved). A carousel takes the list, at most
 * MAX_HERO_BANNERS.
 */
export function heroBannerSrcs(hero: HeroBanners, banners: readonly string[]): string[] {
  // A hero that can't play a video keeps its own photo where a video banner is (a carousel drops it).
  const usable = (src: string | undefined) => (src && (hero.video !== false || !isHeroBannerVideo(src)) ? src : "");
  if (hero.kind === "fixed") return hero.imageIds.map((_, i) => usable(banners[i]) || hero.srcs[i] || "");
  return banners.filter((src) => usable(src)).slice(0, hero.max ?? MAX_HERO_BANNERS);
}

const sameList = (a: readonly string[], b: readonly string[]) => a.length === b.length && a.every((value, i) => value === b[i]);

/**
 * The home sections with the store's saved banners in the hero ("Design
 * always wins"). Returns `sections` itself (same reference) when there are no
 * banners, no hero with photos (a video or text-only hero, or no hero), or the
 * hero already shows exactly these banners.
 */
export function withHeroBanners(
  sections: readonly SectionInstance[],
  banners: readonly string[] | null | undefined,
  isNotHero: (designId: string) => boolean,
): readonly SectionInstance[] {
  if (!banners?.length) return sections;
  const hero = findHeroBanners(sections, isNotHero);
  if (!hero) return sections;
  const srcs = heroBannerSrcs(hero, banners);
  if (!srcs.length || sameList(srcs, hero.srcs)) return sections;
  return applyHeroBanners(sections, hero, srcs);
}

// ── Liquid heroes (F-146h) ──
//
// A Liquid hero is known by its schema's shape, not by its `source` tag: a
// template's sections carry no tag (only library inserts do,
// `liquid:<entry>@<hash>`), and a store keeps its own copy of whichever kit
// file it got, so the setting ids the kit heroes share are what stays true
// across copies:
// - a carousel: a `slide` block type with an `image` photo setting (kit `hero-slideshow`);
// - a fixed hero: an `image` photo setting plus the heroes' own `button2_style`
//   (`heroSettings` of `hero-split`, `hero-full` and `hero-editorial`), or plus
//   the `word` text and `tile` photo blocks of `hero-mosaic`.
// No other kit section has either shape (`hero-banners-liquid.test.ts`). New
// values go through the schema (`normalizeSettings`, `normalizeBlocks`), as
// every stored code element's do.

type SettingDefs = SectionSchema["settings"];
type LiquidHeroCode = { props: CodeNodeProps; kind: HeroBanners["kind"] };

const hasSetting = (defs: SettingDefs, id: string, type: string) => defs.some((def) => def.type === type && "id" in def && def.id === id);
const hasPhotoBlock = (schema: SectionSchema, type: string) => {
  const def = schema.blocks.find((block) => block.type === type);
  return Boolean(def && hasSetting(def.settings, "image", "image_picker"));
};

/** The section's code element props and hero kind, when the section is a Liquid kit hero. */
function liquidHeroCode(section: SectionInstance): LiquidHeroCode | undefined {
  const root = section.componentTree?.length === 1 ? section.componentTree[0] : undefined;
  const node = root?.type === "section" && root.children.length === 1 ? root.children[0] : undefined;
  if (node?.type !== "code") return undefined;
  const raw = node.props as Partial<CodeNodeProps>;
  const schema = raw.schema;
  if (!schema || !Array.isArray(schema.settings) || !Array.isArray(schema.blocks)) return undefined;
  const props = { ...raw, schema, settings: raw.settings ?? {}, blocks: Array.isArray(raw.blocks) ? raw.blocks : [] } as CodeNodeProps;
  if (hasPhotoBlock(schema, "slide")) return { props, kind: "carousel" };
  if (!hasSetting(schema.settings, "image", "image_picker")) return undefined;
  if (hasSetting(schema.settings, "button2_style", "select")) return { props, kind: "fixed" };
  if (hasSetting(schema.settings, "word", "text") && hasPhotoBlock(schema, "tile")) return { props, kind: "fixed" };
  return undefined;
}

/** `hero-full` plays a video file as its background (`media: "video"` and `video`). */
const playsVideo = (schema: SectionSchema) => hasSetting(schema.settings, "video", "video_url") && hasSetting(schema.settings, "media", "select");

/** A photo slot's picture: the photo, else its phone crop. */
const photoOf = (settings: Record<string, unknown>) => str(settings.image) || str(settings.image_tall);

const TILE = "tile:";

function findLiquidHero(sectionId: string, { props, kind }: LiquidHeroCode): HeroBanners | null {
  const { schema, settings, blocks } = props;
  if (kind === "carousel") {
    const slides = blocks.filter((block) => block.type === "slide" && photoOf(block.settings));
    if (!slides.length) return null;
    // Slides without a photo stay and count against the schema's block cap.
    const room = Math.min(schema.max_blocks ?? MAX_BLOCKS, MAX_BLOCKS) - (blocks.length - slides.length);
    return {
      sectionId,
      kind,
      imageIds: slides.map((block) => block.id),
      srcs: slides.map((block) => photoOf(block.settings)),
      engine: "liquid",
      ...(room < MAX_HERO_BANNERS && { max: Math.max(room, 1) }),
      video: false,
    };
  }
  const video = playsVideo(schema);
  const slots: [string, string][] = [];
  const main = video && settings.media === "video" && str(settings.video) ? str(settings.video) : photoOf(settings);
  if (main) slots.push(["image", main]);
  if (hasSetting(schema.settings, "image_2", "image_picker") && str(settings.image_2)) slots.push(["image_2", str(settings.image_2)]);
  for (const block of blocks) if (block.type === "tile" && photoOf(block.settings)) slots.push([`${TILE}${block.id}`, photoOf(block.settings)]);
  if (!slots.length) return null;
  return { sectionId, kind, imageIds: slots.map(([id]) => id), srcs: slots.map(([, src]) => src), engine: "liquid", video };
}

/**
 * A photo slot's settings showing `src`. Its phone crop goes, so phones show
 * the banner too; a new photo also drops the old photo's description (it
 * described another picture), and the schema's empty default takes its place.
 */
const withPhoto = (settings: Record<string, unknown>, src: string) => {
  const { image_tall: _tall, image_alt: alt, ...rest } = settings;
  return { ...rest, ...(str(settings.image) === src && alt !== undefined && { image_alt: alt }), image: src };
};

/** A cloned slide's id: `<id>-b<n>`, unused and within the 40-character block id limit. */
const cloneId = (id: string, taken: ReadonlySet<string>) => {
  for (let n = 1; ; n += 1) {
    const suffix = `-b${n}`;
    const next = `${id.slice(0, 40 - suffix.length)}${suffix}`;
    if (!taken.has(next)) return next;
  }
};

/**
 * The Liquid hero showing `srcs`, as `applyHeroBanners` does for trees: a
 * fixed hero fills its slots in order; a carousel reuses its photo slides in
 * order, drops extra ones and clones the last one for new banners (its words
 * and links too). A video banner reaches only `hero-full`'s main photo.
 */
function applyLiquidHero(section: SectionInstance, hero: HeroBanners, srcs: readonly string[]): SectionInstance {
  const code = liquidHeroCode(section);
  if (!code || code.kind !== hero.kind) return section;
  const { schema } = code.props;
  let settings: Record<string, unknown> = code.props.settings;
  let blocks: StoredBlock[];

  if (hero.kind === "carousel") {
    const wanted = srcs.filter((src) => src && !isHeroBannerVideo(src)).slice(0, hero.max ?? MAX_HERO_BANNERS);
    if (!wanted.length) return section;
    const taken = new Set(code.props.blocks.map((block) => block.id));
    blocks = [];
    let used = 0;
    let last: StoredBlock | undefined;
    for (const block of code.props.blocks) {
      if (block.type !== "slide" || !photoOf(block.settings)) {
        blocks.push(block);
        continue;
      }
      last = block;
      if (used >= wanted.length) continue;
      blocks.push({ ...block, settings: withPhoto(block.settings, wanted[used]!) });
      used += 1;
    }
    for (; used < wanted.length && last; used += 1) {
      const id = cloneId(last.id, taken);
      taken.add(id);
      blocks.push({ ...last, id, settings: withPhoto(structuredClone(last.settings), wanted[used]!) });
    }
  } else {
    blocks = code.props.blocks.map((block) => ({ ...block }));
    const video = playsVideo(schema);
    hero.imageIds.forEach((slot, i) => {
      const src = srcs[i];
      if (!src) return;
      if (isHeroBannerVideo(src)) {
        // The photo stays as the video's poster.
        if (slot === "image" && video) settings = { ...settings, media: "video", video: src };
        return;
      }
      if (slot === "image") settings = { ...withPhoto(settings, src), ...(video && { media: "image" }) };
      else if (slot === "image_2") settings = { ...settings, image_2: src };
      else if (slot.startsWith(TILE)) {
        const block = blocks.find((b) => b.type === "tile" && b.id === slot.slice(TILE.length));
        if (block) block.settings = withPhoto(block.settings, src);
      }
    });
  }

  const props: CodeNodeProps = { ...code.props, settings: normalizeSettings(schema.settings, settings), blocks: normalizeBlocks(schema, blocks) };
  const root = section.componentTree![0]!;
  return { ...section, componentTree: [{ ...root, children: [{ ...root.children[0]!, props }] }] };
}

/**
 * A Liquid hero with `alt` as the description of each banner photo (a slide's,
 * the main photo's or a tile's `image_alt`; `image_2` has none). Other
 * sections, and a tree hero, are returned as they are.
 */
export function withLiquidHeroAlt(sections: readonly SectionInstance[], hero: HeroBanners, alt: { ar: string; en: string }): SectionInstance[] {
  return sections.map((section) => {
    if (hero.engine !== "liquid" || section.id !== hero.sectionId) return section;
    const code = liquidHeroCode(section);
    if (!code) return section;
    const slots = new Set(hero.imageIds);
    const blockSlot = (id: string) => (hero.kind === "carousel" ? id : `${TILE}${id}`);
    const { schema } = code.props;
    const settings = slots.has("image") && hero.kind === "fixed" ? { ...code.props.settings, image_alt: alt } : code.props.settings;
    const blocks = code.props.blocks.map((block) => (slots.has(blockSlot(block.id)) ? { ...block, settings: { ...block.settings, image_alt: alt } } : block));
    const props: CodeNodeProps = { ...code.props, settings: normalizeSettings(schema.settings, settings), blocks: normalizeBlocks(schema, blocks) };
    const root = section.componentTree![0]!;
    return { ...section, componentTree: [{ ...root, children: [{ ...root.children[0]!, props }] }] };
  });
}
