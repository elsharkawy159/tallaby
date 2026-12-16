/**
 * Alwan (`alwan`, ألوان): the art supplies niche's template, a Liquid theme
 * on the kit (ROADMAP F-148i, design plan
 * `docs/superpowers/specs/2026-12-16-five-more-niche-themes.md`). Native for
 * its niche (`art-supplies`, no pack): its own content is the niche's.
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. Motion level `cinematic` (F-148a). No
 * preview yet: the card screenshots are shot after it is registered.
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { ALWAN_KEY, THEME } from "./theme";

export { ALWAN_KEY };

export const ALWAN = defineTheme({
  ...THEME,
  key: ALWAN_KEY,
  version: 1,
  name: L("ألوان", "Alwan"),
  description: L(
    "متجر أبيض لأدوات الرسم: اسم كبير بخط يدوي بجانب ضربة فرشاة، أقسام بالصور، منتجات على بطاقات في المنتصف وحائط ألوان.",
    "A white art supplies shop: a big hand-written heading beside one brushstroke, photo category tiles, centred product cards and a wall of colour swatches.",
  ),
  category: "books",
  style: ["minimal", "bold"],
  sortOrder: 320,
  changelog: "Alwan v1.",
  motionLevel: "cinematic",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the most ordered products.
  primary: "best-sellers",
});
