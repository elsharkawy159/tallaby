import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { CODE_TEMPLATES, DEFAULT_TEMPLATE } from "./catalog";
import { LANDING_TEMPLATES } from "./editions/landing-templates";
import { nicheOfTemplate } from "./editions/niche-templates";
import { TEMPLATE_PREVIEW_DIR, TEMPLATE_PREVIEW_WIDTH, TEMPLATE_PART_SIZE, previewParts, previewShot, shotPreview, templatePreview, templatePreviewUrl } from "./preview";
import { PREVIEW_SHOTS } from "./preview-shots.generated";
import type { TemplatePreviewShots } from "./types";
import { partTops } from "../../scripts/shot-cuts.mjs";

/** tallaby.com's public folder, where the shots are served from. */
const PUBLIC = join(__dirname, "../../../../apps/ecommerce/public");

/**
 * The templates shot (2026-11-12; phone shots and re-shot 2026-11-15, `scripts/template-shots.mjs`;
 * every catalog template with a 1200 px desktop file since 2026-11-16, `--all`): each niche
 * template drawn with its row's pack (its own content when it has none), plus Tallaby Classic.
 * The script writes the manifest.
 */
const SHOT = Object.keys(PREVIEW_SHOTS).sort();

/** A shot URL without its cache-busting query: the file path. */
const noQuery = (src: string): string => src.split("?")[0]!;

