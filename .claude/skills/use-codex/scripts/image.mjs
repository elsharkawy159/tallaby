// Resizes and compresses a generated image, and makes a light/dark preview.
//   node image.mjs <source> <output .png|.webp> [size=512]
import { mkdirSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const [source, output, size = "512"] = process.argv.slice(2);
if (!source || !/\.(png|webp)$/i.test(output ?? "")) {
  console.error("Usage: image.mjs <source> <output .png|.webp> [size]");
  process.exit(2);
}
// sharp is a dependency of the apps, not of the repo root.
const store = join(dirname(fileURLToPath(import.meta.url)), "../../../../node_modules/.pnpm");
const folder = readdirSync(store).filter((name) => name.startsWith("sharp@")).sort().at(-1);
if (!folder) throw new Error("sharp not found: run pnpm install");
const sharp = createRequire(import.meta.url)(join(store, folder, "node_modules/sharp"));

const px = Number(size);
const art = await sharp(source).resize(px, px, { fit: "contain", background: "#00000000" }).png().toBuffer();
mkdirSync(dirname(resolve(output)), { recursive: true });
const image = sharp(art);
await (/\.webp$/i.test(output) ? image.webp({ quality: 85 }) : image.png({ palette: true, quality: 85, effort: 10 })).toFile(output);

const { isOpaque } = await sharp(art).stats();
const dark = await sharp({ create: { width: px, height: px, channels: 3, background: "#142126" } }).png().toBuffer();
const final = await sharp(output).png().toBuffer();
const preview = `${source.replace(/\.\w+$/, "")}.preview.png`;
await sharp({ create: { width: px * 2, height: px, channels: 3, background: "#ffffff" } })
  .composite([{ input: dark, left: px, top: 0 }, { input: final, left: 0, top: 0 }, { input: final, left: px, top: 0 }])
  .png()
  .toFile(preview);
console.log(`${output}: ${Math.round(statSync(output).size / 1024)} KB, ${isOpaque ? "SOLID background" : "transparent"}. Preview: ${preview}`);
