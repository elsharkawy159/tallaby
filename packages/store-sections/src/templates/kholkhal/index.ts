/**
 * Kholkhal (accessories, the hair-accessories niche template; one template
 * per niche, ROADMAP F-90, `docs/systems/one-template-per-niche.md`): claw
 * clips, scrunchies, headbands and pins for a young shop at pocket-money
 * prices. White paper for the product stage, a lilac tint, a cherry red for
 * actions and a butter yellow for the promise band; Lemonada headings (round
 * and bouncy, like a scrunchie) over Rubik; soft 18px corners. Built from
 * section library designs (`fromLibrary`).
 *
 * v3 (2026-11-11): rebuilt look-first around the pieces. Home, nine sections:
 *   1. `hero-carousel`               three colour stories (everyday clips,
 *                                    claw clips, small gifts); the page's
 *                                    one moment is the slides changing
 *   2. `categories-chips`            four photo cards with a piece count
 *   3. `products-minimal`            ten best sellers on the white stage
 *   4. `about-split-story`           every clip tested, every order tied
 *                                    with a bow (the photo's scroll zoom is
 *                                    off: only its reveal moves)
 *   5. `products-category-carousel`  the store's 1st category (claw clips)
 *   6. `finder-sentence`             shop by hair type: three ready-made
 *                                    searches ("a big claw clip for thick
 *                                    hair under EGP 250"), the trade's own
 *                                    section
 *   7. `products-campaign`           the store's 2nd category (scrunchies)
 *                                    beside a fabric photo: the photo-led
 *                                    product row
 *   8. `features-ticker`             four promises on the butter band
 *   9. `newsletter-classic`          one row on the lilac panel
 * Chrome: `header-classic` (one announcement line, pill menu) and
 * `footer-centered` (the cherry close). Eyebrows are set in sentence case,
 * never capitals.
 *
 * Content: the `hair-accessories` pack is Kholkhal's own shop ("Fyonka"):
 * the look's default content and demo are the pack's, so the template and
 * the niche's edition are one store.
 *
 * Niche content kit (F-139e4): every slot the look requires is a kit slot.
 * The finder is not in the kit, so it is optional: without it, sections 5 and
 * 6 are left out (the story stays the break between the best sellers and the
 * campaign row). The story's second paragraph (`custom.story-more`) falls
 * back to the about page's (`about.more`).
 *
 * Guard: `kholkhal.v2.json` was captured from the v2 look (a gold-plated
 * jewellery shop) before any edit. v3 is a deliberate redesign, so its
 * fixture is a new capture (`kholkhal.v3.json`) and the v2 one is deleted
 * (`../editions/look-guard.test.ts`).
 *
 * Photos: the pack's (see its header): the generated hero slides, tiles,
 * campaign, story and about page (2026-11-15,
 * `editions/hair-accessories/scene-*`; the fixture was recaptured at v3 for
 * the photo and alt swap only); products are the pack's white packshots. No
 * people, hair on a head, hands, logos or lettering.
 */
import { getDesign, type Design } from "../../designs";
import { L } from "../../designs/_kit";
import type { ElementIconName } from "../../elements/registry";
import type { NodeTemplate } from "../../elements/tree";
import { fromLibrary, type LibraryPatch } from "../_library";
import { aboutStory, contactPage, faqPage, pageHeader } from "../_pages";
import { copyrightLine, editionTemplate, initialOf, primaryHref, type LookParts } from "../editions/apply";
import { HAIR_ACCESSORIES } from "../editions/packs/jewelry/hair-accessories";
import type { LookContent, LookDefaults, LookJourney } from "../editions/types";
import { templatePreview } from "../preview";

export const KHOLKHAL_KEY = "kholkhal";

const lib = (id: string, patch: LibraryPatch = {}): Design => fromLibrary(KHOLKHAL_KEY, getDesign(id)!, { corners: 18, ...patch });

/**
 * A library design with its nodes changed in tree order (all nodes, or those
 * of one type), for what a `nodes` patch cannot reach: nodes with no layer
 * label (eyebrows, headings, icons) or a node's motion. The tree keeps its
 * shape, only props, styles and motion change.
 */
