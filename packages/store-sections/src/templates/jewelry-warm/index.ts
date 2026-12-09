/**
 * Tibr (accessories, warm / workshop): white paper for the product stage, a
 * cordovan brown for actions and bands, a cool canvas grey for tinted rows
 * and a brass accent; Noto Naskh Arabic headings (a calm book hand for the maker's mark) over
 * IBM Plex Sans Arabic, crisp 6px corners and a 1280px container. Built from
 * section library designs (`fromLibrary`).
 *
 * v2 (one template per niche, 2026-11-11, ROADMAP F-90,
 * docs/systems/one-template-per-niche.md §3): the belts-and-wallets niche
 * template, rebuilt look-first around a small workshop. Home, nine sections:
 *   1. `hero-fullbleed`              the workbench, copy on the photo; the
 *                                    page's one moment (`fade-exit`, the
 *                                    photo's parallax)
 *   2. `categories-captioned`        four portrait tiles with piece counts
 *   3. `products-grid`               eight best sellers on the product stage
 *   4. `about-overlap`               the workshop story on a wide photo
 *   5. `products-category-carousel`  the store's 1st category
 *   6. `features-checklist`          caring for the piece (the trade's own
 *                                    block: a photo and four care steps)
 *   7. `products-category-carousel`  the store's 2nd category
 *   8. `features-trust-band`         four promises on the canvas band
 *   9. `newsletter-strip`            one row on the cordovan
 * Chrome: `header-announcement` and `footer-line` (paper, so the cordovan
 * newsletter closes the page on its own).
 *
 * Edition-ready (ROADMAP F-90, `../editions/README.md`): the sections are
 * built by `look(content, journey)`; `DEFAULT_CONTENT` with `DEMO` is Tibr's
 * own gold workshop. v1 (the 2026-10-28 layout) was captured before the
 * redesign; v2 is a deliberate version bump with its own fixture.
 *
 * Niche content kit (F-139e4): every slot the look requires is a kit slot.
 * The workshop band's alt is `banner.alt`; the care block is `features`
 * (its title and line, and the four steps as the points' titles).
 *
 * Photos: Pexels, checked by eye (2026-10-28, again 2026-11-11). Hero
 * 4155255; workshop band 4155252; care block and about page 4155250 (one
 * shoot, different sections); tiles 12290110, 13292955, 5830200, 37560446,
 * 6160287, 29538707; products as listed in `DEMO`. v2 dropped the leather
 * bags category (three products, fewer than a row of four).
 */
import { getDesign, type Design } from "../../designs";
import { L } from "../../designs/_kit";
import type { ElementIconName } from "../../elements/registry";
import type { NodeTemplate } from "../../elements/tree";
import { fromLibrary, type LibraryPatch } from "../_library";
import { aboutStory, contactPage, faqPage, pageHeader } from "../_pages";
import { copyrightLine, editionTemplate, initialOf, primaryHref, type LookParts } from "../editions/apply";
import type { LookContent, LookDefaults, LookJourney } from "../editions/types";
import { demoStore, handle, pexels, phone } from "../library-template";
import { templatePreview } from "../preview";

export const JEWELRY_WARM_KEY = "jewelry-warm";

const lib = (id: string, patch: LibraryPatch = {}): Design => fromLibrary(JEWELRY_WARM_KEY, getDesign(id)!, { corners: 6, ...patch });

/**
 * A library design with its nodes of one type changed in tree order, for
 * nodes a `nodes` patch cannot reach (no layer label: the hero's eyebrow, the
 * promise icons). The tree keeps its shape, only props and styles change.
 */
function retouch(design: Design, type: string, change: (node: NodeTemplate, index: number) => NodeTemplate): Design {
  return {
    ...design,
    tree: (t) => {
      let index = 0;
      const visit = (node: NodeTemplate): NodeTemplate => {
        const next = node.type === type ? change(node, index++) : node;
        return next.children ? { ...next, children: next.children.map(visit) } : next;
      };
      return visit(design.tree(t));
    },
  };
}

const SHOP = "/products";
const NEW = "/products?sort=newest";
const BEST = "/products?sort=popularity";

/** The four promises' icons, in the order a pack writes them: wrapping, a personal touch, sizing help, payment. */
const TRUST_ICONS: readonly ElementIconName[] = ["gift", "sparkles", "chat", "credit-card"];

