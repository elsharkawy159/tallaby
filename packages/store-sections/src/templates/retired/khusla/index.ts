/**
 * Khusla (`khusla`): an alternate template of the `haircare` niche (shampoos,
 * conditioners, hair masks, oils and serums, styling and hair tools), a Liquid
 * theme on the kit (spec `docs/superpowers/specs/2026-12-16-demand-led-themes.md`
 * §1.4). No pack: its own content is the niche's, with its own photos
 * (`library-media/editions/haircare-khusla/`). Motion level `refined`.
 * Its signature is the bespoke routine section (sections/routine.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered and its photos are made. No React here.
 */
import { L } from "../../../designs/_kit";
import { defineTheme } from "../../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KHUSLA_KEY, THEME } from "./theme";

export { KHUSLA_KEY };

export const KHUSLA = defineTheme({
  ...THEME,
  key: KHUSLA_KEY,
  version: 1,
  name: L("خصلة", "Khusla"),
  description: L(
    "متجر عناية بالشعر بألوان البلاط والماء: صورة كبيرة عليها بطاقة، أقسام في مربعات، بطاقات بيضاء للعبوات الطويلة، وروتين من أربع خطوات يربط كل خطوة بقسمها.",
    "A hair care shop in tile-and-water blues: a big photo with a card on it, categories in a bento, white cards for tall bottles, and a four-step routine that links each step to its category.",
  ),
  category: "beauty",
  style: ["minimal", "luxe"],
  sortOrder: 125,
  changelog: "Khusla v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest products.
  primary: "newest",
});
