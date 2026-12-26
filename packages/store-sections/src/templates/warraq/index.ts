/**
 * Warraq (`warraq`, «ورّاق», the bookseller and copyist of old Arab cities): a
 * store theme for e-books, a Liquid theme on the kit (ROADMAP F-161). Built,
 * not released: its covers wait to be uploaded and its niche to be added.
 *
 * Concept: ink on paper. Black ink, white pages and the red a scribe kept for
 * chapter heads, used only there and on the shelf. The hero is an open book;
 * the signature is a shelf of spines the shopper picks from.
 *
 * - Colour: ink `#1c1b22`, white, grey shelf `#ebebee`, scribe's red `#b8321f`
 *   (accent: chapter heads and spines).
 * - Type: Noto Naskh Arabic (a book hand) over IBM Plex Sans Arabic.
 * - Square corners. Home: open book, sections as an index, the shelf, newest,
 *   story, a category row, steps, more, a letter.
 */
import { L } from "../../designs/_kit";
import { digitalStoreParts, NEUTRAL } from "../_digital-store";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, stepsBinds, storyBinds } from "../kit/bind";
import { collectionList } from "../kit/sections/collection-list";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { story } from "../kit/sections/story";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, OWN } from "./demo";
import { bookHero } from "./sections/hero";
import { shelf } from "./sections/shelf";

const KEY = "warraq";
const { section, pages, categoryRow, moreNew } = digitalStoreParts(KEY, 0);

export const WARRAQ = defineTheme({
  key: KEY,
  version: 1,
  name: L("ورّاق", "Warraq"),
  description: L(
    "متجر كتب إلكترونية بالحبر الأسود على الورق: كتاب مفتوح في البداية، وفهرس للأقسام، ورف كتب يختار منه القارئ.",
    "An e-book shop in black ink on paper: an open book up front, an index of sections, and a shelf of spines to pick from.",
  ),
  category: "digital-products",
  style: ["classic", "minimal"],
  sortOrder: 1620,
  changelog: "Warraq v1.",
  palette: ["#1c1b22", "#b8321f", "#ebebee", "#ffffff"],
  colors: { primary: "#1c1b22", secondary: "#ebebee", background: "#ffffff", foreground: "#1c1b22", muted: "#565560", border: "#d6d6dc", accent: "#b8321f" },
  fonts: { heading: "Noto Naskh Arabic", body: "IBM Plex Sans Arabic" },
  radius: 0,
  containerMaxWidth: 1280,
  productStage: { ratio: "4:5", fit: "cover", background: "#ebebee", padding: 0 },
  motion: { reveal: true, hoverZoom: false },
  motionLevel: "refined",
  productPage: { thumbs: "side", surface: "flat", band: "paper" },
  card: "editorial",
  header: section("header", headerSection("centered"), { show_account: false, show_language: false }),
  footer: section("footer", footerSection("line"), { show_account: true }),
  home: [
    section("hero", bookHero(), { link: "/products" }),
    section("collections", collectionList(), { style: "index", show_count: true }),
    section("shelf", shelf()),
    section("products", productsGrid(), { card_style: "centered", photo_ratio: "stage" }),
    section("story", story(), { link: "/products", ratio: "square", tone: "shelf" }),
    categoryRow(),
    section("steps", steps()),
    moreNew(),
    section("newsletter", newsletter(), { form: "newsletter", layout: "letter", tone: "page" }),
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
    ...storyBinds(),
    "story.eyebrow": optional("story.eyebrow"),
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