function retouch(design: Design, type: string | undefined, change: (node: NodeTemplate, index: number) => NodeTemplate): Design {
  return {
    ...design,
    tree: (t) => {
      let index = 0;
      const visit = (node: NodeTemplate): NodeTemplate => {
        const next = type === undefined || node.type === type ? change(node, index++) : node;
        return next.children ? { ...next, children: next.children.map(visit) } : next;
      };
      return visit(design.tree(t));
    },
  };
}

/** Eyebrows in sentence case: the library sets hero eyebrows in tracked capitals. */
const calm = (design: Design): Design =>
  retouch(design, undefined, (node) =>
    node.props?.role === "eyebrow" ? { ...node, style: { ...node.style, textTransform: "none", letterSpacing: "normal" } } : node,
  );

const SHOP = "/products";
const NEW = "/products?sort=newest";
const BEST = "/products?sort=popularity";
const CHEAPEST = "/products?sort=price-low";

const VIEW_ALL = L("عرض الكل", "View all");

/** The finder's sentence keys (`custom.<key>`): "I want <option N> for <finder-N-for> under <finder-N-under>". */
const FINDER_KEYS = ["finder-1-for", "finder-1-under", "finder-2-for", "finder-2-under", "finder-3-for", "finder-3-under"] as const;

/** The four promises' icons, in the order a pack writes them: delivery, cash on delivery, exchange, gift wrapping. */
const TRUST_ICONS: readonly ElementIconName[] = ["truck", "credit-card", "rotate", "gift"];

/** Kholkhal's own content is the hair-accessories pack's shop (Fyonka): one source for the template and its edition. */
const DEFAULT_CONTENT: LookDefaults = {
  ...HAIR_ACCESSORIES.copy,
  photos: {
    hero: HAIR_ACCESSORIES.photos.hero,
    banner: HAIR_ACCESSORIES.photos.banner,
    story: HAIR_ACCESSORIES.photos.story,
    ...(HAIR_ACCESSORIES.photos.about && { about: HAIR_ACCESSORIES.photos.about }),
    ...(HAIR_ACCESSORIES.photos.slides && { slides: HAIR_ACCESSORIES.photos.slides }),
    ...(HAIR_ACCESSORIES.photos.custom && { custom: HAIR_ACCESSORIES.photos.custom }),
  },
};

/** One row of four of a category's products, by the category's place in the store. */
const categoryRow = (place: number, n: number): Design =>
  lib("products-category-carousel", {
    as: `category-row-${n}`,
    text: { "عرض الكل": VIEW_ALL },
    lists: [{ offset: place - 1 }, { categoryIndex: place, limit: 4 }],
  });

/** A product list's heading and copy in the panel's ink (the library sets them on the brand colour). */
const onPanel = (node: NodeTemplate): NodeTemplate =>
  node.props?.role === "title" || node.props?.role === "subtitle" ? { ...node, style: { ...node.style, color: "foreground", opacity: 100 } } : node;

/**
 * The look: every section from a content object (`DEFAULT_CONTENT`, or an
 * edition's). Generic shop labels (New in, Best sellers, Shipping) and the
 * layout stay here; what names the trade is a slot of `c`.
 */
