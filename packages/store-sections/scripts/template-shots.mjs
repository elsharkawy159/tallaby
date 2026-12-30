// Gallery card screenshots of the templates' home pages (owner, 2026-11-12 desktop; 2026-11-15 phone).
//
//   node packages/store-sections/scripts/template-shots.mjs [--keys a,b] [--base http://localhost:3000] [--list]
//
// Needs tallaby.com (apps/ecommerce) running (`pnpm --filter ecommerce dev`); it draws each template
// with its niche pack at `/template-preview/<key>?edition=<niche>`. For every key and language (ar, en)
// it shoots the home page twice and writes WebP files to public/template-previews of apps/ecommerce and
// apps/marketing (the same files). They show the top of the page and two parts of it, never the whole
// page, so a theme can't be copied from its pictures (owner, 2026-12-30; shot-cuts.mjs):
//   <key>.<locale>.webp         drawn 1280 px wide, stored 600 px wide
//   <key>.<locale>.mobile.webp  drawn 400 px wide at 2x, stored 600 px wide
//   <key>.<locale>.lg.webp      the same desktop shot stored 1200 px wide (2026-11-16): tallaby.com's
//                               tall gallery cards on wide or 2x screens and its theme page
//   <key>.<locale>.part1.webp   two parts further down the page, 1200 px wide, for the theme page
//   <key>.<locale>.part2.webp
// then rewrites src/templates/preview-shots.generated.ts from every file in that folder.
//
// --keys   template keys to shoot (default: every "ready" row of NICHE_TEMPLATES, and every alternate of
//          NICHE_ALTERNATES (native, no edition), whose pack, or native template, draws the generated
//          photos (`editionPhoto(`)). Re-run with new keys as more niches become ready; files of other
//          templates are kept.
// --all    every catalog template (2026-11-16): each NICHE_TEMPLATES row, whatever its status, drawn
//          with its edition (its own content when it has none), each alternate, plus Tallaby Classic.
// --concurrency N  pages shot at once (default 1; 2-3 is fine once the dev server has compiled).
// --list   print the default keys and exit.
// --manifest-only  rewrite the manifest from the files without shooting.
//
// Playwright is not a dependency of the repo: point PLAYWRIGHT_DIR at an installed `playwright` or
// `playwright-core` package (e.g. `npm i --prefix F:/tmp-build/pw playwright-core`, then
// PLAYWRIGHT_DIR=F:/tmp-build/pw/node_modules/playwright-core). CHROME_PATH picks the browser
// (default: the newest Playwright Chromium in %LOCALAPPDATA%/ms-playwright). sharp comes from Next.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PART, cutParts, cutTop } from "./shot-cuts.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "../../..");
const TEMPLATES = path.join(ROOT, "packages/store-sections/src/templates");
const OUT = path.join(ROOT, "apps/ecommerce/public/template-previews");
/** tallaby.com and themes.tallaby.com serve their own copy. */
const COPY = path.join(ROOT, "apps/marketing/public/template-previews");
const MANIFEST = path.join(TEMPLATES, "preview-shots.generated.ts");

/**
 * How each kind of shot is drawn and stored. `maxKb` is a file's budget (under the caps in
 * src/templates/preview.test.ts): a busier page is re-encoded at a lower quality until it fits.
 */
const KINDS = {
  desktop: {
    viewport: { width: 1280, height: 800 },
    scale: 1,
    mobile: false,
    maxCssHeight: 6000,
    outputs: [
      { suffix: "", storedWidth: 600, quality: 72, maxKb: 145 },
      { suffix: ".lg", storedWidth: 1200, quality: 60, maxKb: 420 },
    ],
  },
  mobile: { viewport: { width: 400, height: 860 }, scale: 2, mobile: true, maxCssHeight: 6000, outputs: [{ suffix: ".mobile", storedWidth: 600, quality: 66, maxKb: 290 }] },
};
/** Tallaby Classic, the default template: in the catalog but not a niche row; drawn with its own content. */
const CLASSIC_KEY = "tallaby-classic";
const LOCALES = ["ar", "en"];

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};

