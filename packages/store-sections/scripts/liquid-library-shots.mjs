// Add › Sections card pictures of the Liquid section library (ROADMAP F-146b).
//
//   node packages/store-sections/scripts/liquid-library-shots.mjs [--ids a,b] [--base http://localhost:3000] [--locales ar,en] [--list]
//
// Needs tallaby.com (apps/ecommerce) running (`pnpm --filter ecommerce dev`); it draws each entry alone
// with Tallaby Classic's demo store at `/dev-library/section/<entryId>` (the dev library frame draws
// library entries too). For every entry it shoots the entry's section at 390 px and 1440 px wide and
// writes WebP files to apps/dashboard/public/liquid-library:
//   <entryId>.webp            the 1440 px shot, stored 640 px wide: the Add panel card (`libraryThumbnail`)
//   <entryId>.mobile.webp     the 390 px shot at 2x, stored 390 px wide (phone check, shown beside the old design's shot in reviews)
//   <entryId>.<locale>.webp / <entryId>.<locale>.mobile.webp   the same for each other locale asked for
// The card picture is the Arabic shot (Arabic is the default locale). A section taller than 2400 CSS px is cut.
//
// --ids      entry ids to shoot (default: every entry of LIQUID_LIBRARY).
// --locales  default `ar`; `ar,en` also writes the English shots for reviews.
// --concurrency N  pages shot at once (default 1; 2-3 is fine once the dev server has compiled).
// --list     print the default ids and exit.
//
// Playwright is not a dependency of the repo: point PLAYWRIGHT_DIR at an installed `playwright` or
// `playwright-core` package, as for template-shots.mjs. CHROME_PATH picks the browser (default: the newest
// Playwright Chromium in %LOCALAPPDATA%/ms-playwright). sharp comes from Next.
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const OUT = path.join(ROOT, "apps/dashboard/public/liquid-library");

/** How each shot is drawn and stored; `maxKb` is a file's budget (a busier section is re-encoded at a lower quality). */
const KINDS = {
  desktop: { suffix: "", viewport: { width: 1440, height: 900 }, scale: 1, mobile: false, storedWidth: 640, quality: 72, maxKb: 90 },
  mobile: { suffix: ".mobile", viewport: { width: 390, height: 844 }, scale: 2, mobile: true, storedWidth: 390, quality: 66, maxKb: 90 },
};
const MAX_CSS_HEIGHT = 2400;

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

/** tsx's CLI from the pnpm store (it is not a declared dependency, so it isn't resolved by name); null when it isn't installed. */
function tsxCli() {
  const store = path.join(ROOT, "node_modules/.pnpm");
  const dir = fs.existsSync(store) ? fs.readdirSync(store).filter((d) => /^tsx@\d/.test(d)).sort().pop() : undefined;
  const cli = dir && path.join(store, dir, "node_modules/tsx/dist/cli.mjs");
  return cli && fs.existsSync(cli) ? cli : null;
}

/** Every entry id of LIQUID_LIBRARY (the library is TypeScript, so it is read through tsx); pass --ids without tsx. */
function entryIds() {
  const cli = tsxCli();
  if (!cli) throw new Error("tsx not found in node_modules/.pnpm: pass --ids a,b instead.");
  const code = 'import("./src/templates/kit/library/index.ts").then((m) => console.log(JSON.stringify(m.LIQUID_LIBRARY.map((e) => e.id))))';
  const out = execFileSync(process.execPath, [cli, "-e", code], { cwd: path.join(ROOT, "packages/store-sections"), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  return JSON.parse(out.trim().split(/\r?\n/).pop());
}

function loadPlaywright() {
  const dir = process.env.PLAYWRIGHT_DIR;
  const req = createRequire(dir ? path.join(path.resolve(dir), "package.json") : import.meta.url);
  try {
    return dir ? req(path.resolve(dir)) : req("playwright");
  } catch {
    throw new Error("Playwright not found: set PLAYWRIGHT_DIR to an installed playwright or playwright-core package (see template-shots.mjs).");
  }
}

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "ms-playwright");
  if (!base || !fs.existsSync(base)) return undefined;
  return fs
    .readdirSync(base)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .map((d) => path.join(base, d, "chrome-win64/chrome.exe"))
    .find((exe) => fs.existsSync(exe));
}