function look(c: LookContent, journey: LookJourney): LookParts {
  const name = c.store.name;
  const aboutName = L(`عن ${name.ar}`, `About ${name.en}`);
  const x = c.custom;
  // Optional (not in the niche content kit): the finder, built only with `finder.title`, its three options and every
  // `custom.finder-N-*` key. Without it the 1st category row goes too, so two product sections never touch: the best
  // sellers, the story, then the campaign row.
  const withFinder = !!c.finder && FINDER_KEYS.every((key) => x?.[key]);

  const header = lib("header-classic", {
    text: {
      "تشكيلة الموسم الجديد وصلت": c.announcement[0]!,
      م: initialOf(name),
      "اسم متجرك": name,
      المتجر: L("كل الإكسسوارات", "Shop all"),
      العروض: L("وصل جديد", "New in"),
      المدونة: L("الأكثر طلبًا", "Best sellers"),
      "من نحن": c.labels.about,
      "تواصل معنا": L("تواصل معنا", "Contact"),
      "ابحث عن منتج": c.labels.search,
    },
    links: { "/products": [SHOP, NEW, SHOP], "/blog": BEST },
  });

  const footer = lib("footer-centered", {
    text: {
      م: initialOf(name),
      "اسم متجرك": name,
      "مختارات بعناية لكل يوم.": c.footer.line,
      "الشحن والتوصيل": L("الشحن والتوصيل", "Shipping"),
      "الاسترجاع والاستبدال": L("الاستبدال", "Exchanges"),
      "الأسئلة الشائعة": L("الأسئلة الشائعة", "FAQ"),
      "من نحن": L(aboutName.ar, "About"),
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": copyrightLine(name),
    },
  });

  const home: Design[] = [
    // The page's one moment: three colour stories that change on their own (paused with reduced motion).
    calm(
      lib("hero-carousel", {
        photo: [c.photos.hero.wide, c.photos.slides[0], c.photos.slides[1]],
        text: {
          "صورة الحملة الأولى": c.hero.alt,
          "وصل حديثًا": c.hero.eyebrow,
          "الموسم الجديد وصل": c.hero.title,
          "قطع مختارة بعناية لكل يوم.": c.hero.line,
          "تسوّق الجديد": c.hero.cta,
          "صورة الحملة الثانية": c.slides[0]!.alt,
          "الأكثر مبيعًا": c.slides[0]!.eyebrow,
          "المفضّلة عند عملائنا": c.slides[0]!.title,
          "القطع الأكثر طلبًا في المتجر.": c.slides[0]!.line,
          "تصفّح الأكثر مبيعًا": c.nav[0]!.label,
          "صورة الحملة الثالثة": c.slides[1]!.alt,
          "مختارات الأسبوع": c.slides[1]!.eyebrow,
          "قطع مختارة لهذا الأسبوع": c.slides[1]!.title,
          "تشكيلة مختارة من أحدث القطع في المتجر.": c.slides[1]!.line,
          "تسوّق المختارات": c.slides[1]!.cta,
        },
        links: { "/products": [NEW, c.nav[0]!.href, CHEAPEST] },
      }),
    ),
    lib("categories-chips", {
      text: { "عمّ تبحث؟": c.categories.title },
      // One row of four on desktop: a store with more categories reaches them from the menu.
      lists: [{ limit: 4 }],
    }),
    lib("products-minimal", {
      text: {
        "الأكثر طلباً": c.products.primary.title,
        "الأكثر مبيعاً": L("الأكثر طلبًا", "Best sellers"),
        الجديد: L("وصل جديد", "New in"),
        "الأعلى تقييمًا": L("الأعلى تقييمًا", "Top rated"),
        "عرض الكل": VIEW_ALL,
      },
      links: { "/products": primaryHref(journey.primary) },
      lists: [{ source: journey.primary }],
      // Tablets: five across, so the ten best sellers fill two rows. The packshots sit on white with a hairline (the library frames them on the tint).
      nodes: {
        المنتجات: { tablet: { columns: 5 } },
        "صورة المنتج": { style: { background: "background", borderWidth: 1, borderColor: "border" } },
      },
    }),
    // The story photo keeps its reveal but not the scroll zoom: the hero is the page's one moment.
    retouch(
      calm(
        lib("about-split-story", {
          photo: [undefined, undefined, c.photos.story],
          text: {
            "صورة القصة": c.story.alt,
            "عن المتجر": c.story.eyebrow,
            "تصميم مدروس وخامات مختارة": c.story.title,
            "نختار كل قطعة بعناية لتبقى مميزة.": c.story.text,
            // Optional: the story's own second paragraph; without it, the about page's (`about.more`).
            "ونعرض لكل قطعة صورًا ومقاسات واضحة.": x?.["story-more"] ?? c.about.more,
            حكايتنا: c.story.cta,
          },
        }),
      ),
      "image",
      (node) => {
        if (!node.props.scrollEffect) return node;
        const { scrollEffect: _zoom, ...props } = node.props;
        return { ...node, props };
      },
    ),
    ...(withFinder
      ? [
          categoryRow(journey.rows[0]!, 1),
          lib("finder-sentence", {
            text: {
              "ساعدني أختار": L("حسب نوع الشعر", "By hair type"),
              "قل ما تريد": c.finder.title,
              أريد: L("أريد", "I want"),
              "من أجل": L("من أجل", "for"),
              "بأقل من": L("بأقل من", "under"),
              سماعة: c.finder.options[0]!.label,
              الرياضة: x["finder-1-for"]!,
              "١٠٠٠ ج.م": x["finder-1-under"]!,
              "ساعة ذكية": c.finder.options[1]!.label,
              الجري: x["finder-2-for"]!,
              "٢٠٠٠ ج.م": x["finder-2-under"]!,
              شاحن: c.finder.options[2]!.label,
              السفر: x["finder-3-for"]!,
              "٥٠٠ ج.م": x["finder-3-under"]!,
            },
            links: { "/products": c.finder.options.slice(0, 3).map((o) => o.href) },
          }),
        ]
      : []),
    lib("products-campaign", {
      as: "category-row-2",
      photo: [undefined, undefined, undefined, c.photos.banner],
      text: {
        "صورة الحملة": c.banner.alt,
        "الخط الجديد": c.banner.eyebrow,
        "اخترناها لك بعناية": c.banner.title,
        "قطع جديدة من خطنا الجديد، مصنوعة لتدوم.": c.banner.line,
        "تسوّق المجموعة": c.nav[1]!.label,
      },
      links: { "/products": c.nav[1]!.href },
      lists: [{ source: "category", categoryIndex: journey.rows[1]!, limit: 4 }],
    }),
    retouch(
      lib("features-ticker", {
        text: {
          "الشحن": c.trust[0]!.title,
          "الدفع عند الاستلام": c.trust[1]!.title,
          "الاستبدال والاسترجاع": c.trust[2]!.title,
          "تواصل معنا": c.trust[3]!.title,
        },
      }),
      "icon",
      // Icons alternate with the stars between promises: the promise icons are the even ones.
      (node, index) => (index % 2 === 0 ? { ...node, props: { ...node.props, name: TRUST_ICONS[index / 2] ?? node.props.name } } : node),
    ),
    // One row on the lilac panel, so the cherry footer closes the page on its own.
    retouch(
      lib("newsletter-classic", {
        text: {
          "اشترك في نشرتنا البريدية": c.newsletter.title,
          "اشترك لتصلك أخبار المنتجات الجديدة.": c.newsletter.line,
        },
        nodes: { اللوحة: { style: { background: "secondary" } } },
      }),
      undefined,
      onPanel,
    ),
  ];

  const about: Design[] = [
    pageHeader(lib, "about-header", aboutName, c.about.line),
    aboutStory(lib, {
      photo: c.photos.about ?? c.photos.story,
      alt: c.about.alt,
      eyebrow: c.about.eyebrow,
      title: c.about.title,
      text: c.about.text,
      more: c.about.more,
      button: c.about.cta,
      href: NEW,
    }),
  ];

  return {
    header,
    footer,
    pages: [
      { slug: "home", name: L("الرئيسية", "Home"), sections: home },
      { slug: "about", name: L(aboutName.ar, "About"), seo: { title: aboutName }, sections: about },
      {
        slug: "contact",
        name: L("تواصل", "Contact"),
        seo: { title: L("تواصل", "Contact") },
        sections: contactPage(lib, { title: c.contact.title, text: c.contact.line, heading: c.contact.heading }),
      },
      {
        slug: "faq",
        name: L("الأسئلة الشائعة", "FAQ"),
        seo: { title: L("الأسئلة الشائعة", "FAQ") },
        sections: faqPage(lib, { text: c.faq.line, question: c.faq.question, answer: c.faq.answer }),
      },
    ],
  };
}