/** NICHE_TEMPLATES rows (one per line in niche-templates.ts, as that file requires), then the NICHE_ALTERNATES rows. */
function nicheRows() {
  const source = fs.readFileSync(path.join(TEMPLATES, "editions/niche-templates.ts"), "utf8");
  const re = /\{\s*niche:\s*"([^"]+)",\s*template:\s*"([^"]+)"(?:,\s*edition:\s*"([^"]+)")?,\s*status:\s*"([^"]+)"\s*\}/g;
  const rows = [...source.matchAll(re)].map(([, niche, template, edition, status]) => ({ niche, template, edition: edition ?? null, status }));
  return [...rows, ...alternateRows(source)];
}

/**
 * NICHE_ALTERNATES rows (2026-12-16): `"niche": ["key", …],` in its block, one niche per line.
 * Alternates are native: no edition, always shown ("ready").
 */
function alternateRows(source) {
  const block = source.match(/export const NICHE_ALTERNATES[^=]*=\s*\{([^}]*)\}/)?.[1];
  if (block === undefined) throw new Error("NICHE_ALTERNATES not found in niche-templates.ts");
  return [...block.matchAll(/"?([a-z0-9-]+)"?\s*:\s*\[([^\]]*)\]/g)].flatMap(([, niche, list]) =>
    [...list.matchAll(/"([^"]+)"/g)].map(([, template]) => ({ niche, template, edition: null, status: "ready" })),
  );
}

/** LANDING_TEMPLATES rows (landing themes, ROADMAP F-132): their own content, no edition. */
function landingRows() {
  const source = fs.readFileSync(path.join(TEMPLATES, "editions/landing-templates.ts"), "utf8");
  const re = /\{\s*niche:\s*"([^"]+)",\s*template:\s*"([^"]+)"\s*\}/g;
  return [...source.matchAll(re)].map(([, niche, template]) => ({ niche, template, edition: null, status: "landing" }));
}

/** Every catalog template with the edition its gallery card shows: the niche rows, the landing themes, then Tallaby Classic. */
function catalogRows(rows) {
  return [...rows, ...landingRows(), { niche: null, template: CLASSIC_KEY, edition: null, status: "default" }];
}

function filesUnder(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(path.join(dir, e.name)) : [path.join(dir, e.name)]));
}

/** Ready rows that draw the generated photos: the pack (edition rows) or the template itself (native rows). */
function readyKeys(rows) {
  const packs = filesUnder(path.join(TEMPLATES, "editions/packs"));
  const usesPhotos = (file) => !!file && fs.existsSync(file) && fs.readFileSync(file, "utf8").includes("editionPhoto(");
  return rows
    .filter((row) => row.status === "ready")
    .filter((row) => usesPhotos(row.edition ? packs.find((f) => path.basename(f) === `${row.edition}.ts`) : path.join(TEMPLATES, row.template, "index.ts")))
    .map((row) => row.template);
}

/** A WebP file's pixel size from its header (VP8, VP8L or VP8X). */
function webpSize(file) {
  const b = fs.readFileSync(file);
  const chunk = b.toString("ascii", 12, 16);
  if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
  if (chunk === "VP8L") {
    const bits = b.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff) };
  }
  return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
}

/** Rewrites the manifest from every complete set of files in the folder (both languages' desktop shots; phone shots when both exist). */
function writeManifest(rows) {
  const editionOf = new Map(rows.map((row) => [row.template, row.edition]));
  const files = new Set(fs.readdirSync(OUT));
  const keys = [...new Set([...files].map((f) => f.match(/^(.+)\.(ar|en)\.webp$/)?.[1]).filter(Boolean))].sort();
  const entries = {};
  for (const key of keys) {
    if (!editionOf.has(key)) {
      console.warn(`skip ${key}: not in NICHE_TEMPLATES or NICHE_ALTERNATES`);
      continue;
    }
    if (!LOCALES.every((l) => files.has(`${key}.${l}.webp`))) {
      console.warn(`skip ${key}: a language's desktop shot is missing`);
      continue;
    }
    const withMobile = LOCALES.every((l) => files.has(`${key}.${l}.mobile.webp`));
    const withLarge = LOCALES.every((l) => files.has(`${key}.${l}.lg.webp`));
    const parts = Array.from({ length: PART.count }, (_, i) => i + 1).filter((n) => LOCALES.every((l) => files.has(`${key}.${l}.part${n}.webp`))).length;
    const entry = { edition: editionOf.get(key), parts };
    for (const l of LOCALES) {
      entry[l] = {
        desktop: webpSize(path.join(OUT, `${key}.${l}.webp`)),
        ...(withMobile ? { mobile: webpSize(path.join(OUT, `${key}.${l}.mobile.webp`)) } : {}),
        ...(withLarge ? { large: webpSize(path.join(OUT, `${key}.${l}.lg.webp`)) } : {}),
      };
    }
    entries[key] = entry;
  }
  const body = Object.entries(entries)
    .map(([key, e]) => {
      const size = (s) => `{ width: ${s.width}, height: ${s.height} }`;
      const locale = (l) => `${l}: { desktop: ${size(e[l].desktop)}${e[l].mobile ? `, mobile: ${size(e[l].mobile)}` : ""}${e[l].large ? `, large: ${size(e[l].large)}` : ""} }`;
      return `  ${JSON.stringify(key)}: { edition: ${JSON.stringify(e.edition)}, parts: ${e.parts}, ${locale("ar")}, ${locale("en")} },`;
    })
    .join("\n");
  fs.writeFileSync(
    MANIFEST,
    `// Generated by packages/store-sections/scripts/template-shots.mjs from the files in\n// apps/ecommerce/public/template-previews. Do not edit by hand: re-run the script.\nimport type { TemplatePreviewShots } from "./types";\n\nexport const PREVIEW_SHOTS: Readonly<Record<string, TemplatePreviewShots>> = {\n${body}\n};\n`,
  );
  console.log(`manifest: ${Object.keys(entries).length} templates -> ${path.relative(ROOT, MANIFEST)}`);
}