/** No motion in a still. */
const STILL_CSS = `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;caret-color:transparent!important}html{scroll-behavior:auto!important}nextjs-portal{display:none!important}`;

async function shoot(browser, sharp, id, locale, kindName) {
  const kind = KINDS[kindName];
  const context = await browser.newContext({
    viewport: kind.viewport,
    deviceScaleFactor: kind.scale,
    isMobile: kind.mobile,
    hasTouch: kind.mobile,
    reducedMotion: "reduce",
    locale: locale === "en" ? "en-US" : "ar-EG",
  });
  try {
    const page = await context.newPage();
    const url = `${BASE}/${locale === "en" ? "en/" : ""}dev-library/section/${encodeURIComponent(id)}`;
    const res = await page.goto(url, { waitUntil: "load", timeout: 300000 });
    if (!res || !res.ok()) throw new Error(`${url}: HTTP ${res?.status()}`);
    await page.addStyleTag({ content: STILL_CSS });
    await page.evaluate(async () => {
      for (const img of document.images) img.loading = "eager";
      await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r), setTimeout(r, 15000))))));
      await document.fonts.ready;
    });
    await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await page.waitForTimeout(400);
    // The section alone: the frame's `<main>` (no header or footer for a page section).
    const box = await page.locator("[data-dev-frame] main").boundingBox();
    if (!box || box.height < 8) throw new Error(`${url}: the section drew nothing`);
    const height = Math.min(Math.ceil(box.height), MAX_CSS_HEIGHT);
    const png = await page.screenshot({ fullPage: true, clip: { x: 0, y: Math.max(0, box.y), width: kind.viewport.width, height }, animations: "disabled" });
    const name = `${id}${locale === "ar" ? "" : `.${locale}`}${kind.suffix}.webp`;
    const resized = await sharp(png).resize({ width: kind.storedWidth }).toBuffer();
    let quality = kind.quality;
    let webp = await sharp(resized).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
    while (webp.length > kind.maxKb * 1024 && quality > 40) {
      quality -= 6;
      webp = await sharp(resized).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
    }
    fs.writeFileSync(path.join(OUT, name), webp);
    console.log(`${name.padEnd(48)} ${(webp.length / 1024).toFixed(0)} KB  q${quality}  (section ${Math.ceil(box.height)} css px${box.height > height ? `, cut at ${height}` : ""})`);
  } finally {
    await context.close();
  }
}

const BASE = (option("--base") ?? "http://localhost:3000").replace(/\/+$/, "");

if (flag("--list")) {
  console.log(entryIds().join(","));
  process.exit(0);
}
const ids = option("--ids") ? option("--ids").split(",").map((k) => k.trim()).filter(Boolean) : entryIds();
const locales = (option("--locales") ?? "ar").split(",").map((l) => l.trim()).filter((l) => l === "ar" || l === "en");
fs.mkdirSync(OUT, { recursive: true });
const nextDir = path.dirname(createRequire(import.meta.url).resolve("next/package.json", { paths: [path.join(ROOT, "apps/ecommerce")] }));
const sharp = createRequire(path.join(nextDir, "package.json"))("sharp");
const { chromium } = loadPlaywright();
const browser = await chromium.launch({ executablePath: chromePath() });
const failed = [];
try {
  console.log(`shooting ${ids.length} entries (${locales.join(", ")}): ${ids.join(", ")}`);
  const jobs = ids.flatMap((id) => locales.flatMap((locale) => Object.keys(KINDS).map((kind) => ({ id, locale, kind }))));
  const workers = Math.max(1, Number(option("--concurrency") ?? 1) || 1);
  let next = 0;
  await Promise.all(
    Array.from({ length: workers }, async () => {
      while (next < jobs.length) {
        const { id, locale, kind } = jobs[next++];
        try {
          await shoot(browser, sharp, id, locale, kind);
        } catch (error) {
          failed.push(`${id}.${locale}.${kind}`);
          console.error(`FAILED ${id} ${locale} ${kind}: ${error.message}`);
        }
      }
    }),
  );
} finally {
  await browser.close();
}
if (failed.length) {
  console.error(`failed: ${failed.join(", ")}`);
  process.exitCode = 1;
}
