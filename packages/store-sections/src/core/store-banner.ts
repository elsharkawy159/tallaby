/**
 * The store banner on the storefront hero (owner, 2026-11-29): when the seller
 * has set a banner (`stores.banner_url`, Website › Design), the home page hero
 * shows it instead of its own photo or video, even the template's default one.
 * Applied at render time only, so drafts, live revisions and the editor keep
 * their own nodes; ids stay the same, so the page styles still match.
 *
 * The hero is one of the first two sections (an announcement bar may come
 * first): a `hero-*` design, or a section with no hero design id that holds the
 * page's `h1`. Its main media is, in this order, the first carousel slide's
 * photo, the first `role: "image"` photo, or the first video, which becomes its
 * poster alone (a video with no link draws only its poster).
 */

type Node = {
  id: string;
  type: string;
  props: Record<string, unknown>;
  children: Node[];
};

type Section = { source?: string | null; componentTree?: Node[] | null };

const HERO_SEARCH_DEPTH = 2;

const walk = (nodes: readonly Node[], visit: (node: Node) => void) => {
  for (const node of nodes) {
    visit(node);
    walk(node.children ?? [], visit);
  }
};

const find = (nodes: readonly Node[], test: (node: Node) => boolean): Node | undefined => {
  let found: Node | undefined;
  walk(nodes, (node) => {
    if (!found && test(node)) found = node;
  });
  return found;
};

const isImage = (node: Node) => node.type === "image";
const designIdOf = (section: Section) => section.source?.split("@")[0];

function isHero(section: Section): boolean {
  const tree = section.componentTree;
  if (!tree?.length) return false;
  const designId = designIdOf(section);
  if (designId?.startsWith("hero")) return true;
  return Boolean(find(tree, (n) => n.type === "heading" && n.props.level === "h1"));
}

/** The node whose picture becomes the banner, or undefined. */
function heroMedia(tree: readonly Node[]): Node | undefined {
  const carousel = find(tree, (n) => n.type === "carousel");
  const slide = carousel?.children[0];
  if (slide) {
    const photo = find([slide], (n) => isImage(n) && n.props.role === "image") ?? find([slide], isImage);
    if (photo) return photo;
  }
  return find(tree, (n) => isImage(n) && n.props.role === "image") ?? find(tree, (n) => n.type === "video");
}

/** Drops per-locale overrides of `keys`, so the banner shows in every language. */
function withoutTranslated(props: Record<string, unknown>, keys: readonly string[]): Record<string, unknown> {
  const translations = props.translations;
  if (!translations || typeof translations !== "object") return props;
  const cleaned = Object.fromEntries(
    Object.entries(translations as Record<string, unknown>).map(([locale, values]) => {
      if (!values || typeof values !== "object") return [locale, values];
      const rest = { ...(values as Record<string, unknown>) };
      for (const key of keys) delete rest[key];
      return [locale, rest];
    }),
  );
  return { ...props, translations: cleaned };
}

function bannerProps(node: Node, bannerUrl: string, alt: string): Record<string, unknown> {
  if (node.type === "video") return { ...withoutTranslated(node.props, ["url", "poster"]), url: "", poster: bannerUrl };
  return { ...withoutTranslated(node.props, ["src", "alt"]), src: bannerUrl, alt };
}

const replaceNode = (nodes: readonly Node[], id: string, props: Record<string, unknown>): Node[] =>
  nodes.map((node) =>
    node.id === id ? { ...node, props } : { ...node, children: replaceNode(node.children ?? [], id, props) },
  );

/**
 * The home page sections with the hero's main photo or video replaced by the
 * store banner. Returns `sections` itself when there is no banner, no hero or
 * no media, or the hero already shows it.
 */
export function applyStoreBanner<S extends Section>(sections: S[], bannerUrl: string | null | undefined, alt = ""): S[] {
  const url = bannerUrl?.trim();
  if (!url || !/^https:\/\//.test(url)) return sections;
  const index = sections.slice(0, HERO_SEARCH_DEPTH).findIndex(isHero);
  if (index < 0) return sections;
  const hero = sections[index]!;
  const tree = hero.componentTree ?? [];
  const media = heroMedia(tree);
  if (!media) return sections;
  const current = media.type === "video" ? (media.props.url ? null : media.props.poster) : media.props.src;
  if (current === url) return sections;
  const next = [...sections];
  next[index] = { ...hero, componentTree: replaceNode(tree, media.id, bannerProps(media, url, alt)) };
  return next;
}
