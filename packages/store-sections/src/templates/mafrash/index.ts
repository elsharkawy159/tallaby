/**
 * Mafrash (`mafrash`): the bedding and textiles niche's template, rebuilt as
 * a Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the bedding-textiles pack's shop). It
 * takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `bedding-textiles` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { MAFRASH_KEY, THEME } from "./theme";

export { MAFRASH_KEY };

export const MAFRASH = defineTheme({
  ...THEME,
  key: MAFRASH_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree template.
  version: 7,
  name: L("مفرش", "Mafrash"),
  description: L(
    "مفروشات ومنسوجات: نصف الشاشة قماش مطوي والكلام بجانبه، أقسام ببطاقات طولية، الخامات بجانب صورة وأحدث الألوان. لمحلات الملاءات والألحفة والمناشف.",
    "Bedding and textiles: folded cloth fills half the screen with the words beside it, captioned category cards, the fabrics beside a photo and the newest colours. For sheet, duvet and towel shops.",
  ),
  category: "home",
  style: ["warm"],
  sortOrder: 790,
  changelog: "Mafrash v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces, as the tree template did.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(MAFRASH_KEY, "bedding-textiles", { ar: 1816, en: 1818 }),
});
