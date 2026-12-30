// What of a theme's home page its public pictures show (owner, 2026-12-30, ROADMAP F-122j): the first
// screen, and two separate parts of the page below it, never the whole page. Used by template-shots.mjs.

/** Stored pixels kept from the top: the 600 px card, the 1200 px card (the same picture) and the phone. */
export const TOP_HEIGHT = { "": 850, ".lg": 1700, ".mobile": 1300 };

/** The parts below the first screen, cut from the 1200 px wide page. */
export const PART = { width: 1200, height: 750, count: 2, quality: 72 };
/** Page left out between the pictures, so they can't be joined back into one. */
const GAP = 160;
/** The footer, left out when the page is long enough without it. */
const FOOTER = 450;

/** The top of a stored shot; a shorter page stays as it is. */
export function cutTop(image, metadata, suffix) {
  return image.extract({ left: 0, top: 0, width: metadata.width, height: Math.min(metadata.height, TOP_HEIGHT[suffix]) });
}

/** How much changes along each row, 0 for a plain one: a cut through a plain row crops nothing in half. */
async function rowNoise(sharp, page) {
  const { data, info } = await sharp(page).greyscale().resize({ width: 150, height: (await sharp(page).metadata()).height, fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  return Array.from({ length: info.height }, (_, y) => {
    let sum = 0;
    let squares = 0;
    for (let x = 0; x < info.width; x++) {
      const v = data[(y * info.width + x) * info.channels];
      sum += v;
      squares += v * v;
    }
    const mean = sum / info.width;
    return Math.sqrt(Math.max(0, squares / info.width - mean * mean));
  });
}

/**
 * Where the parts start on a 1200 px wide page: one in each half of what is below the first screen, each
 * with its edges on the plainest rows and the fullest picture between them. A short page has fewer.
 */
export function partTops(noise, pageHeight) {
  const from = TOP_HEIGHT[".lg"] + GAP;
  const all = PART.count * (PART.height + GAP) - GAP;
  const room = Math.max(Math.min(all, pageHeight - from), pageHeight - FOOTER - from);
  const count = Math.min(PART.count, Math.floor((room + GAP) / (PART.height + GAP)));
  if (count < 1) return [];
  const share = (room + GAP) / count;
  const before = [0];
  for (const value of noise) before.push(before.at(-1) + value);
  const edge = (y) => Math.max(...noise.slice(Math.max(0, y - 6), y + 6));
  return Array.from({ length: count }, (_, i) => {
    const first = Math.round(from + share * i);
    const last = Math.round(from + share * (i + 1)) - GAP - PART.height;
    let best = first;
    let bestScore = -Infinity;
    for (let top = first; top <= last; top += 4) {
      const inside = (before[top + PART.height] - before[top]) / PART.height;
      const score = inside - edge(top) * 1.5 - edge(top + PART.height - 1) * 1.5;
      if (score > bestScore) [best, bestScore] = [top, score];
    }
    return best;
  });
}

/** The parts of a 1200 px wide page as WebP files, top to bottom. */
export async function cutParts(sharp, page) {
  const { height } = await sharp(page).metadata();
  const tops = partTops(await rowNoise(sharp, page), height);
  return Promise.all(tops.map((top) => sharp(page).extract({ left: 0, top, width: PART.width, height: PART.height }).webp({ quality: PART.quality, effort: 6, smartSubsample: true }).toBuffer()));
}
