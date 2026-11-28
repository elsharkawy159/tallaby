/**
 * Store fonts (PLAN.md P4-13). A design system may only name a font the
 * storefront actually loads: each entry here is loaded with next/font in
 * apps/ecommerce (`storefront-font.ts`) under the CSS variable `cssVar`, and
 * the dashboard and admin previews load the same set (`store-fonts.ts`).
 *
 * Most fonts cover Arabic and Latin, so one pairing works for both store
 * languages. A `latinOnly` font has no Arabic letters: it may only be the
 * English storefront's font (`typography.headingFontEn` / `bodyFontEn`),
 * never `headingFont` / `bodyFont`, which the Arabic storefront uses.
 * No React here.
 */

export type StoreFont = {
  /** The name stored in `designSystem.typography` (also the Google Fonts family). */
  name: string;
  /** CSS variable next/font defines for it. */
  cssVar: string;
  /** No Arabic letters: English fonts only. */
  latinOnly?: true;
};

export const STORE_FONTS = [
  // Tallaby Classic's typeface; `--font-storefront` is the storefront default.
  { name: "Readex Pro", cssVar: "--font-storefront" },
  { name: "Cairo", cssVar: "--font-sf-cairo" },
  { name: "Tajawal", cssVar: "--font-sf-tajawal" },
  { name: "Almarai", cssVar: "--font-sf-almarai" },
  { name: "IBM Plex Sans Arabic", cssVar: "--font-sf-plex-arabic" },
  { name: "Noto Kufi Arabic", cssVar: "--font-sf-noto-kufi" },
  { name: "El Messiri", cssVar: "--font-sf-el-messiri" },
  // Naskh serif with Latin glyphs: the editorial display face (Atelier template).
  { name: "Amiri", cssVar: "--font-sf-amiri" },
  // The storefront templates 02–38 (Claude Design "Storefront Templates", 2026-10-20):
  // the Arabic-and-Latin faces their designs name.
  { name: "Rubik", cssVar: "--font-sf-rubik" },
  { name: "Noto Sans Arabic", cssVar: "--font-sf-noto-sans-arabic" },
  { name: "Alexandria", cssVar: "--font-sf-alexandria" },
  { name: "Changa", cssVar: "--font-sf-changa" },
  { name: "Noto Naskh Arabic", cssVar: "--font-sf-noto-naskh" },
  { name: "Lalezar", cssVar: "--font-sf-lalezar" },
  { name: "Aref Ruqaa", cssVar: "--font-sf-aref-ruqaa" },
  { name: "Reem Kufi", cssVar: "--font-sf-reem-kufi" },
  { name: "Baloo Bhaijaan 2", cssVar: "--font-sf-baloo-bhaijaan" },
  { name: "Lemonada", cssVar: "--font-sf-lemonada" },
  // More Arabic-and-Latin faces for the seller's font choice (owner, 2026-11-28).
  { name: "Mada", cssVar: "--font-sf-mada" },
  { name: "Vazirmatn", cssVar: "--font-sf-vazirmatn" },
  { name: "Zain", cssVar: "--font-sf-zain" },
  { name: "Kufam", cssVar: "--font-sf-kufam" },
  { name: "Markazi Text", cssVar: "--font-sf-markazi" },
  { name: "Marhey", cssVar: "--font-sf-marhey" },
  { name: "Harmattan", cssVar: "--font-sf-harmattan" },
  { name: "Scheherazade New", cssVar: "--font-sf-scheherazade" },
  { name: "Lateef", cssVar: "--font-sf-lateef" },
  // Latin-only faces: the English storefront's fonts (owner, 2026-11-28).
  { name: "Inter", cssVar: "--font-sf-inter", latinOnly: true },
  { name: "Poppins", cssVar: "--font-sf-poppins", latinOnly: true },
  { name: "DM Sans", cssVar: "--font-sf-dm-sans", latinOnly: true },
  { name: "Manrope", cssVar: "--font-sf-manrope", latinOnly: true },
  { name: "Montserrat", cssVar: "--font-sf-montserrat", latinOnly: true },
  { name: "Outfit", cssVar: "--font-sf-outfit", latinOnly: true },
  { name: "Space Grotesk", cssVar: "--font-sf-space-grotesk", latinOnly: true },
  { name: "Playfair Display", cssVar: "--font-sf-playfair", latinOnly: true },
  { name: "Lora", cssVar: "--font-sf-lora", latinOnly: true },
  { name: "Cormorant Garamond", cssVar: "--font-sf-cormorant", latinOnly: true },
] as const satisfies readonly StoreFont[];

type StoreFontEntry = (typeof STORE_FONTS)[number];

export type StoreFontName = StoreFontEntry["name"];
/** A font with Arabic letters: the only kind `headingFont` / `bodyFont` may name. */
export type ArabicStoreFontName = Exclude<StoreFontEntry, { latinOnly: true }>["name"];

/** The fonts with Arabic letters (any of them also has Latin letters). */
export const ARABIC_STORE_FONTS = STORE_FONTS.filter(
  (font): font is Exclude<StoreFontEntry, { latinOnly: true }> => !("latinOnly" in font),
);

