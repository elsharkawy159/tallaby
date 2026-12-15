/**
 * Streetwear (`streetwear`): the t-shirts niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds:
 * the `tshirts` pack is its own (`NICHE_TEMPLATES`), and its gallery card
 * shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { STREETWEAR_KEY, THEME } from "./theme";

export { STREETWEAR_KEY };

export const STREETWEAR = defineTheme({
  ...THEME,
  key: STREETWEAR_KEY,
  // v8 (2026-12-15): a Liquid theme on the kit; v7 was the element-tree look.
  version: 8,
  name: L("ستريت وير", "Streetwear"),
  description: L(
    "موضة شارع جريئة: عنوان ضخم على ملصق أسود، أقسام بصور متجاورة، شريط كلمات متحرك وحائط صور. أبيض وأسود وأخضر ليموني.",
    "Bold street fashion: a huge headline on a black poster, a bento of category photos, a moving words strip and a photo wall. Black, white and acid lime.",
  ),
  category: "fashion",
  style: ["bold"],
  sortOrder: 30,
  changelog: "Streetwear v8: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the drop: the newest pieces.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(STREETWEAR_KEY, "tshirts", { ar: 2577, en: 2610 }),
});
