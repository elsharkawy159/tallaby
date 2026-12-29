import sharp from "sharp";
import { SHARE_IMAGE_SIZE } from "./share-image.lib";

/** About 40 megapixels: a decoded image beyond this is refused (decompression bombs). */
const MAX_INPUT_PIXELS = 40_000_000;
/** The space a logo gets on the card; the rest is margin. */
const LOGO_BOX = { width: 1000, height: 470 } as const;
const WHITE = { r: 255, g: 255, b: 255 };
const DARK = { r: 17, g: 24, b: 39 };

/**
 * The card's background: the logo's own when its corner is solid, so the card
 * has no visible box; else white, or dark under a see-through logo that is
 * mostly white and would vanish on white.
 */
function cardBackground(rgba: Buffer): { r: number; g: number; b: number } {
  if (rgba[3]! >= 250) return { r: rgba[0]!, g: rgba[1]!, b: rgba[2]! };
  let light = 0;
  let weight = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const alpha = rgba[i + 3]!;
    light += alpha * (0.2126 * rgba[i]! + 0.7152 * rgba[i + 1]! + 0.0722 * rgba[i + 2]!);
    weight += alpha;
  }
  return weight > 0 && light / weight > 215 ? DARK : WHITE;
}

/**
 * A store's logo as a 1200×630 JPEG share card, whole and centred: link
 * previews crop a square logo sent as is, and WhatsApp drops heavy images.
 */
export async function renderLogoCard(bytes: Uint8Array): Promise<Buffer> {
  const { data, info } = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
    .rotate()
    .resize({ ...LOGO_BOX, fit: "inside" })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return sharp({ create: { ...SHARE_IMAGE_SIZE, channels: 3, background: cardBackground(data) } })
    .composite([{ input: data, raw: { width: info.width, height: info.height, channels: 4 }, gravity: "centre" }])
    .jpeg({ quality: 85, progressive: true, mozjpeg: true })
    .toBuffer();
}
