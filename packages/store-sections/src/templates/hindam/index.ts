/**
 * Hindam (`hindam`): the second alternate template of the `menswear` niche
 * (suits, blazers, formal shirts, dress trousers, shoes and accessories: the
 * wedding, Eid and office wardrobe), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, wave W5). No pack:
 * its own content is the niche's, with its own photos
 * (`library-media/editions/menswear-hindam/`). Motion level `refined`.
 * Its signature is the bespoke occasion board (sections/occasions.ts), and it
 * closes on its own tape footer (sections/footer.ts).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { HINDAM_KEY, THEME } from "./theme";

export { HINDAM_KEY };

export const HINDAM = defineTheme({
  ...THEME,
  key: HINDAM_KEY,
  version: 1,
  name: L("هندام", "Hindam"),
  description: L(
    "متجر ملابس رجالية رسمية: صورة كبيرة لبدلات على حامل، أسماء الأقسام بخط كبير، بطاقات بالاسم والسعر على الصورة، ولوحة إطلالات للزفاف والعيد والعمل.",
    "A formal menswear shop: a large photo of suits on a rail, the categories in large type, cards with the name and price on the photo, and a board of looks for weddings, Eid and the office.",
  ),
  category: "fashion",
  style: ["luxe", "classic"],
  sortOrder: 506,
  changelog: "Hindam v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest pieces.
  primary: "newest",
});
