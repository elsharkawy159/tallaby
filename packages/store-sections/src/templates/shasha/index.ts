/**
 * Shasha (`shasha`): the small appliances niche's template (it shows its own
 * content until the niche has a pack), rebuilt as a Liquid theme on the kit
 * (ROADMAP F-146h, spec
 * `docs/superpowers/specs/2026-12-13-liquid-niche-templates-design.md`). Same
 * key as the tree look it replaces, so existing installs keep resolving;
 * stores keep their own copies (no store's site changes).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts (Shasha, as before). No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SHASHA_KEY, THEME } from "./theme";

export { SHASHA_KEY };

export const SHASHA = defineTheme({
  ...THEME,
  key: SHASHA_KEY,
  // v7 (2026-12-15): a Liquid theme on the kit; v6 was the element-tree look.
  version: 7,
  name: L("شاشة", "Shasha"),
  description: L(
    "متجر إلكترونيات: صورة حملة كبيرة عليها بطاقة وجنبها حملتين، فهرس أقسام مرقّم، الأكثر طلبًا ولكل جهاز استخدامه، وأين طلبي.",
    "Electronics megastore: a big campaign photo with a ticket and two side campaigns, a numbered category index, best sellers, what each device is for, and where is my order.",
  ),
  category: "electronics",
  style: ["classic"],
  sortOrder: 1020,
  changelog: "Shasha v7: rebuilt as a Liquid theme on the shared kit.",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered devices, as the tree look's list did.
  primary: "best-sellers",
});
