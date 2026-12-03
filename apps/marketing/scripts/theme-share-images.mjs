// The share images of themes.tallaby.com's theme pages: the top 1200×630 of
// each theme's English desktop shot, as JPEG because some link previews don't
// read WebP. Run it after packages/store-sections/scripts/template-shots.mjs:
//
//   node apps/marketing/scripts/theme-share-images.mjs [key ...]
import { mkdir, readdir } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const app = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// This app has no image library of its own; the storefront app does.
const sharp = createRequire(path.join(app, "../ecommerce/package.json"))("sharp");

const SHOTS = path.join(app, "public/template-previews");
const OUT = path.join(app, "public/theme-share");
const SUFFIX = ".en.lg.webp";

const only = process.argv.slice(2);
const keys = (await readdir(SHOTS)).filter((file) => file.endsWith(SUFFIX)).map((file) => file.slice(0, -SUFFIX.length));
await mkdir(OUT, { recursive: true });
for (const key of keys.filter((entry) => !only.length || only.includes(entry))) {
  await sharp(path.join(SHOTS, `${key}${SUFFIX}`)).extract({ left: 0, top: 0, width: 1200, height: 630 }).jpeg({ quality: 78, mozjpeg: true }).toFile(path.join(OUT, `${key}.jpg`));
}
console.log(`${only.length || keys.length} share images in ${OUT}`);
