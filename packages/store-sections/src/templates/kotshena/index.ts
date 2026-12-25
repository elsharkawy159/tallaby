/**
 * Kotshena (`kotshena`): the template of the `digital-games` niche (question
 * and challenge games for couples, friends and families, printables, planners
 * and e-books sold as files), the first of the `digital-products` industry. A
 * Liquid theme on the kit, native (no pack), with its own drawn covers
 * (`library-media/editions/digital-games/`). ROADMAP F-157.
 *
 * Tokens and the design plan: theme.ts. Home, pages and binds: home.ts. Demo
 * store and own copy: demo.ts. Bespoke sections: the card hero
 * (sections/hero.ts) and the deck of cards to turn over (sections/deck.ts).
 * No React here.
 */
import { L } from "../../designs/_kit";
import { defineTheme } from "../kit/theme";
import { CONTENT, DEMO } from "./demo";
import { BIND, FOOTER, HEADER, HOME, NEUTRAL, PAGES } from "./home";
import { KOTSHENA_KEY, THEME } from "./theme";

export { KOTSHENA_KEY };

export const KOTSHENA = defineTheme({
  ...THEME,
  key: KOTSHENA_KEY,
  version: 1,
  name: L("كوتشينة", "Kotshena"),
  description: L(
    "متجر ألعاب وملفات رقمية مرسوم كأوراق اللعب: خلفية عنابية وبطاقة سؤال في البداية، وبطاقات يقلبها الزائر ليجرّب اللعبة، وخطوات توضّح كيف يصل الملف.",
    "A shop for digital games and files, drawn like playing cards: a burgundy table with a question card up front, cards visitors turn over to try the game, and steps that show how the file arrives.",
  ),
  category: "digital-products",
  style: ["playful", "bold"],
  sortOrder: 1600,
  changelog: "Kotshena v1.",
  motionLevel: "refined",
  header: HEADER,
  footer: FOOTER,
  home: HOME,
  pages: PAGES,
  demo: DEMO,
  content: CONTENT,
  bind: BIND,
  neutral: NEUTRAL,
  // The main grid shows the newest files.
  primary: "newest",
});