function loadPlaywright() {
  const dir = process.env.PLAYWRIGHT_DIR;
  const req = createRequire(dir ? path.join(path.resolve(dir), "package.json") : import.meta.url);
  try {
    return dir ? req(path.resolve(dir)) : req("playwright");
  } catch {
    throw new Error("Playwright not found: set PLAYWRIGHT_DIR to an installed playwright or playwright-core package (see the header of this script).");
  }
}

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "ms-playwright");
  if (!base || !fs.existsSync(base)) return undefined;
  const found = fs
    .readdirSync(base)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .map((d) => path.join(base, d, "chrome-win64/chrome.exe"))
    .find((exe) => fs.existsSync(exe));
  return found;
}

/** No motion in a still: transitions, animations and smooth scrolling off. */
const STILL_CSS = `*,*::before,*::after{animation-duration:0s!important;animation-delay:0s!important;animation-iteration-count:1!important;transition:none!important;caret-color:transparent!important}html{scroll-behavior:auto!important}`;

/** Scrolls the page through so lazy images load and reveal-on-scroll sections show, then waits for images and fonts. */
async function settle(page, maxCssHeight) {
  await page.addStyleTag({ content: STILL_CSS });
  const missing = await page.evaluate(async (limit) => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const waitFor = (img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r), setTimeout(r, 15000))));
    const unloaded = () => [...document.images].filter((img) => img.currentSrc && (!img.complete || img.naturalWidth === 0));
    const step = Math.max(300, Math.floor(innerHeight * 0.8));
    for (let y = 0; y < Math.min(document.documentElement.scrollHeight, limit + innerHeight); y += step) {
      scrollTo(0, y);
      await pause(120);
    }
    scrollTo(0, 0);
    // Fixed layers below the top (the phone bottom bar, pop-ups, Next's dev badge) would land mid-page
    // in a full-page shot; a fixed header at the top stays.
    document.querySelectorAll("nextjs-portal").forEach((el) => el.remove());
    for (const el of document.body.querySelectorAll("*"))
      if (getComputedStyle(el).position === "fixed" && el.getBoundingClientRect().top > 120) el.style.setProperty("display", "none", "important");
    for (const img of document.images) img.loading = "eager";
    await Promise.all([...document.images].map(waitFor));
    // Under load a slow image can miss the wait and show as an empty box in the shot (2026-12-15:
    // bambino's and gifts-warm's Arabic cards). Ask again twice, then report what is still missing.
    for (let round = 0; round < 2 && unloaded().length; round++) {
      for (const img of unloaded()) {
        const src = img.getAttribute("src");
        img.removeAttribute("src");
        if (src) img.setAttribute("src", src);
      }
      await Promise.all(unloaded().map(waitFor));
    }
    await document.fonts.ready;
    return unloaded().map((img) => img.currentSrc || img.getAttribute("src"));
  }, maxCssHeight);
  // A broken photo (a removed stock photo, a wrong slot) must not slip into a card unnoticed.
  for (const src of missing) console.warn(`  ! image did not load: ${src}`);
  await page.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(600);
}

const save = (name, webp) => [OUT, COPY].forEach((dir) => fs.writeFileSync(path.join(dir, name), webp));