export const KHOLKHAL = editionTemplate({
  // Gallery card screenshots of the home with its niche pack (owner, 2026-11-12; apps/ecommerce/public/template-previews).
  preview: templatePreview(KHOLKHAL_KEY, "hair-accessories", { ar: 2729, en: 2729 }),
  key: KHOLKHAL_KEY,
  version: 5,
  changelog: "Kholkhal v3: the hair-accessories template, rebuilt look-first",
  productPage: {
    thumbs: "side",
    gallery: "end",
    surface: "flat",
    band: "shelf",
    extras: ["product-perks"],
    copy: { reviews: L("آراء العملاء", "What buyers say"), related: L("تتناسق معها", "Wear it with") },
  },
  name: L("خلخال", "Kholkhal"),
  description: L(
    "إكسسوارات شعر: بانرات بألوان الموسم، أقسام بصور، توك على خلفية بيضا، جمل جاهزة تختاري بيها حسب نوع شعرك، وحملة للسكرانشي. لمحلات التوك والسكرانشي والهدايا الصغيرة.",
    "Hair accessories: colour-story banners, photo category cards, clips on a white stage, ready-made searches by hair type and a scrunchie campaign. For clip, scrunchie and small-gift shops.",
  ),
  category: "jewelry",
  style: ["warm"],
  sortOrder: 1070,
  palette: ["#ffffff", "#efe9fa", "#f4d35e", "#a3173a"],
  colors: {
    primary: "#a3173a",
    secondary: "#efe9fa",
    background: "#ffffff",
    foreground: "#25183a",
    muted: "#65597a",
    border: "#e4dcf1",
    accent: "#f4d35e",
  },
  fonts: { heading: "Lemonada", body: "Rubik" },
  radius: 18,
  productStage: HAIR_ACCESSORIES.productStage,
  lib,
  look,
  // Every slot `look` reads; an edition must hold them all.
  slots: [
    "announcement.0",
    "labels.about",
    "labels.search",
    "nav.0",
    "nav.1",
    "hero.alt",
    "hero.eyebrow",
    "hero.title",
    "hero.line",
    "hero.cta",
    "categories.title",
    "products.primary.title",
    "story",
    "trust.0.title",
    "trust.1.title",
    "trust.2.title",
    "trust.3.title",
    "newsletter.title",
    "newsletter.line",
    "footer.line",
    "about",
    "contact",
    "faq",
    "photos.hero.wide",
    "photos.banner",
    "photos.story",
    // Hero slides 2 and 3: a photo, an alt, an eyebrow, a title and a line each; slide 2's button is `nav.0`, slide 3's has its own label.
    "photos.slides.0",
    "photos.slides.1",
    "slides.0.alt",
    "slides.0.eyebrow",
    "slides.0.title",
    "slides.0.line",
    "slides.1.alt",
    "slides.1.eyebrow",
    "slides.1.title",
    "slides.1.line",
    "slides.1.cta",
    // The campaign beside the 2nd category row, on `photos.banner`; its button is `nav.1`.
    "banner.alt",
    "banner.eyebrow",
    "banner.title",
    "banner.line",
  ],
  // `photos.about`: the about page's photo (falls back to the story's).
  // `custom.story-more`: the story's second paragraph (falls back to `about.more`).
  // The finder (not in the niche content kit), built only with all of it: its title and three options, and its sentences
  // "I want <option N> for <finder-N-for> under <finder-N-under>".
  optional: [
    "photos.about",
    "custom.story-more",
    "finder.title",
    "finder.options.0",
    "finder.options.1",
    "finder.options.2",
    ...FINDER_KEYS.map((key) => `custom.${key}` as const),
  ],
  // The ten best sellers, then the store's 1st category as a row and its 2nd beside the campaign photo.
  journey: { primary: "best-sellers", rows: [1, 2] },
  defaultContent: DEFAULT_CONTENT,
  demo: HAIR_ACCESSORIES.demo,
});