/** Arabic (and shared) heading + body pairing: sets `headingFont` / `bodyFont`. */
export type FontPairing = { id: string; heading: ArabicStoreFontName; body: ArabicStoreFontName };

/** Heading + body pairings offered on Website › Design › Fonts › Arabic. `classic` = no typography set. */
export const FONT_PAIRINGS: readonly FontPairing[] = [
  { id: "classic", heading: "Readex Pro", body: "Readex Pro" },
  { id: "cairo", heading: "Cairo", body: "Cairo" },
  { id: "tajawal", heading: "Tajawal", body: "Tajawal" },
  { id: "kufi", heading: "Noto Kufi Arabic", body: "IBM Plex Sans Arabic" },
  { id: "messiri", heading: "El Messiri", body: "Cairo" },
  { id: "almarai", heading: "Almarai", body: "Tajawal" },
  { id: "amiri", heading: "Amiri", body: "Noto Kufi Arabic" },
  { id: "mada", heading: "Mada", body: "Mada" },
  { id: "vazirmatn", heading: "Vazirmatn", body: "Vazirmatn" },
  { id: "zain", heading: "Zain", body: "Zain" },
  { id: "kufam", heading: "Kufam", body: "Mada" },
  { id: "markazi", heading: "Markazi Text", body: "IBM Plex Sans Arabic" },
  { id: "marhey", heading: "Marhey", body: "Rubik" },
  { id: "harmattan", heading: "Harmattan", body: "Harmattan" },
  { id: "scheherazade", heading: "Scheherazade New", body: "Noto Sans Arabic" },
  { id: "lateef", heading: "Lateef", body: "Almarai" },
];

/**
 * English storefront pairing: sets `headingFontEn` / `bodyFontEn`.
 * `null` fonts (`same`) = no English fonts, English uses the Arabic pairing.
 */
export type EnglishFontPairing = { id: string; heading: StoreFontName | null; body: StoreFontName | null };

/** The English pairing that clears the English fonts. */
export const SAME_AS_ARABIC_PAIRING = "same";

/** Heading + body pairings offered on Website › Design › Fonts › English. */
export const EN_FONT_PAIRINGS: readonly EnglishFontPairing[] = [
  { id: SAME_AS_ARABIC_PAIRING, heading: null, body: null },
  { id: "inter", heading: "Inter", body: "Inter" },
  { id: "poppins", heading: "Poppins", body: "Poppins" },
  { id: "dm-sans", heading: "DM Sans", body: "DM Sans" },
  { id: "manrope", heading: "Manrope", body: "Manrope" },
  { id: "montserrat", heading: "Montserrat", body: "Inter" },
  { id: "outfit", heading: "Outfit", body: "Outfit" },
  { id: "space-grotesk", heading: "Space Grotesk", body: "Inter" },
  { id: "playfair", heading: "Playfair Display", body: "DM Sans" },
  { id: "lora", heading: "Lora", body: "Lora" },
  { id: "cormorant", heading: "Cormorant Garamond", body: "Manrope" },
  { id: "readex", heading: "Readex Pro", body: "Readex Pro" },
  { id: "rubik", heading: "Rubik", body: "Rubik" },
  { id: "alexandria", heading: "Alexandria", body: "Alexandria" },
];

const BY_NAME = new Map<string, StoreFont>(STORE_FONTS.map((font) => [font.name, font]));

/** The loaded font for a stored name (any script), or undefined. */
export function findStoreFont(name: string | null | undefined): StoreFont | undefined {
  return name ? BY_NAME.get(name) : undefined;
}

/** True for a loaded font with no Arabic letters. */
export function isLatinOnlyFont(name: string | null | undefined): boolean {
  return findStoreFont(name)?.latinOnly === true;
}

/** The CSS `font-family` value for a stored font name, or null when the storefront does not load it. */
export function storeFontFamily(name: string | null | undefined): string | null {
  const font = findStoreFont(name);
  return font ? `var(${font.cssVar}), system-ui, sans-serif` : null;
}

type PairingTypography = { headingFont?: string; bodyFont?: string; headingFontEn?: string; bodyFontEn?: string };

/** The pairing a typography object matches (falls back to `classic`). */
export function findFontPairing(typography: PairingTypography | null | undefined): FontPairing {
  const heading = typography?.headingFont ?? "Readex Pro";
  const body = typography?.bodyFont ?? "Readex Pro";
  return FONT_PAIRINGS.find((p) => p.heading === heading && p.body === body) ?? FONT_PAIRINGS[0]!;
}

/**
 * The English pairing a typography object matches: `same` when no English
 * font is set, null when the English fonts match no offered pairing.
 */
export function findEnglishFontPairing(typography: PairingTypography | null | undefined): EnglishFontPairing | null {
  if (!typography?.headingFontEn && !typography?.bodyFontEn) return EN_FONT_PAIRINGS[0]!;
  const heading = typography.headingFontEn ?? typography.headingFont ?? "Readex Pro";
  const body = typography.bodyFontEn ?? typography.bodyFont ?? "Readex Pro";
  return EN_FONT_PAIRINGS.find((p) => p.heading === heading && p.body === body) ?? null;
}
