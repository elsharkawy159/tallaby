/**
 * Vella (`vella`): the sleepwear niche's template, rebuilt as a Liquid theme
 * on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. It takes niche packs through its binds:
 * the `lingerie-sleepwear` pack is its own (`NICHE_TEMPLATES`), and its
 * gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { THEME, VELLA_KEY } from "./theme";

export { VELLA_KEY };

export const VELLA = defineTheme({
  ...THEME,
  key: VELLA_KEY,
  // v5 (2026-12-15): a Liquid theme on the kit; v4 was the element-tree look.
  version: 5,
  name: L("فيلا", "Vella"),
  description: L(
    "أزياء نسائية بالأبيض والأسود: صورة بعرض الشاشة، أقسام بصور طولية، شريط أسود عريض وكلمات متحركة كبيرة. لمتاجر الملابس النسائية.",
    "Black-and-white women's fashion: a full-screen photo, tall category photos, a wide black band and big moving words. For women's clothing stores.",
  ),
  category: "fashion",
  style: ["minimal"],
  sortOrder: 1600,
  changelog: "Vella v5: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces, as the tree look did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(VELLA_KEY, "lingerie-sleepwear", { ar: 2682, en: 2691 }),
});