const P = (id: number) => pexels(id, 800);
const PHOTOS = {
  hero: pexels(4155255, 1920),
  workshop: pexels(4155252, 1600),
  care: pexels(4155250, 1200),
  // Category photos.
  catRings: pexels(12290110, 1200),
  catNecklaces: pexels(13292955, 1200),
  catEarrings: pexels(5830200, 1200),
  catBracelets: pexels(37560446, 1200),
  catBrooches: pexels(6160287, 1200),
  catSunglasses: pexels(29538707, 1200),
};

const NAME = L("تِبر", "Tibr");

/**
 * Tibr's own content: what the look is built with when no edition is applied.
 * The store name and description and the category tiles come from `DEMO`.
 */
const DEFAULT_CONTENT: LookDefaults = {
  announcement: [L("سلاسل وخواتم وحلقان وأساور", "Chains, rings, earrings and bracelets"), L("ذهب وفضة وأحجار طبيعية", "Gold, silver and natural stones"), L("العيار والوزن موضحان لكل قطعة", "Karat and weight shown for every piece")],
  labels: { about: L("حكايتنا", "Our story") },
  hero: {
    alt: L("سلاسل وأساور ذهب على سطح أبيض بجوار أوراق شجر ودانتيل", "Gold chains and bangles on a white surface with leaves and lace"),
    eyebrow: L("مجموعة جديدة", "New collection"),
    title: L("ذهب دافئ لكل يوم", "Warm gold for every day"),
    line: L(
      "سلاسل رفيعة وغوايش وخواتم بلمسة يدوية وتشطيب دقيق.",
      "Fine chains, bangles and rings with a handmade touch and a careful finish.",
    ),
    cta: L("اكتشف الجديد", "See what is new"),
  },
  categories: { title: L("تسوّق حسب القطعة", "Shop by piece") },
  products: {
    primary: {
      title: L("الأكثر طلبًا", "Best sellers"),
      line: L("القطع الأكثر طلبًا في المتجر.", "The store's most ordered pieces."),
    },
  },
  story: {
    alt: L("غويشة وسلسلة ذهب في صينية خشب", "A gold bangle and chain in a wooden tray"),
    eyebrow: L("كيف نختار", "How we choose"),
    title: L("قطع بلمسة يدوية", "Pieces with a handmade touch"),
    text: L(
      "ذهب عيار ٢١ وفضة ٩٢٥ وأحجار طبيعية، مع العيار والوزن لكل قطعة.",
      "21-karat gold, 925 silver and natural stones, with the karat and weight of every piece.",
    ),
    cta: L("اقرأ حكايتنا", "Read our story"),
  },
  trust: [
    { title: L("ذهب وفضة", "Gold and silver"), line: L("العيار موضح لكل قطعة", "Karat shown for every piece") },
    { title: L("تفاصيل واضحة", "Clear details"), line: L("صور ومواصفات لكل قطعة", "Photos and specs for every piece") },
    { title: L("مقاس الخاتم", "Ring size"), line: L("دليل المقاسات في صفحة كل خاتم", "A size guide on every ring's page") },
    { title: L("تواصل معنا", "Contact us"), line: L("لأي سؤال عن قطعة أو مقاس", "With any question about a piece or size") },
  ],
  newsletter: {
    title: L("نشرتنا البريدية", "Our newsletter"),
    line: L("قطع جديدة ونصائح للعناية، مرة في الشهر.", "New pieces and care tips, once a month."),
  },
  about: {
    line: L("ذهب وفضة بلمسة يدوية.", "Gold and silver with a handmade touch."),
    alt: L("خواتم وغوايش ذهب بجوار صينية خشب", "Gold rings and bangles beside a wooden tray"),
    eyebrow: L("حكايتنا", "Our story"),
    title: L("قطع مختارة بعناية", "Pieces chosen with care"),
    text: L(
      "نختار السلاسل والخواتم والحلقان بعناية، ونعرض خامة كل قطعة ووزنها بوضوح.",
      "We choose chains, rings and earrings with care and show every piece's material and weight clearly.",
    ),
    more: L("تواصل معنا لأي سؤال عن الخامات أو المقاسات.", "Contact us with any question about materials or sizes."),
    cta: L("تسوّق الأكثر طلبًا", "Shop best sellers"),
  },
  contact: {
    title: L("تواصل معنا", "Contact us"),
    line: L(
      `١٤ شارع ٢٥٠، المعادي، القاهرة، ${phone("٠١١٢ ٦٥٣ ٠٨٧٤")}، ${handle("hello@tibr.eg")}`,
      "14 Road 250, Maadi, Cairo | +20 112 653 0874 | hello@tibr.eg",
    ),
    heading: L("اسألنا عن أي قطعة", "Ask us about any piece"),
  },
  faq: {
    line: L("الخامات والمقاسات والعناية.", "Materials, sizing and care."),
    question: L("كيف أحافظ على لمعة الذهب؟", "How do I keep my gold shining?"),
    answer: L(
      "امسح القطعة بقطعة قماش ناعمة بعد الاستخدام، واحفظها بعيدًا عن الماء والعطور.",
      "Wipe the piece with a soft cloth after use, and keep it away from water and perfume.",
    ),
  },
  // The workshop band's wide photo (`photos.banner`), its alt text.
  banner: { alt: L("خواتم وغوايش ذهب بجوار صينية خشب", "Gold rings and bangles beside a wooden tray") },
  // The care block beside `photos.story`: a title (≤ 6 words), one line, then four short care steps (≤ 7 words each, the points' titles).
  features: {
    title: L("للحفاظ على اللمعة", "To keep the shine"),
    line: L("يحتاج الذهب والفضة إلى عناية بسيطة ليحافظا على لمعتهما.", "Gold and silver need a little simple care to keep their shine."),
    items: [
      { title: L("امسح القطعة بقطعة قماش ناعمة", "Wipe each piece with a soft cloth") },
      { title: L("احفظها بعيدًا عن الماء والعطور", "Keep it away from water and perfume") },
      { title: L("احفظ كل قطعة في كيس منفصل", "Keep each piece in its own pouch") },
      { title: L("نظّفها بانتظام بمنظف مخصص للمجوهرات", "Clean it regularly with a jewelry cleaner") },
    ],
  },
  photos: {
    hero: { wide: PHOTOS.hero },
    banner: PHOTOS.workshop,
    story: PHOTOS.care,
  },
};

