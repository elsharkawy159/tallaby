// Draws a flagship theme's pages to files and shoots them (references/flagship-themes.md, "Checks").
//
//   SHARP_DIR=<installed sharp> PLAYWRIGHT_DIR=<installed playwright-core> \
//     node .claude/skills/store-templates/scripts/flagship-preview.mjs <key> [home,about,contact,faq] [--from <inbox folder>=slug,slug:newName]
//
// 1. --from copies checked photos of another inbox folder into .editions-inbox/18-flagship/<key>/.
// 2. Every PNG there becomes a WebP (cut-outs trimmed, their alpha cleaned) in .editions-inbox/18-flagship-webp/<key>/.
// 3. The pages are drawn as files with the store's own renderer (scripts/liquid-template-preview.pages.tsx).
// 4. ar and en at 1440 and 390 px are shot; it prints sideways overflow, broken photos and tap targets under 44 px.
// Look at <temp>/tallaby-flagship/<key>/home.jpg (computer and phone side by side), then at the full-size PNGs.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");
const PKG = path.join(ROOT, "packages/store-sections");
const args = process.argv.slice(2);
const from = args.flatMap((arg, i) => (arg === "--from" ? [args[i + 1]] : []));
const [key, pages = "home"] = args.filter((arg, i) => !arg.startsWith("--") && args[i - 1] !== "--from");
if (!key) throw new Error("Usage: flagship-preview.mjs <key> [pages] [--from folder=slug,slug]");

const require = createRequire(path.join(PKG, "package.json"));
/* eslint-disable turbo/no-undeclared-env-vars -- local tool */
const sharp = require(process.env.SHARP_DIR || "sharp");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright-core");
const executablePath = process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
/* eslint-enable turbo/no-undeclared-env-vars */

const INBOX = path.join(ROOT, ".editions-inbox");
const photos = path.join(INBOX, "18-flagship", key);
const out = path.join(os.tmpdir(), "tallaby-flagship", key);
/** The upload-ready WebP pictures, kept beside the originals (git-ignored); flagship-upload.mjs sends them. */
const ready = path.join(INBOX, "18-flagship-webp", key);
const assets = path.join(out, "assets");
fs.mkdirSync(photos, { recursive: true });
fs.mkdirSync(ready, { recursive: true });
fs.rmSync(assets, { recursive: true, force: true });

for (const item of from) {
  const [folder, list] = item.split("=");
  for (const entry of list.split(",")) {
    const [slug, name = slug] = entry.split(":");
    const target = path.join(photos, `${name}.png`);
    if (!fs.existsSync(target)) fs.copyFileSync(path.join(INBOX, folder, `${slug}.png`), target);
  }
}

/** A cut-out without the faint dust its transparent paper keeps, trimmed to its subject. */
async function cutout(file) {
  const { data, info } = await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 3; i < data.length; i += 4) if (data[i] < 40) data[i] = 0;
  return sharp(data, { raw: info }).png().toBuffer().then((png) => sharp(png).trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 1 }).png().toBuffer());
}
/** A packshot trimmed to its product and centred on a white square, so every product fills its card alike. */
async function packshot(file) {
  const { data, info } = await sharp(file).flatten({ background: "#ffffff" }).trim({ background: "#ffffff", threshold: 14 }).png().toBuffer({ resolveWithObject: true });
  const side = Math.round(Math.max(info.width, info.height) * 1.14);
  const [x, y] = [side - info.width, side - info.height];
  return sharp(data).extend({ top: y >> 1, bottom: y - (y >> 1), left: x >> 1, right: x - (x >> 1), background: "#ffffff" }).png().toBuffer();
}
for (const file of fs.readdirSync(photos).filter((name) => name.endsWith(".png"))) {
  const source = path.join(photos, file);
  const target = path.join(ready, file.replace(/\.png$/, ".webp"));
  if (fs.existsSync(target) && fs.statSync(target).mtimeMs > fs.statSync(source).mtimeMs) continue;
  if (file.startsWith("cut-")) await sharp(await cutout(source)).resize({ width: 1300, height: 1500, fit: "inside", withoutEnlargement: true }).webp({ quality: 84, alphaQuality: 90 }).toFile(target);
  else if (file.startsWith("scene-")) await sharp(source).resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 80 }).toFile(target);
  else await sharp(await packshot(source)).resize({ width: 1000, withoutEnlargement: true }).webp({ quality: 82 }).toFile(target);
}

