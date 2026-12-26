/**
 * Ajenda (`ajenda`, «أجندة», a diary): a store theme for planners and
 * printables, a Liquid theme on the kit (ROADMAP F-163). Built, not released:
 * its covers wait to be uploaded and its niche to be added.
 *
 * Concept: the stationery itself. Graph paper, a punched weekly page already
 * filled in, a sticky note, and a month grid with its dates marked.
 *
 * - Colour: ballpoint blue `#1d56a8`, paper `#f8fbff`, pale blue shelf
 *   `#e0ebf8`, ink `#1b2733`, sticky-note yellow `#ffdc63` (accent).
 * - Type: Baloo Bhaijaan 2 (round, like a felt pen) over Tajawal.
 * - Home: weekly page, uses as a round rail, a category row, the month
 *   (signature), newest, steps, more, newsletter.
 */
import { L } from "../../designs/_kit";
import { digitalStoreParts, NEUTRAL } from "../_digital-store";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, productsBinds, stepsBinds } from "../kit/bind";
import { collectionRail } from "../kit/sections/collection-rail";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, OWN } from "./demo";
import { weekHero } from "./sections/hero";
import { month } from "./sections/month";

const KEY = "ajenda";
const RADIUS = 10;
const { section, pages, categoryRow, moreNew } = digitalStoreParts(KEY, RADIUS);

export const AJENDA = defineTheme({
  key: KEY,
  version: 1,
  name: L("أجندة", "Ajenda"),
  description: L(
    "متجر مخططات وأوراق للطباعة على ورق مربعات: صفحة أسبوع مكتوبة في البداية، وورقة ملوّنة، وشهر كامل بأيامه المعلّمة.",
    "A shop for planners and printables on graph paper: a filled-in weekly page up front, a sticky note, and a whole month with its dates marked.",
  ),
  category: "digital-products",
  style: ["playful", "warm"],
  sortOrder: 1640,
  changelog: "Ajenda v1.",
  palette: ["#1d56a8", "#ffdc63", "#e0ebf8", "#f8fbff"],
  colors: { primary: "#1d56a8", secondary: "#e0ebf8", background: "#f8fbff", foreground: "#1b2733", muted: "#4a5b6d", border: "#c4d6ec", accent: "#ffdc63" },
  fonts: { heading: "Baloo Bhaijaan 2", body: "Tajawal" },
  radius: RADIUS,
  containerMaxWidth: 1280,
  productStage: { ratio: "1:1", fit: "cover", background: "#e0ebf8", padding: 0 },
  motion: { reveal: true, hoverZoom: false },
  motionLevel: "refined",
  productPage: { thumbs: "side", surface: "card", band: "shelf" },
  card: "framed",
  header: section("header", headerSection("bar"), { show_account: false, show_language: false }),
  footer: section("footer", footerSection("columns"), { show_account: true }),
  home: [
    section("hero", weekHero(), { link: "/products" }),
    section("collections", collectionRail(), { link: "/products" }),
    categoryRow(),
    section("month", month()),
    section("products", productsGrid(), { card_style: "framed", photo_ratio: "stage" }),
    section("steps", steps()),
    moreNew(),
    section("newsletter", newsletter(), { form: "newsletter", layout: "stack", frame: "card", tone: "shelf" }),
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