/** The page's parts, without one left from a longer page shot before. */
async function saveParts(sharp, page, name) {
  const parts = await cutParts(sharp, page);
  for (let n = 1; n <= PART.count; n++) {
    if (parts[n - 1]) save(`${name}.part${n}.webp`, parts[n - 1]);
    else [OUT, COPY].forEach((dir) => fs.rmSync(path.join(dir, `${name}.part${n}.webp`), { force: true }));
  }
}

async function shoot(browser, sharp, key, edition, locale, kindName) {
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
    const url = `${BASE}/${locale === "en" ? "en/" : ""}template-preview/${key}${edition ? `?edition=${encodeURIComponent(edition)}` : ""}`;
    const res = await page.goto(url, { waitUntil: "load", timeout: 300000 });
    debug(`loaded ${url}`);
    if (!res || !res.ok()) throw new Error(`${url}: HTTP ${res?.status()}`);
    await settle(page, kind.maxCssHeight);
    debug("settled");
    const cssHeight = await page.evaluate(() => document.documentElement.scrollHeight);
    const height = Math.min(cssHeight, kind.maxCssHeight);
    const png = await page.screenshot({ fullPage: true, clip: { x: 0, y: 0, width: kind.viewport.width, height }, animations: "disabled" });
    for (const output of kind.outputs) {
      const file = path.join(OUT, `${key}.${locale}${output.suffix}.webp`);
      const page = await sharp(png).resize({ width: output.storedWidth }).toBuffer();
      const resized = await cutTop(sharp(page), await sharp(page).metadata(), output.suffix).toBuffer();
      if (output.storedWidth === PART.width) await saveParts(sharp, page, `${key}.${locale}`);
      let quality = output.quality;
      let webp = await sharp(resized).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
      while (webp.length > output.maxKb * 1024 && quality > 40) {
        quality -= 6;
        webp = await sharp(resized).webp({ quality, effort: 6, smartSubsample: true }).toBuffer();
      }
      save(path.basename(file), webp);
      const info = { ...(await sharp(webp).metadata()), size: webp.length };
      console.log(`${path.basename(file).padEnd(36)} ${info.width}x${info.height}  ${(info.size / 1024).toFixed(0)} KB  q${quality}  (page ${cssHeight} css px${cssHeight > height ? `, cut at ${height}` : ""})`);
    }
  } finally {
    await context.close();
  }
}

const debug = (message) => process.env.SHOTS_DEBUG && console.log(`  … ${message}`);
const BASE = (option("--base") ?? "http://localhost:3000").replace(/\/+$/, "");
const rows = nicheRows();
const catalog = catalogRows(rows);

if (flag("--list")) {
  console.log(readyKeys(rows).join(","));
  process.exit(0);
}
if (!flag("--manifest-only")) {
  const keys = option("--keys")
    ? option("--keys").split(",").map((k) => k.trim()).filter(Boolean)
    : flag("--all")
      ? catalog.map((row) => row.template)
      : readyKeys(rows);
  const editionOf = new Map(catalog.map((row) => [row.template, row.edition]));
  const unknown = keys.filter((k) => !editionOf.has(k));
  if (unknown.length) throw new Error(`Not in NICHE_TEMPLATES, NICHE_ALTERNATES or Tallaby Classic: ${unknown.join(", ")}`);
  const nextDir = path.dirname(createRequire(import.meta.url).resolve("next/package.json", { paths: [path.join(ROOT, "apps/ecommerce")] }));
  const sharp = createRequire(path.join(nextDir, "package.json"))("sharp");
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ executablePath: chromePath() });
  const failed = [];
  try {
    console.log(`shooting ${keys.length}: ${keys.join(", ")}`);
    const jobs = keys.flatMap((key) => LOCALES.flatMap((locale) => Object.keys(KINDS).map((kind) => ({ key, locale, kind }))));
    const workers = Math.max(1, Number(option("--concurrency") ?? 1) || 1);
    let next = 0;
    await Promise.all(
      Array.from({ length: workers }, async () => {
        while (next < jobs.length) {
          const { key, locale, kind } = jobs[next++];
          try {
            await shoot(browser, sharp, key, editionOf.get(key), locale, kind);
          } catch (error) {
            failed.push(`${key}.${locale}.${kind}`);
            console.error(`FAILED ${key} ${locale} ${kind}: ${error.message}`);
          }
        }
      }),
    );
  } finally {
    await browser.close();
  }
  if (failed.length) console.error(`failed: ${failed.join(", ")}`);
}
writeManifest(catalog);
