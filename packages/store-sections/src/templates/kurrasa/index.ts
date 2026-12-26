/**
 * Kurrasa (`kurrasa`, «كرّاسة», an exercise book): school and office supplies,
 * a flagship theme (ROADMAP F-179). Built, not released.
 *
 * Concept: a pupil's desk on the first day. The page is an open squared
 * exercise book, and everything on it is highlighted, doodled round or
 * tipped out of the pencil case.
 *
 * - Colour: squared-paper white `#f2f7ff` (page), fountain-pen blue-black
 *   `#14235c` (ink), the teacher's red pen `#c4143c` (primary), fluorescent
 *   yellow `#f5ee3d` (accent, under ink text), pale ink blue `#d9e8ff`
 *   (shelf); eraser pink, blackboard green and sky as section colours.
 * - Type: Zain, round and tidy as a copybook hand, over Readex Pro.
 * - Device: squared paper, fluorescent marker strokes under words, and
 *   doodles (arrow, stars, paper plane) that draw themselves.
 * - Home: a full bag lying on a marker scribble with its price on a clipped
 *   note, the week's timetable on the blackboard, the open pencil case
 *   (signature), exercise books with name labels, a checklist on the desk, a
 *   lunch box whose compartments are products, colours inside giant pencils,
 *   newsletter on a page torn from the book.
 */
import { L } from "../../designs/_kit";
import { flagshipParts, PAGE_BINDS } from "../_flagship";
import { defineTheme } from "../kit/theme";
import type { TemplateDefinition } from "../types";
import { CONTENT, DEMO, KEY, OWN } from "./demo";
import { coverFooter, deskChecklist, exerciseBooks, giantPencils, labelHeader, lunchBox, openPageHero, pencilCase, timetable, tornPageNewsletter } from "./sections";

const RADIUS = 16;
const { section, pages } = flagshipParts(KEY, RADIUS);

export const KURRASA: TemplateDefinition = defineTheme({
  key: KEY,
  version: 1,
  name: L("كرّاسة", "Kurrasa"),
  description: L(
    "أدوات مدرسية ومكتبية: صفحة كرّاسة بعرض الشاشة وعليها حقيبة ممتلئة، ومقلمة مفتوحة تظهر المنتجات بداخلها.",
    "School and office supplies: an exercise book page as wide as the screen with a full bag on it, and an open pencil case with the products inside.",
  ),
  category: "kids",
  style: ["bold", "playful"],
  sortOrder: 45,
  changelog: "Kurrasa v1.",
  palette: ["#f5ee3d", "#14235c", "#c4143c", "#ff9dbb"],
  colors: { primary: "#c4143c", secondary: "#d9e8ff", background: "#f2f7ff", foreground: "#14235c", muted: "#475379", border: "#bcd2f2", accent: "#f5ee3d" },
  fonts: { heading: "Zain", body: "Readex Pro" },
  radius: RADIUS,
  containerMaxWidth: 1440,
  productStage: { ratio: "1:1", fit: "contain", background: "#ffffff", padding: 8 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "start", thumbs: "bottom", surface: "shelf", band: "shelf" },
  card: "framed",
  header: section("header", labelHeader(), { tone: "paper", logo_place: "start", cats: "none", nav: "categories" }),
  footer: section("footer", coverFooter(), { tone: "ink" }),
  home: [
    section("hero", openPageHero(), { link: "/products" }),
    section("collections", timetable()),
    section("products", pencilCase(), { link: "/products" }),
    section("notebooks", exerciseBooks(), { link: "/products" }),
    section("desk", deskChecklist(), { link: "/products" }),
    section("lunch", lunchBox(), { link: "/products" }),
    section("colours", giantPencils(), { link: "/products" }),
    section("newsletter", tornPageNewsletter(), { form: "newsletter", layout: "split", tone: "brand", form_layout: "stacked" }),
  ],
  pages,
  demo: DEMO,
  content: CONTENT,
  bind: {
    ...PAGE_BINDS,
    "hero.heading": "hero.title",
    "hero.line": "hero.line",
    "hero.button": "hero.cta",
    "hero.image": "photos.hero.wide",
    "hero.image_alt": "hero.alt",
    "collections.heading": "categories.title",
    "products.heading": "products.primary.title",
    ...OWN.bind,
  },
  primary: "newest",
});