/** One row of four of a category's products, by the category's place in the store. */
const categoryRow = (place: number, n: number): Design =>
  lib("products-category-carousel", {
    as: `category-row-${n}`,
    text: { "عرض الكل": L("عرض الكل", "View all") },
    lists: [{ offset: place - 1 }, { categoryIndex: place, limit: 4 }],
  });

/**
 * The look: every section from a content object (`DEFAULT_CONTENT`, or an
 * edition's). What names the trade is a slot of `c`; generic shop labels
 * (New in, Best sellers, Track order, View all) and the layout stay here.
 */
function look(c: LookContent, journey: LookJourney): LookParts {
  const name = c.store.name;

  const header = lib("header-announcement", {
    text: {
      "تشكيلة الموسم الجديد وصلت": c.announcement[0]!,
      "الدفع عند الاستلام": c.announcement[1]!,
      م: initialOf(name),
      "اسم متجرك": name,
      المتجر: L("كل القطع", "Shop all"),
      العروض: L("وصل حديثًا", "New in"),
      المدونة: L("تتبّع طلبك", "Track order"),
      "من نحن": c.labels.about,
    },
    links: { "/products": [undefined, NEW, undefined, undefined, NEW], "/blog": "/profile/orders" },
  });

  const footer = lib("footer-line", {
    text: {
      م: initialOf(name),
      "اسم متجرك": name,
      "الشحن والتوصيل": L("الشحن والتوصيل", "Shipping"),
      "الاسترجاع والاستبدال": L("الاستبدال", "Exchanges"),
      "الأسئلة الشائعة": L("الأسئلة الشائعة", "FAQ"),
      "من نحن": c.labels.about,
      "© ٢٠٢٦ اسم متجرك. كل الحقوق محفوظة.": copyrightLine(name),
    },
  });

  // The hero's eyebrow is a quiet sentence-case line here, not tracked capitals.
  const hero = retouch(
    lib("hero-fullbleed", {
      photo: [c.photos.hero.wide],
      text: {
        "صورة الواجهة": c.hero.alt,
        "المجموعة الجديدة": c.hero.eyebrow,
        "صُنعت لتدوم معك": c.hero.title,
        "خامات مختارة وتفاصيل هادئة لكل يوم.": c.hero.line,
        "تسوّق الآن": c.hero.cta,
        "اكتشف الجديد": L("كل القطع", "Shop all"),
      },
      links: { "/products": NEW, "/products?sort=newest": SHOP },
    }),
    "text",
    (node, index) => (index === 0 ? { ...node, style: { ...node.style, textTransform: "none", letterSpacing: "normal", fontSize: "md" } } : node),
  );

  const home: Design[] = [
    hero,
    lib("categories-captioned", {
      text: { "اكتشف الأقسام": c.categories.title, "كل الأقسام": L("كل القطع", "Shop all"), منتج: L("قطعة", "pieces") },
      lists: [{ limit: 4 }],
      // Four across: a pack holds four to eight categories, the first four lead.
      nodes: { الأقسام: { style: { columns: 4 } } },
    }),
    lib("products-grid", {
      text: { "وصل حديثًا": c.products.primary.title, "أحدث المنتجات في المتجر.": c.products.primary.line },
      links: { "/products": primaryHref(journey.primary) },
      lists: [{ source: journey.primary }],
      nodes: { المنتجات: { tablet: { columns: 4 } } },
    }),
    lib("about-overlap", {
      person: [undefined, undefined, undefined, undefined, c.photos.banner],
      text: {
        "صورة المتجر": c.banner.alt,
        "من داخل المتجر": c.story.eyebrow,
        "منتجات نختارها بعناية": c.story.title,
        "نختار كل منتج بعناية، ونعرض صوره وتفاصيله بوضوح.": c.story.text,
        "اعرف أكثر": c.story.cta,
      },
    }),
    categoryRow(journey.rows[0]!, 1),
    // The care block: its chip is hidden (the title says it), the steps are the pack's.
    retouch(
      lib("features-checklist", {
        person: [undefined, undefined, undefined, undefined, undefined, c.photos.story],
        text: {
          "فريق يجهز الطلبات": c.story.alt,
          "كيف نعمل": L("العناية", "Care"),
          "كل التفاصيل قبل أن تطلب": c.features.title,
          "نعرض صور كل منتج ومواصفاته وسعره بوضوح، لتطلب وأنت مطمئن.": c.features.line,
          "صور واضحة لكل منتج": c.features.items[0]!.title,
          "مواصفات ومقاسات مفصّلة": c.features.items[1]!.title,
          "أسعار واضحة على كل منتج": c.features.items[2]!.title,
          "تواصل معنا لأي سؤال": c.features.items[3]!.title,
          "اعرف أكثر": L("أسئلة العناية والمقاسات", "Care and sizing questions"),
        },
        links: { "/about": "/faq" },
      }),
      "badge",
      (node) => ({ ...node, style: { ...node.style, hidden: true }, breakpointStyles: { ...node.breakpointStyles, tablet: { ...node.breakpointStyles?.tablet, hidden: true }, mobile: { ...node.breakpointStyles?.mobile, hidden: true } } }),
    ),
    categoryRow(journey.rows[1]!, 2),
    retouch(
      lib("features-trust-band", {
        text: {
          "الشحن": c.trust[0]!.title,
          "تظهر تكلفة الشحن ومدته عند إتمام الطلب": c.trust[0]!.line,
          "الدفع عند الاستلام": c.trust[1]!.title,
          "أو بطرق الدفع المتاحة عند الطلب": c.trust[1]!.line,
          "الاستبدال والاسترجاع": c.trust[2]!.title,
          "التفاصيل في صفحة السياسات": c.trust[2]!.line,
          "تواصل معنا": c.trust[3]!.title,
          "لأي سؤال عن طلب أو منتج": c.trust[3]!.line,
        },
      }),
      "icon",
      (node, index) => ({ ...node, props: { ...node.props, name: TRUST_ICONS[index] ?? node.props.name } }),
    ),
    lib("newsletter-strip", {
      text: { "اعرف الجديد أولًا": c.newsletter.title, "أحدث المجموعات في بريدك الإلكتروني.": c.newsletter.line },
    }),
  ];

  const about: Design[] = [
    pageHeader(lib, "about-header", c.labels.about, c.about.line),
    aboutStory(lib, {
      photo: c.photos.about ?? c.photos.story,
      alt: c.about.alt,
      eyebrow: c.about.eyebrow,
      title: c.about.title,
      text: c.about.text,
      more: c.about.more,
      button: c.about.cta,
      href: BEST,
    }),
  ];

  return {
    header,
    footer,
    pages: [
      { slug: "home", name: L("الرئيسية", "Home"), sections: home },
      { slug: "about", name: c.labels.about, seo: { title: c.labels.about }, sections: about },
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

const DEMO = demoStore({
  name: NAME,
  description: L("ذهب وفضة بلمسة يدوية.", "Gold and silver with a handmade touch."),
  categories: [
    ["rings", "الخواتم والدبل", "Rings & bands", PHOTOS.catRings],
    ["necklaces", "السلاسل", "Necklaces", PHOTOS.catNecklaces],
    ["earrings", "الحلقان", "Earrings", PHOTOS.catEarrings],
    ["bracelets", "الأساور والخرز", "Bracelets & beads", PHOTOS.catBracelets],
    ["brooches", "البروشات والشعر", "Brooches & hair", PHOTOS.catBrooches],
    ["sunglasses", "النظارات الشمسية", "Sunglasses", PHOTOS.catSunglasses],
  ],
  products: [
    // Rings & bands
    ["twin-wedding-bands", "rings", "دبلتان من الذهب", "Gold Wedding Bands", P(9080072), 21500, { rating: 4.9, sold90: 48 }],
    ["gold-ring-trio", "rings", "ثلاثة خواتم ذهب", "Gold Ring Trio", P(13524238), 28900, { rating: 4.8, sold90: 31 }],
    ["cluster-ring-and-band", "rings", "خاتم كلاستر ودبلة", "Cluster Ring and Band", P(7093179), 24500, { compareAtPrice: 26900, rating: 4.7, sold90: 22 }],
    ["two-tone-stacking-bands", "rings", "دبل ذهب بلونين", "Two-Tone Bands", P(34948823), 16900, { rating: 4.8, sold90: 27 }],
    ["bands-in-walnut-box", "rings", "دبل في علبة جوز", "Bands in a Walnut Box", P(29624003), 19800, { isFeatured: true, rating: 4.9, sold90: 25 }],
    ["two-stone-ring", "rings", "خاتم بفصين", "Two-Stone Gold Ring", P(1457801), 13500, { rating: 4.9, sold90: 36 }],
    ["stackable-ring-set", "rings", "طقم خواتم رفيعة", "Stackable Ring Set", P(10897815), 4900, { rating: 4.7, sold90: 54 }],
    ["rose-gold-bands", "rings", "دبل روز جولد", "Rose Gold Bands", P(25946875), 18500, { rating: 4.8, sold90: 19, inStock: false }],
    // Necklaces
    ["onyx-clover-pendant", "necklaces", "سلسلة برسيم عقيق", "Onyx Clover Pendant", P(33452872), 5400, { rating: 4.8, sold90: 57 }],
    ["molten-gold-pendant", "necklaces", "سلسلة بدلاية ذهب مموجة", "Molten Gold Pendant", P(6858599), 6900, { rating: 4.9, sold90: 42 }],
    ["vintage-locket-set", "necklaces", "سلاسل بدلايات كلاسيكية", "Vintage Locket Set", P(38492235), 6900, { rating: 4.7, sold90: 29 }],
    ["curb-chain-necklace", "necklaces", "سلسلة كارتييه عريضة", "Gold Curb Chain", P(28900486), 9800, { compareAtPrice: 11200, rating: 4.8, sold90: 33 }],
    ["embroidered-pendants", "necklaces", "سلاسل دلايات مطرزة", "Embroidered Pendants", P(35756968), 2400, { rating: 4.7, sold90: 21 }],
    ["sequin-chain-necklace", "necklaces", "سلسلة ذهب بترتر", "Gold Sequin Chain", P(10897849), 4600, { isFeatured: true, rating: 4.6, sold90: 25 }],
    ["gold-charm-plate", "necklaces", "طقم سلاسل وتشارمز", "Chain and Charm Set", P(8105117), 8600, { rating: 4.5, sold90: 18 }],
    ["chunky-link-chains", "necklaces", "سلاسل جنزير عريضة", "Chunky Link Chains", P(10816570), 12400, { rating: 4.8, sold90: 16 }],
    // Earrings
    ["emerald-chandeliers", "earrings", "حلق شاندلييه زمرد", "Emerald Chandeliers", P(32989030), 14500, { rating: 4.9, sold90: 26 }],
    ["gold-ball-studs", "earrings", "حلق كرات ذهب", "Gold Ball Studs", P(17368722), 2600, { rating: 4.8, sold90: 63 }],
    ["twisted-gold-hoops", "earrings", "حلق دائري مبروم", "Twisted Gold Hoops", P(26592836), 5800, { rating: 4.7, sold90: 44 }],
    ["filigree-drop-earrings", "earrings", "حلق فيليجري متدلٍّ", "Filigree Drops", P(32989025), 11200, { isFeatured: true, rating: 4.8, sold90: 22 }],
    ["honeycomb-huggies", "earrings", "حلق هاجي خلية نحل", "Honeycomb Huggies", P(32797484), 6400, { compareAtPrice: 7200, rating: 4.7, sold90: 31 }],
    ["silver-jhumka-studs", "earrings", "حلق فضة ولولي", "Silver Pearl Studs", P(22821354), 3200, { rating: 4.6, sold90: 24 }],
    ["star-lattice-earrings", "earrings", "حلق نجمة مفرغة", "Star Lattice Earrings", P(38404664), 7900, { rating: 4.8, sold90: 17 }],
    ["hoop-star-charm", "earrings", "حلق دائري بنجمة", "Hoop with Star Charm", P(34372559), 2900, { rating: 4.5, sold90: 28 }],
    // Bracelets & beads
    ["shell-charm-bracelet", "bracelets", "أسورة تشارمز صدف", "Shell Charm Bracelet", P(38909356), 3900, { rating: 4.8, sold90: 38 }],
    ["howlite-charm-bracelet", "bracelets", "أسورة هاوليت", "Howlite Charm Bracelet", P(20768643), 1250, { rating: 4.7, sold90: 34 }],
    ["wooden-bead-bracelets", "bracelets", "أساور خرز خشب", "Wooden Bead Bracelets", P(19029553), 650, { rating: 4.6, sold90: 59 }],
    ["mookaite-bead-bracelet", "bracelets", "أسورة خرز موكايت", "Mookaite Bracelet", P(11051718), 950, { rating: 4.7, sold90: 27 }],
    ["silver-sea-charm-bracelet", "bracelets", "أسورة تشارمز بحر", "Sea Charm Bracelet", P(38827930), 2800, { compareAtPrice: 3200, rating: 4.8, sold90: 22 }],
    ["aqua-jasper-bracelet", "bracelets", "أسورة جاسبر وأكوا", "Aqua Jasper Bracelet", P(11178580), 890, { rating: 4.6, sold90: 31 }],
    ["pearl-seed-bracelet", "bracelets", "أسورة لولي رفيعة", "Seed Pearl Bracelet", P(11075158), 1450, { rating: 4.9, sold90: 25 }],
    ["rosewood-bead-bracelet", "bracelets", "أسورة خرز خشب ورد", "Rosewood Bead Bracelet", P(31005906), 780, { rating: 4.5, sold90: 19 }],
    // Brooches & hair
    ["vintage-pearl-brooch", "brooches", "بروش لؤلؤ كلاسيكي", "Vintage Pearl Brooch", P(4974342), 2600, { isFeatured: true, rating: 4.8, sold90: 23 }],
    ["tortoise-clip-pair", "brooches", "مشبكان للشعر", "Claw Clip Pair", P(18421514), 450, { rating: 4.6, sold90: 46 }],
    ["wooden-comb-pair", "brooches", "مشطان من الخشب", "Wooden Comb Pair", P(11751917), 350, { rating: 4.7, sold90: 39 }],
    ["filigree-lace-brooch", "brooches", "بروش فيليجري", "Filigree Brooch", P(37736472), 1800, { rating: 4.7, sold90: 14 }],
    ["daisy-pearl-brooch", "brooches", "بروش وردة باللولي", "Daisy Pearl Brooch", P(17434773), 3900, { rating: 4.9, sold90: 18 }],
    ["pearl-blossom-comb", "brooches", "مشط شعر ورد ولولي", "Pearl Blossom Comb", P(8281562), 1650, { rating: 4.8, sold90: 21 }],
    // Sunglasses
    ["tortoise-cat-eye", "sunglasses", "نظارة كات آي بنقشة صدف السلحفاة", "Tortoise Cat-Eye", P(10837797), 1650, { rating: 4.7, sold90: 32 }],
    ["round-wire-sunglasses", "sunglasses", "نظارة دائرية بإطار معدني", "Round Wire Sunglasses", P(3030690), 1250, { rating: 4.6, sold90: 26 }],
    ["white-cat-eye", "sunglasses", "نظارة كات آي بيضاء", "White Cat-Eye", P(27347004), 1350, { rating: 4.5, sold90: 21 }],
    ["burgundy-round-sunglasses", "sunglasses", "نظارة دائرية نبيتي", "Burgundy Round", P(40474279), 1750, { rating: 4.7, sold90: 15 }],
  ],
});

export const JEWELRY_WARM = editionTemplate({
  // Gallery card screenshots of the home with its niche pack (owner, 2026-11-12; apps/ecommerce/public/template-previews).
  preview: templatePreview(JEWELRY_WARM_KEY, "belts-wallets", { ar: 2798, en: 2798 }),
  key: JEWELRY_WARM_KEY,
  // v4 (2026-11-16, owner): Noto Naskh Arabic headings replace Aref Ruqaa, which read oddly to shoppers.
  version: 5,
  name: L("تِبر", "Tibr"),
  description: L(
    "ورشة صغيرة بروح دافية: صورة الورشة بعرض الشاشة، أقسام بصور طولية، حكاية الصنعة وركن للعناية بالقطعة. للجلديات والقطع المعمولة باليد.",
    "A small workshop with a warm voice: the workbench full width, portrait category tiles, the craft story and a care corner. For leather goods and handmade pieces.",
  ),
  category: "jewelry",
  style: ["warm"],
  sortOrder: 1430,
  palette: ["#ffffff", "#e3e6e0", "#5b2a22", "#a87b2f"],
  colors: {
    primary: "#5b2a22",
    secondary: "#e3e6e0",
    background: "#ffffff",
    foreground: "#2a1d17",
    muted: "#695e57",
    border: "#d8d5ce",
    accent: "#a87b2f",
  },
  fonts: { heading: "Noto Naskh Arabic", body: "IBM Plex Sans Arabic" },
  radius: 6,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover" },
  lib,
  look,
  // Every slot `look` reads; an edition must hold them all.
  slots: [
    "announcement.0",
    "announcement.1",
    "labels.about",
    "hero.alt",
    "hero.eyebrow",
    "hero.title",
    "hero.line",
    "hero.cta",
    "categories.title",
    "products.primary.title",
    "products.primary.line",
    "story",
    "trust.0",
    "trust.1",
    "trust.2",
    "trust.3",
    "newsletter.title",
    "newsletter.line",
    "about",
    "contact",
    "faq",
    // The workshop band's photo alt.
    "banner.alt",
    // The care block: a title, one line and four short steps (the points' titles).
    "features.title",
    "features.line",
    "features.items.0.title",
    "features.items.1.title",
    "features.items.2.title",
    "features.items.3.title",
    // 16:9, cropped tall on phones with the copy on it.
    "photos.hero.wide",
    // 21:9: the workshop band (`about-overlap`).
    "photos.banner",
    // 4:5: the care block, and the about page when there is no `photos.about`.
    "photos.story",
  ],
  // `photos.about`: the about page's photo (default: `photos.story`).
  optional: ["photos.about"],
  // The eight best sellers, then the store's 1st and 2nd categories as rows.
  journey: { primary: "best-sellers", rows: [1, 2] },
  defaultContent: DEFAULT_CONTENT,
  demo: DEMO,
  productPage: {
    thumbs: "bottom",
    band: "shelf",
    extras: ["product-perks"],
    copy: { reviews: L("آراء العملاء", "Customer reviews"), related: L("قد يعجبك أيضًا", "You may also like") },
  },
});