/** A WebP file's pixel size from its header (VP8, VP8L or VP8X). */
function webpSize(file: string): { width: number; height: number } {
  const b = readFileSync(file);
  if (b.toString("ascii", 0, 4) !== "RIFF" || b.toString("ascii", 8, 12) !== "WEBP") throw new Error(`${file} is not a WebP`);
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

/** A phone shot's file size cap (it is taller than the desktop one). */
const MOBILE_MAX_KB = 300;

/** The 1200 px desktop file's width and size cap (tallaby.com's wide cards and template page). */
const LARGE_WIDTH = 1200;
const LARGE_MAX_KB = 450;

const withPreview = CODE_TEMPLATES.filter((template) => template.preview);

describe("template card screenshots", () => {
  it("covers exactly the templates shot, each a catalog template, and every catalog template", () => {
    expect(withPreview.map((template) => template.key).sort()).toEqual(SHOT);
    expect(SHOT).toEqual(CODE_TEMPLATES.map((template) => template.key).sort());
  });

  it("shows each niche template with its niche row's pack (an alternate: none, it is native), and Tallaby Classic and the landing themes with their own content", () => {
    for (const template of withPreview) {
      const row = nicheOfTemplate(template.key);
      if (template.key === DEFAULT_TEMPLATE.key || LANDING_TEMPLATES.some((r) => r.template === template.key)) {
        expect(row, template.key).toBeUndefined();
        expect(template.preview!.edition, template.key).toBeNull();
        continue;
      }
      expect(row, template.key).toBeDefined();
      expect(template.preview!.edition, template.key).toBe(row!.edition ?? null);
    }
  });

  it("has every file in tallaby.com's public folder, at its declared size and under 150 KB", () => {
    for (const template of withPreview) {
      for (const locale of ["ar", "en"] as const) {
        const shot = template.preview![locale];
        expect(noQuery(shot.src)).toBe(`${TEMPLATE_PREVIEW_DIR}/${template.key}.${locale}.webp`);
        const file = join(PUBLIC, noQuery(shot.src));
        expect(existsSync(file), file).toBe(true);
        expect(webpSize(file), file).toEqual({ width: shot.width, height: shot.height });
        expect(shot.width).toBe(TEMPLATE_PREVIEW_WIDTH);
        expect(readFileSync(file).length, file).toBeLessThan(150 * 1024);
      }
    }
  });

  it("has a phone shot for every template shot, at its declared size and under MOBILE_MAX_KB", () => {
    for (const template of withPreview) {
      for (const locale of ["ar", "en"] as const) {
        const mobile = template.preview![locale].mobile;
        expect(mobile, `${template.key} ${locale}`).toBeDefined();
        expect(noQuery(mobile!.src)).toBe(`${TEMPLATE_PREVIEW_DIR}/${template.key}.${locale}.mobile.webp`);
        const file = join(PUBLIC, noQuery(mobile!.src));
        expect(existsSync(file), file).toBe(true);
        expect(webpSize(file), file).toEqual({ width: mobile!.width, height: mobile!.height });
        expect(readFileSync(file).length, file).toBeLessThan(MOBILE_MAX_KB * 1024);
      }
    }
  });

  it("has a 1200 px desktop file for every template shot, the same page as the 600 px one", () => {
    for (const template of withPreview) {
      for (const locale of ["ar", "en"] as const) {
        const shot = template.preview![locale];
        const large = shot.large;
        expect(large, `${template.key} ${locale}`).toBeDefined();
        expect(noQuery(large!.src)).toBe(`${TEMPLATE_PREVIEW_DIR}/${template.key}.${locale}.lg.webp`);
        const file = join(PUBLIC, noQuery(large!.src));
        expect(existsSync(file), file).toBe(true);
        expect(webpSize(file), file).toEqual({ width: large!.width, height: large!.height });
        expect(large!.width).toBe(LARGE_WIDTH);
        // Both files are resized from one screenshot: twice the height, give or take rounding.
        expect(Math.abs(large!.height - shot.height * 2), file).toBeLessThanOrEqual(2);
        expect(readFileSync(file).length, file).toBeLessThan(LARGE_MAX_KB * 1024);
      }
    }
  });

  it("takes every template's sizes from the generated manifest", () => {
    expect(SHOT.length).toBeGreaterThanOrEqual(22);
    for (const template of withPreview) expect(template.preview!.edition, template.key).toBe(PREVIEW_SHOTS[template.key]!.edition);
  });

  it("leaves no file in the folder that no template declares", () => {
    const declared = new Set(
      withPreview.flatMap((template) =>
        [template.preview!.ar, template.preview!.en]
          .flatMap((shot) => [shot.src, shot.mobile?.src, shot.large?.src])
          .concat(["ar", "en"].flatMap((locale) => previewParts(template.key, locale, undefined, null).map((part) => part.src)))
          .flatMap((src) => (src ? [noQuery(src).split("/").pop()] : [])),
      ),
    );
    /** A theme that is built and not released yet can have its shots there already. */
    const waiting = (file: string) => {
      const key = file.split(".")[0]!;
      return !CODE_TEMPLATES.some((template) => template.key === key) && existsSync(join(__dirname, key, "index.ts"));
    };
    const files = readdirSync(join(PUBLIC, TEMPLATE_PREVIEW_DIR));
    expect(files.filter((file) => !declared.has(file) && !waiting(file))).toEqual([]);
  });
});

const SHOTS: Record<string, TemplatePreviewShots> = {
  vella: {
    edition: "lingerie-sleepwear",
    ar: { desktop: { width: 600, height: 2800 }, mobile: { width: 600, height: 9000 } },
    en: { desktop: { width: 600, height: 2810 }, mobile: { width: 600, height: 9100 } },
  },
  zay: { edition: "menswear", ar: { desktop: { width: 600, height: 2100 } }, en: { desktop: { width: 600, height: 2140 } } },
  fadda: { edition: null, ar: { desktop: { width: 600, height: 2500 }, mobile: { width: 600, height: 8000 } }, en: { desktop: { width: 600, height: 2510 }, mobile: { width: 600, height: 8010 } } },
};

describe("templatePreview with the generated sizes", () => {
  it("uses the generated sizes and phone shots when shot with the same edition", () => {
    const preview = templatePreview("vella", "lingerie-sleepwear", { ar: 2000, en: 2100 }, SHOTS);
    expect(preview.ar).toEqual({
      src: "/template-previews/vella.ar.webp?v=3",
      width: 600,
      height: 2800,
      mobile: { src: "/template-previews/vella.ar.mobile.webp?v=3", width: 600, height: 9000 },
    });
    expect(preview.en.mobile?.height).toBe(9100);
  });

  it("keeps the declared heights, desktop only, when the entry is missing or shot with another edition", () => {
    for (const shots of [{}, SHOTS]) {
      const preview = templatePreview("vella", "dresses", { ar: 2000, en: 2100 }, shots);
      expect(preview).toEqual({
        edition: "dresses",
        ar: { src: "/template-previews/vella.ar.webp?v=3", width: 600, height: 2000 },
        en: { src: "/template-previews/vella.en.webp?v=3", width: 600, height: 2100 },
      });
    }
  });

  it("adds the 1200 px desktop file when the entry has one", () => {
    const shots = { ...SHOTS, zay: { ...SHOTS.zay!, en: { desktop: { width: 600, height: 2140 }, large: { width: 1200, height: 4280 } } } };
    expect(templatePreview("zay", "menswear", { ar: 1, en: 1 }, shots).en).toEqual({
      src: "/template-previews/zay.en.webp?v=3",
      width: 600,
      height: 2140,
      large: { src: "/template-previews/zay.en.lg.webp?v=3", width: 1200, height: 4280 },
    });
    expect(templatePreview("zay", "menswear", { ar: 1, en: 1 }, shots).ar.large).toBeUndefined();
  });

  it("leaves out the phone shot when the entry has none", () => {
    expect(templatePreview("zay", "menswear", { ar: 1, en: 1 }, SHOTS).ar).toEqual({ src: "/template-previews/zay.ar.webp?v=3", width: 600, height: 2100 });
  });

  it("gives an undeclared template its generated preview, and none without an entry", () => {
    const declared = templatePreview("vella", "lingerie-sleepwear", { ar: 2000, en: 2100 }, {});
    expect(shotPreview("vella", declared, SHOTS)).toBe(declared);
    expect(shotPreview("fadda", undefined, SHOTS)).toEqual({
      edition: null,
      ar: { src: "/template-previews/fadda.ar.webp?v=3", width: 600, height: 2500, mobile: { src: "/template-previews/fadda.ar.mobile.webp?v=3", width: 600, height: 8000 } },
      en: { src: "/template-previews/fadda.en.webp?v=3", width: 600, height: 2510, mobile: { src: "/template-previews/fadda.en.mobile.webp?v=3", width: 600, height: 8010 } },
    });
    expect(shotPreview("kasr", undefined, SHOTS)).toBeUndefined();
  });
});

describe("previewShot", () => {
  const preview = templatePreview("vella", "lingerie-sleepwear", { ar: 2000, en: 2100 }, {});

  it("picks the card's language, Arabic by default, when no override is set", () => {
    expect(previewShot(preview, "en", undefined, null)).toEqual({ src: "/template-previews/vella.en.webp?v=3", width: 600, height: 2100, edition: "lingerie-sleepwear" });
    expect(previewShot(preview, "ar", undefined, null)?.height).toBe(2000);
    expect(previewShot(preview, "fr", undefined, null)?.src).toBe("/template-previews/vella.ar.webp?v=3");
  });

  it("shows the English shot in every language during the 2026-11-16 test", () => {
    expect(previewShot(preview, "ar")?.src).toBe("/template-previews/vella.en.webp?v=3");
    expect(previewShot(preview, "en")?.src).toBe("/template-previews/vella.en.webp?v=3");
  });

  it("shows only on a card drawing the same edition", () => {
    expect(previewShot(preview, "ar", "lingerie-sleepwear")).not.toBeNull();
    expect(previewShot(preview, "ar", null)).toBeNull();
    expect(previewShot(preview, "ar", "dresses")).toBeNull();
    expect(previewShot(null, "ar")).toBeNull();
  });

  it("carries the phone shot", () => {
    const shot = previewShot(templatePreview("vella", "lingerie-sleepwear", { ar: 1, en: 1 }, SHOTS), "en");
    expect(shot?.mobile).toEqual({ src: "/template-previews/vella.en.mobile.webp?v=3", width: 600, height: 9100 });
  });

  it("builds another app's URL from the tallaby.com origin", () => {
    expect(templatePreviewUrl("/template-previews/vella.ar.webp", "https://tallaby.com/")).toBe("https://tallaby.com/template-previews/vella.ar.webp");
    expect(templatePreviewUrl("https://cdn.example/x.webp", "https://tallaby.com")).toBe("https://cdn.example/x.webp");
  });
});

describe("what the pictures show", () => {
  it("is the top of the page, never all of it", () => {
    for (const [key, entry] of Object.entries(PREVIEW_SHOTS)) {
      for (const locale of ["ar", "en"] as const) {
        const { desktop, mobile, large } = entry[locale];
        expect(desktop.height, key).toBeLessThanOrEqual(850);
        expect(large!.height, key).toBeLessThanOrEqual(1700);
        expect(mobile!.height, key).toBeLessThanOrEqual(1300);
      }
    }
  });

  it("adds two parts of the page for its own page, at their size", () => {
    for (const key of SHOT) {
      for (const locale of ["ar", "en"]) {
        const parts = previewParts(key, locale, undefined, null);
        expect(parts, key).toHaveLength(2);
        for (const part of parts) {
          const file = join(PUBLIC, noQuery(part.src));
          expect(webpSize(file), file).toEqual(TEMPLATE_PART_SIZE);
          expect(readFileSync(file).length, file).toBeLessThan(200 * 1024);
        }
      }
    }
    expect(previewParts("alwan", "ar")[0]!.src).toBe("/template-previews/alwan.en.part1.webp?v=3");
    expect(previewParts("nothing", "ar")).toEqual([]);
  });

  it("is the same in the storefront and on tallaby.com", () => {
    const own = join(PUBLIC, TEMPLATE_PREVIEW_DIR);
    const copy = join(PUBLIC, "../../marketing/public", TEMPLATE_PREVIEW_DIR);
    expect(readdirSync(copy)).toEqual(readdirSync(own));
    expect(readdirSync(own).filter((file) => !readFileSync(join(copy, file)).equals(readFileSync(join(own, file))))).toEqual([]);
  });
});

describe("partTops", () => {
  it("keeps clear of the first screen, the footer and each other", () => {
    const [first, second] = partTops(new Array(5000).fill(0), 5000);
    expect(first).toBeGreaterThanOrEqual(1860);
    expect(second! - first!).toBeGreaterThanOrEqual(910);
    expect(second! + 750).toBeLessThanOrEqual(4550);
    expect(partTops(new Array(3000).fill(0), 3000)).toHaveLength(1);
    expect(partTops(new Array(2000).fill(0), 2000)).toEqual([]);
  });
});
