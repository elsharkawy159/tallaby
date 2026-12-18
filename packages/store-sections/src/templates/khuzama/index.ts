/**
 * Khuzama (`khuzama`, «خُزامى»): the second alternate template of the
 * womens-boutique niche, for a small Instagram boutique of blouses, tops,
 * dresses and everyday pieces (the owner's simple-boutique direction, made
 * editorial), a Liquid theme on the kit (spec
 * `docs/superpowers/specs/2026-12-16-demand-led-themes.md`, wave W7). The
 * niche's primary stays Jouri, its first alternate Siyyan; Khuzama takes no
 * pack and shows its own demo store and photos
 * (`library-media/editions/womens-boutique-khuzama/`). Motion level
 * `refined` (F-148a). Its signature is the week's rail
 * (`sections/week-rail.ts`, kept on apply: it lists the store's own products
 * and categories), and it closes on its own arched footer
 * (`sections/footer.ts`).
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts.
 * Demo store and own copy: demo.ts. No preview yet: the card screenshots are
 * shot after it is registered. No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KHUZAMA_KEY, THEME } from "./theme";

export { KHUZAMA_KEY };

export const KHUZAMA = defineTheme({
  ...THEME,
  key: KHUZAMA_KEY,
  version: 1,
  name: L("خُزامى", "Khuzama"),
  description: L(
    "متجر ملابس نسائية صغير: نصف وردي هادئ بجانب بلوزة على علّاقة، ورف القطع الجديدة بصورة طولية وكلمة من صاحبة المتجر، وفوتر بلون التوت على شكل قوس.",
    "A small women's clothing shop: a soft pink half beside a blouse on a hanger, a rail of new pieces with a tall photo and a note from the owner, and a berry footer shaped as an arch.",
  ),
  category: "fashion",
  style: ["minimal", "luxe"],
  // After Siyyan (1840), the niche's first alternate, before Dafa (1900).
  sortOrder: 1850,
  changelog: "Khuzama v1.",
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
