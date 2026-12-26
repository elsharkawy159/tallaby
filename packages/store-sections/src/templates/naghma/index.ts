/**
 * Naghma (`naghma`, «نغمة», a note of music): a store theme for audio files, a
 * Liquid theme on the kit (ROADMAP F-163). Built, not released: its covers
 * wait to be uploaded and its niche to be added.
 *
 * Concept: the sound wave. The hero is a dark stage crossed by one, and the
 * signature is a mixer's track list where every product has its own.
 *
 * - Colour: stage ink `#1e1320`, record-label red `#b82a3c` (primary), blush
 *   grey `#faf7f9`, shelf `#efe6ec`, amber `#ffb03b` (accent: the part of the
 *   wave already heard, under ink text).
 * - Type: Rubik (heavy, square-shouldered) over Almarai.
 * - Home: wave, kinds as square tiles, the track list (signature), newest,
 *   story, a category row, steps, more, newsletter.
 */
import { L } from "../../designs/_kit";
import { digitalStoreParts, NEUTRAL } from "../_digital-store";
import { aboutBinds, collectionBinds, contactBinds, faqBinds, footerBinds, headerBinds, newsletterBinds, optional, productsBinds, stepsBinds, storyBinds } from "../kit/bind";
import { collectionGrid } from "../kit/sections/collection-grid";
import { footerSection } from "../kit/sections/footer";
import { headerSection } from "../kit/sections/header";
import { newsletter } from "../kit/sections/newsletter";
import { productsGrid } from "../kit/sections/products-grid";
import { steps } from "../kit/sections/steps";
import { story } from "../kit/sections/story";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO, OWN } from "./demo";
import { waveHero } from "./sections/hero";
import { tracks } from "./sections/tracks";

const KEY = "naghma";
const RADIUS = 8;
const { section, pages, categoryRow, moreNew } = digitalStoreParts(KEY, RADIUS);

export const NAGHMA = defineTheme({
  key: KEY,
  version: 1,
  name: L("نغمة", "Naghma"),
  description: L(
    "متجر ملفات صوتية: بداية داكنة تعبرها موجة صوت، وأغلفة مربعة، وقائمة ملفات لكل منها موجته.",
    "A shop for audio files: a dark opening crossed by a sound wave, square covers, and a track list where every file has its own wave.",
  ),
  category: "digital-products",
  style: ["bold", "luxe"],
  sortOrder: 1650,
  changelog: "Naghma v1.",
  palette: ["#1e1320", "#b82a3c", "#ffb03b", "#faf7f9"],
  colors: { primary: "#b82a3c", secondary: "#efe6ec", background: "#faf7f9", foreground: "#1e1320", muted: "#635664", border: "#dccfd8", accent: "#ffb03b" },
  fonts: { heading: "Rubik", body: "Almarai" },
  radius: RADIUS,
  containerMaxWidth: 1400,
  productStage: { ratio: "1:1", fit: "cover", background: "#efe6ec", padding: 0 },
  motion: { reveal: true, hoverZoom: true },
  motionLevel: "refined",
  productPage: { gallery: "end", thumbs: "bottom", surface: "shelf", band: "paper" },
  card: "quiet",
  header: section("header", headerSection("minimal"), { show_account: false, show_language: false }),
  footer: section("footer", footerSection("line"), { show_account: true }),
  home: [
    section("hero", waveHero(), { link: "/products" }),
    section("collections", collectionGrid({ columns: 5 }), { link: "/products", layout: "grid-rail", columns: 5, shape: "square", label: "below" }),
    section("tracks", tracks()),
    section("products", productsGrid(), { card_style: "overlay", photo_ratio: "square" }),
    section("story", story(), { link: "/products", layout: "two-tone" }),
    categoryRow(),
    section("steps", steps()),
    moreNew(),
    section("newsletter", newsletter(), { form: "newsletter", layout: "split", tone: "brand" }),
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
