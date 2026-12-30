// The identity gate's picture (docs/themes/identity-gate.md): the top of each theme's home page in grey, side by side,
// so colour can't hide that two themes share a skeleton. The names are printed in order, not drawn.
//
//   node .claude/skills/store-templates/scripts/theme-identity.mjs <key,key,...> [--phone] [--out file.png]
//
// It reads the gallery shots, or the pictures flagship-preview.mjs left in <temp>/tallaby-flagship/<key>/ for a theme not released yet.
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const sharp = createRequire(path.join(ROOT, "apps/ecommerce/package.json"))("sharp");
const args = process.argv.slice(2);
const phone = args.includes("--phone");
const out = args.includes("--out") ? args[args.indexOf("--out") + 1] : path.join(os.tmpdir(), "theme-identity.png");
const keys = args.find((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--out")?.split(",") ?? [];
if (!keys.length) throw new Error("Usage: theme-identity.mjs <key,key,...> [--phone] [--out file.png]");

const [WIDTH, HEIGHT, GAP, COLUMNS] = phone ? [220, 460, 12, 7] : [380, 520, 12, 4];
const pictureOf = (key) =>
  [
    path.join(ROOT, "apps/ecommerce/public/template-previews", `${key}.ar.${phone ? "mobile" : "lg"}.webp`),
    path.join(os.tmpdir(), "tallaby-flagship", key, `home.ar.${phone ? 390 : 1440}.png`),
  ].find((file) => fs.existsSync(file));

const missing = keys.filter((key) => !pictureOf(key));
if (missing.length) throw new Error(`No picture of ${missing.join(", ")}: run flagship-preview.mjs for it first`);

const tiles = await Promise.all(
  keys.map(async (key, i) => ({
    input: await sharp(pictureOf(key)).resize({ width: WIDTH, height: HEIGHT, fit: "cover", position: "top" }).grayscale().png().toBuffer(),
    left: GAP + (i % COLUMNS) * (WIDTH + GAP),
    top: GAP + Math.floor(i / COLUMNS) * (HEIGHT + GAP),
  })),
);
const columns = Math.min(COLUMNS, keys.length);
await sharp({ create: { width: GAP + columns * (WIDTH + GAP), height: GAP + Math.ceil(keys.length / COLUMNS) * (HEIGHT + GAP), channels: 3, background: "#ffffff" } })
  .composite(tiles)
  .png()
  .toFile(out);
for (let i = 0; i < keys.length; i += COLUMNS) console.log(`row ${i / COLUMNS + 1}: ${keys.slice(i, i + COLUMNS).join(", ")}`);
console.log(out);
