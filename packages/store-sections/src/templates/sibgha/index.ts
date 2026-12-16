/**
 * Sibgha (`sibgha`): an alternate template of the t-shirts niche (plain
 * oversized T-shirts, hoodies, sweatshirts and sweatpants), a Liquid theme on
 * the kit with two bespoke sections and its own footer (`sections/`; spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, ROADMAP F-148i).
 * The niche's primary stays Streetwear; Sibgha takes no pack and shows its own
 * demo store and photos. Motion level `cinematic` (F-148a).
 *
 * Tokens and the design concept: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { SIBGHA_KEY, THEME } from "./theme";

export { SIBGHA_KEY };

export const SIBGHA = defineTheme({
  ...THEME,
  key: SIBGHA_KEY,
  version: 1,
  name: L("صبغة", "Sibgha"),
  description: L(
    "متجر ملابس واسعة بألوان سادة: علاقة هودي ملوّنة على الشاشة كلها، أحدث القطع في شريط بنفسجي، وحائط ألوان تتسوّق منه حسب اللون.",
    "An oversized basics shop: a rail of colourful hoodies across the screen, the newest pieces in a violet row and a colour wall to shop by colour.",
  ),
  category: "fashion",
  style: ["bold", "minimal"],
  sortOrder: 34,
  changelog: "Sibgha v1.",
  motionLevel: "cinematic",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The drop shows the newest pieces.
  primary: "newest",
});