for (const file of fs.readdirSync(ready)) if (!fs.existsSync(path.join(photos, file.replace(/.webp$/, ".png")))) fs.rmSync(path.join(ready, file));
fs.cpSync(ready, assets, { recursive: true });

const vitest = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");
const drawn = spawnSync(process.execPath, [vitest, "run", "--config", "scripts/liquid-template-preview.vitest.config.ts"], {
  cwd: PKG, encoding: "utf8", env: { ...process.env, LIQUID_PREVIEW_OUT: out, LIQUID_PREVIEW_KEY: key },
});
if (drawn.status !== 0) throw new Error(`${drawn.stdout}\n${drawn.stderr}`.slice(-3000));
for (const line of `${drawn.stdout}${drawn.stderr}`.split("\n").filter((text) => text.includes("Missing compiled"))) console.log(line);

const browser = await chromium.launch({ executablePath });
for (const slug of pages.split(",")) {
  for (const locale of ["ar", "en"]) {
    for (const width of [1440, 390]) {
      const page = await browser.newPage({ viewport: { width, height: width > 600 ? 900 : 844 }, reducedMotion: "reduce" });
      await page.goto(pathToFileURL(path.join(out, `${slug}.${locale}.html`)).href);
      const report = await page.evaluate(async () => {
        await document.fonts.ready;
        for (const img of document.images) Object.assign(img, { loading: "eager", decoding: "sync" });
        const shown = [...document.images].filter((img) => img.getClientRects().length);
        // A lazy photo decodes at once while it is still empty: wait for its load.
        await Promise.all(shown.map((img) => (img.complete && img.naturalWidth ? null : new Promise((done) => { img.onload = img.onerror = done; setTimeout(done, 5000); }))));
        await Promise.all(shown.map((img) => img.decode().catch(() => null)));
        const small = [...document.querySelectorAll("[data-section-id] :is(a,button,summary)")].filter((el) => {
          const box = el.getBoundingClientRect();
          return box.width && box.height && (box.width < 43.5 || box.height < 43.5) && !el.classList.contains("before:inset-0");
        });
        return {
          tall: document.documentElement.scrollHeight,
          overflow: document.documentElement.scrollWidth - innerWidth,
          broken: shown.filter((img) => !img.naturalWidth).map((img) => img.src.split("/").pop()),
          smallTargets: [...new Set(small.map((el) => el.className || el.tagName))].slice(0, 6),
          h1: document.querySelectorAll("h1").length,
        };
      });
      // Far-off photos are painted only once they come near the screen.
      for (let y = 0; y < report.tall; y += 700) {
        await page.evaluate((top) => scrollTo(0, top), y);
        await page.waitForTimeout(60);
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.waitForTimeout(300);
      await page.screenshot({ path: path.join(out, `${slug}.${locale}.${width}.png`), fullPage: true });
      console.log(slug, locale, width, JSON.stringify(report));
      await page.close();
    }
  }
  for (const locale of ["ar", "en"]) {
    const shots = await Promise.all([[1440, 900], [390, 340]].map(([width, shown]) => sharp(path.join(out, `${slug}.${locale}.${width}.png`)).resize({ width: shown }).toBuffer({ resolveWithObject: true })));
    await sharp({ create: { width: 1250, height: Math.max(...shots.map((shot) => shot.info.height)), channels: 3, background: "#777777" } })
      .composite(shots.map((shot, i) => ({ input: shot.data, left: i * 910, top: 0 }))).jpeg({ quality: 82 }).toFile(path.join(out, locale === "ar" ? `${slug}.jpg` : `${slug}.en.jpg`));
  }
}
await browser.close();
console.log("Pictures:", out);
