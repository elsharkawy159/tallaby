import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES, getCodeTemplate } from "./catalog";
import { colorFamily, THEME_COLORS, THEME_FEATURES, themeFacts, type ThemeColor } from "./facts";
import { TEMPLATE_STYLES } from "./traits";

const colorOf = (key: string) => themeFacts(getCodeTemplate(key)!).color;

describe("themeFacts", () => {
  it("counts each feature over what a seller really gets", () => {
    const counts = Object.fromEntries(
      THEME_FEATURES.map((feature) => [feature, CODE_TEMPLATES.filter((t) => themeFacts(t).features.includes(feature)).length]),
    );
    // The fashion batch (F-146h) took a slider (Alwan), a video (Vella), header categories (Zay) and a footer sign-up (Sitara) out of the trees;
    // the accessories batch a slider (Kholkhal), a video (Masa) and header categories.
    // The electronics and mobile accessories batch two sliders (Wasla, Shasha), two videos (Arena, Electronics Luxe), header categories (Volt, Arena) and two footer sign-ups (Zaki, Saa).
    // The beauty and health batch two sliders (Bombi, Ward), two videos (Shaza, Safa), a moving bar (Bombi) and a footer sign-up (Sage).
    // The home and kitchen batch a slider (Beity), a video (Marmar) and five footer sign-ups (Mafrash, Zarea, Tanzim, Sufra, Beity).
    // The food and sweets batch a slider (Souq), a video (Mazaq) and a footer sign-up (Halawa).
    // The kids and sports batch two sliders (Farha, Farfoosh), a moving bar (Farfoosh), header categories (Koora) and seven footer sign-ups (Bambino, Hadaya, Core, Stride, Darraga, Basecamp, Sukoon).
    // The pets and auto batch a moving bar and a countdown (Gheit) and a footer sign-up (Zeina).
    // Tallaby Classic v11 its hero slider (its page sections are Liquid; its header, with the moving bar, stays a tree).
    // The handmade and books batch two videos (Wahag, Toot), header categories (Doodle), two footer sign-ups (Hekaya, Fokhar) and a countdown (Sabat).
    expect(counts).toEqual({ slider: 0, video: 0, movingBar: 2, headerCategories: 0, newsletter: 0, countdown: 0, shopTheLook: 0 });
  });

  it("gives every template a colour and one or two styles", () => {
    for (const template of CODE_TEMPLATES) {
      const { color, styles } = themeFacts(template);
      expect(THEME_COLORS, template.key).toContain(color);
      expect([1, 2], template.key).toContain(styles.length);
      for (const style of styles) expect(TEMPLATE_STYLES, template.key).toContain(style);
    }
  });

  it("is computed once per template", () => {
    const template = CODE_TEMPLATES[0]!;
    expect(themeFacts(template)).toBe(themeFacts(template));
  });

  it("a black theme is black, whatever its accent", () => {
    expect(colorOf("garage")).toBe("black"); // #121417 with #f2b705
    expect(colorOf("core")).toBe("black"); // #101010 with #ff4d4d
    expect(colorOf("fadda")).toBe("black"); // #1d1f22 with silver #c9ccd2
  });

  it("no colour holds more than a third of the themes", () => {
    for (const color of THEME_COLORS) {
      const count = CODE_TEMPLATES.filter((t) => themeFacts(t).color === color).length;
      expect(count, color).toBeLessThanOrEqual(CODE_TEMPLATES.length / 3);
    }
  });
});

describe("colorFamily", () => {
  const cases: [string, ThemeColor][] = [
    ["#111111", "black"],
    ["#7a4a2b", "brown"],
    ["#c62828", "red"],
    ["#f57c00", "orange"],
    ["#f2c200", "yellow"],
    ["#2e7d32", "green"],
    ["#0e7c86", "teal"],
    ["#1565c0", "blue"],
    ["#6a1b9a", "purple"],
    ["#e91e8c", "pink"],
    // Not hex, and neutrals.
    ["red", "black"],
    ["", "black"],
    ["#ffffff", "black"],
    ["#808080", "black"],
    // The doubtful ones: beige, gold, navy, dark green, burgundy, dark brown, aubergine, salmon pink.
    ["#d8c3a5", "brown"],
    ["#b08d57", "brown"],
    ["#d9a441", "yellow"],
    ["#16264a", "blue"],
    ["#1f2b24", "green"],
    ["#6e1834", "red"],
    ["#2a1a12", "brown"],
    ["#2a1e2c", "purple"],
    ["#ff8fab", "pink"],
    ["#FFF", "black"],
  ];
  it.each(cases)("%s is %s", (hex, family) => {
    expect(colorFamily(hex)).toBe(family);
  });
});
