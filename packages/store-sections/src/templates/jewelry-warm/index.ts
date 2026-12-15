/**
 * Tibr (`jewelry-warm`): the belts and wallets niche's template, rebuilt as a
 * Liquid theme on the kit (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (the belts and wallets pack's shop). It
 * takes niche packs through its binds (`defineTheme` registers it as an
 * edition-ready look): the `belts-wallets` pack is its own
 * (`NICHE_TEMPLATES`), and its gallery card shows it. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { templatePreview } from "../preview";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { JEWELRY_WARM_KEY, THEME } from "./theme";

export { JEWELRY_WARM_KEY };

export const JEWELRY_WARM = defineTheme({
  ...THEME,
  key: JEWELRY_WARM_KEY,
  // v6 (2026-12-15): a Liquid theme on the kit; v5 was the element-tree look.
  version: 6,
  name: L("تِبر", "Tibr"),
  description: L(
    "ورشة جلد صغيرة: عنوان كبير على لون بني دافي جنب صورة الورشة، أقسام عليها اسمها، وركن للعناية بالجلد. للأحزمة والمحافظ والجلديات.",
    "A small leather workshop: a big heading on a warm brown band beside a photo of the bench, tagged category tiles and a leather care corner. For belts, wallets and leather goods.",
  ),
  category: "jewelry",
  style: ["warm"],
  sortOrder: 1430,
  changelog: "Tibr v6: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces (the tree look showed best sellers; the pack's heading, "On the shelf now", names neither), so the
  // demo's first piece is on the home.
  primary: "newest",
  // Gallery card screenshots of the home with its niche pack (apps/ecommerce/public/template-previews).
  preview: templatePreview(JEWELRY_WARM_KEY, "belts-wallets", { ar: 2798, en: 2798 }),
});
