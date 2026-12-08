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
  if (hero.kind === "fixed") return hero.imageIds.map((_, i) => banners[i] || hero.srcs[i] || "");
  return banners.slice(0, MAX_HERO_BANNERS);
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
