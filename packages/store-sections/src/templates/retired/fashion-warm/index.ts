/**
 * Nawl (`fashion-warm`): the kidswear niche's row (`NICHE_TEMPLATES`, status
 * "own": its pack is still to be written), rebuilt as a Liquid theme on the
 * kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree template it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. A pack written for it fills the theme
 * through its binds. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { FASHION_WARM_KEY, THEME } from "./theme";

export { FASHION_WARM_KEY };

export const FASHION_WARM = defineTheme({
  ...THEME,
  key: FASHION_WARM_KEY,
  // v4 (2026-12-15): a Liquid theme on the kit; v3 was the element-tree template.
  version: 4,
  name: L("نَوْل", "Nawl"),
  description: L(
    "أزياء دافئة بروح المجلات: صورة كبيرة على لوح كتاني، بطاقات أقسام بعدد القطع، ثلاث صور عن طريقة اختيار القطع ورسالة في الختام. لعلامات القطن والكتان.",
    "Warm, editorial fashion: a large photo on a linen panel, category cards with piece counts, three photos on how the pieces are chosen and a letter to close. For cotton and linen labels.",
  ),
  category: "fashion",
  style: ["warm"],
  sortOrder: 1250,
  changelog: "Nawl v4: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most-ordered pieces, as the tree template did.
  primary: "best-sellers",
});
