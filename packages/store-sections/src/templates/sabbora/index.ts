/**
 * Sabbora (`sabbora`, «سبورة», a classroom board): a store theme for recorded
 * courses, a Liquid theme on the kit (ROADMAP F-161). Built, not released: its
 * covers wait to be uploaded and its niche to be added.
 *
 * Concept: the classroom board. Board green carries the hero, the buttons and
 * the footer; chalk yellow marks the one thing to press or follow. A lesson
 * window shows what a course looks like before it is paid for.
 *
 * - Colour: board green `#14503f`, near-white `#f7faf8`, pale green shelf
 *   `#dfece5`, ink `#14251e`, chalk yellow `#ffd35a` (accent, under ink text).
 * - Type: Noto Kufi Arabic (signage) over Noto Sans Arabic.
 * - Home: lesson window, subjects as coloured panels, newest courses, the
 *   course outline (signature), a category row, how to start, more courses,
 *   newsletter.
 */
import { L } from "../../designs/_kit";
import { digitalStoreParts, NEUTRAL } from "../_digital-store";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, productsBinds, stepsBinds } from "../kit/bind";
import { collectionGrid } from "../kit/sections/collection-grid";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, OWN } from "./demo";
import { boardHero } from "./sections/hero";
import { outline } from "./sections/outline";

const KEY = "sabbora";
const RADIUS = 12;
const { section, pages, categoryRow, moreNew } = digitalStoreParts(KEY, RADIUS);

export const SABBORA = defineTheme({
  key: KEY,
  version: 1,
  name: L("سبورة", "Sabbora"),
  description: L(
    "متجر دورات مسجّلة بلون سبورة الفصل: نافذة درس في البداية، وأقسام المواد، ومحتوى الدورة جزءًا جزءًا قبل الشراء.",
    "A shop for recorded courses in classroom-board green: a lesson window up front, subjects as panels, and the course outline part by part before buying.",
  ),
  category: "digital-products",
  style: ["classic", "warm"],
  sortOrder: 1610,
  changelog: "Sabbora v1.",
  palette: ["#14503f", "#ffd35a", "#dfece5", "#f7faf8"],
  colors: { primary: "#14503f", secondary: "#dfece5", background: "#f7faf8", foreground: "#14251e", muted: "#486055", border: "#c5d8ce", accent: "#ffd35a" },
  fonts: { heading: "Noto Kufi Arabic", body: "Noto Sans Arabic" },
  radius: RADIUS,
  containerMaxWidth: 1320,
  productStage: { ratio: "1:1", fit: "cover", background: "#dfece5", padding: 0 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { thumbs: "bottom", surface: "shelf", band: "paper" },
  card: "outline",
  header: section("header", headerSection("bar"), { show_account: false, show_language: false }),
  footer: section("footer", footerSection("columns"), { show_account: true }),
  home: [
    section("hero", boardHero(), { link: "/products" }),
    section("collections", collectionGrid({ columns: 3 }), { link: "/products", layout: "panels" }),
    section("products", productsGrid(), { card_style: "plain", photo_ratio: "square" }),
    section("outline", outline()),
    categoryRow(),
    section("steps", steps()),
    moreNew(),
    section("newsletter", newsletter(), { form: "newsletter", tone: "brand", layout: "split" }),
  ],
  pages,
  demo: DEMO,
  content: CONTENT,
  bind: {
    ...headerBinds(),
    "hero.heading": "hero.title",
    "hero.line": "hero.line",
    "hero.button": "hero.cta",
    ...collectionBinds(),
    ...productsBinds(),
    ...stepsBinds(),
    ...newsletterBinds(),
    ...footerBinds(),
    ...aboutBinds(),
    ...contactBinds(),
    ...faqBinds(),
    ...OWN.bind,
  },
  neutral: NEUTRAL,
  primary: "newest",
});
