/**
 * The share images of apps.tallaby.com's app pages: 1200×630 JPEG, one per app
 * and language, with the app's logo or mark, its name, who makes it, its
 * summary and the Tallaby brand. Rendered as HTML in Chromium, so Arabic is
 * shaped and right to left (satori's ImageResponse is not reliable there).
 *
 *   pnpm --filter marketing apps:share-images            every app
 *   pnpm --filter marketing apps:share-images bosta      some apps, by slug
 *
 * Writes public/app-share/<slug>.<ar|en>.jpg and lib/apps-site/app-share-images.generated.json
 * (the slugs with both files; a page without its image keeps tallaby.com's).
 * Re-run it when an app is added or its name, summary or logo changes.
 *
 * Playwright is not a dependency of the repo: as scripts/changelog-card.mjs, set PLAYWRIGHT_DIR to an
 * installed `playwright` or `playwright-core` package; CHROME_PATH picks the browser (default: the
 * newest Playwright Chromium in %LOCALAPPDATA%/ms-playwright). sharp comes from Next. Fonts load from
 * Google Fonts, so it needs internet.
 */
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { localize, type AppManifest } from "@workspace/apps";
import { APP_GLYPHS } from "@workspace/apps/glyphs";
import ar from "../messages/marketing/apps.ar.json";
import en from "../messages/marketing/apps.en.json";
import { SITE_APPS, appLogoSrc } from "../lib/apps-site/apps-catalog";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = path.join(APP, "public");
const OUT = path.join(PUBLIC, "app-share");
const INDEX = path.join(APP, "lib", "apps-site", "app-share-images.generated.json");
const WIDTH = 1200;
const HEIGHT = 630;
const LOCALES = ["ar", "en"] as const;
const WORDS = { ar: ar.apps, en: en.apps };
const FONT = { ar: '"Noto Kufi Arabic", "Montserrat", sans-serif', en: '"Montserrat", "Noto Kufi Arabic", sans-serif' };

const appRequire = createRequire(path.join(APP, "package.json"));

function loadPlaywright(): { chromium: { launch: (options: { executablePath?: string }) => Promise<Browser> } } {
  const dir = process.env.PLAYWRIGHT_DIR;
  const req = createRequire(dir ? path.join(path.resolve(dir), "package.json") : import.meta.url);
  try {
    return dir ? req(path.resolve(dir)) : req("playwright");
  } catch {
    throw new Error("Playwright not found: set PLAYWRIGHT_DIR to an installed playwright or playwright-core package (see the header of this script).");
  }
}

type Page = {
  setContent: (html: string, options: { waitUntil: "networkidle" }) => Promise<void>;
  waitForSelector: (selector: string, options: { timeout: number }) => Promise<unknown>;
  screenshot: (options: { type: "png"; clip: { x: number; y: number; width: number; height: number } }) => Promise<Buffer>;
};
type Browser = { newPage: (options: { viewport: { width: number; height: number }; deviceScaleFactor: number }) => Promise<Page>; close: () => Promise<void> };

function chromePath(): string | undefined {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const base = process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, "ms-playwright");
  if (!base || !fs.existsSync(base)) return undefined;
  return fs
    .readdirSync(base)
    .filter((dir) => /^chromium-\d+$/.test(dir))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .map((dir) => path.join(base, dir, "chrome-win64/chrome.exe"))
    .find((exe) => fs.existsSync(exe));
}

const escapeHtml = (value: string): string => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MIME: Record<string, string> = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".svg": "image/svg+xml" };
const dataUri = (file: string): string => `data:${MIME[path.extname(file)]};base64,${fs.readFileSync(file).toString("base64")}`;

/** The app's tile, as AppLogo draws it on the page: its logo file on white, or its mark on its colour. */
function tileHtml(app: AppManifest): string {
  const src = appLogoSrc(app);
  if (src) return `<div class="tile logo${app.id === "tallaby_pay" ? " padded" : ""}"><img src="${dataUri(path.join(PUBLIC, src))}" alt="" /></div>`;
  return `<div class="tile" style="background:${escapeHtml(app.icon.background)}"><svg viewBox="0 0 24 24" style="fill:${escapeHtml(app.icon.foreground)}"><path d="${APP_GLYPHS[app.id].path}" /></svg></div>`;
}

function cardHtml(app: AppManifest, locale: (typeof LOCALES)[number]): string {
  const words = WORDS[locale];
  const vendor = localize(app.vendor, locale);
  const maker = app.kind === "integration" ? words.app.worksWith.replace("{vendor}", vendor) : words.app.byTallaby;
  return `<!doctype html>
<html lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Montserrat:wght@500;600;700;800&family=Noto+Kufi+Arabic:wght@500;600;700;800&display=block" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: ${WIDTH}px; height: ${HEIGHT}px; overflow: hidden; }
  body {
    position: relative; font-family: ${FONT[locale]}; color: #0d3743;
    background:
      radial-gradient(640px 520px at 0% 0%, rgb(20 81 99 / 0.14), transparent 70%),
      radial-gradient(620px 520px at 100% 100%, rgb(253 173 40 / 0.2), transparent 70%),
      linear-gradient(160deg, #ffffff 0%, #f3f8f9 100%);
  }
  .pattern { position: absolute; inset: 0; background: url("${dataUri(path.join(PUBLIC, "marketing", "home", "home-hero-pattern.webp"))}") center top / cover no-repeat; opacity: 0.16; mask-image: linear-gradient(to bottom, #000 20%, transparent 80%); }
  .card { position: absolute; inset: 0; padding: 64px 72px; display: flex; flex-direction: column; }
  .top { display: flex; align-items: center; gap: 18px; }
  .top img { height: 46px; width: auto; display: block; }
  .top span { border-inline-start: 2px solid rgb(13 55 67 / 0.18); padding-inline-start: 18px; font-size: 26px; font-weight: 600; color: #3d5257; line-height: 1.4; }
  .main { margin-top: auto; margin-bottom: auto; display: flex; align-items: center; gap: 48px; }
  .tile { width: 200px; height: 200px; flex: none; border-radius: 54px; overflow: hidden; display: grid; place-items: center; box-shadow: 0 24px 60px rgb(13 55 67 / 0.16), inset 0 0 0 1px rgb(127 127 127 / 0.16); }
  .tile.logo { background: #fff; box-shadow: 0 24px 60px rgb(13 55 67 / 0.16), inset 0 0 0 2px rgb(13 55 67 / 0.1); }
  .tile.logo img { width: 100%; height: 100%; object-fit: contain; }
  .tile.padded img { padding: 14%; }
  .tile svg { width: 52%; height: 52%; }
  .text { min-width: 0; flex: 1; }
  h1 { font-size: 66px; font-weight: 800; line-height: 1.25; text-wrap: balance; }
  html[lang="en"] h1 { line-height: 1.1; letter-spacing: -0.02em; }
  .maker { margin-top: 10px; font-size: 27px; font-weight: 600; color: #145163; }
  .summary { margin-top: 16px; font-size: 25px; font-weight: 500; line-height: 1.6; color: #3d5257; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
  html[lang="en"] .summary { line-height: 1.45; }
  .url { font-family: "Montserrat", sans-serif; font-size: 25px; font-weight: 700; color: #145163; direction: ltr; unicode-bidi: isolate; }
</style>
</head>
<body>
  <div class="pattern"></div>
  <main class="card">
    <div class="top"><img src="${dataUri(path.join(PUBLIC, "logo-primary.png"))}" alt="" /><span>${escapeHtml(words.meta.siteName)}</span></div>
    <div class="main">
      ${tileHtml(app)}
      <div class="text">
        <h1 id="name"><bdi>${escapeHtml(localize(app.name, locale))}</bdi></h1>
        <p class="maker"><bdi>${escapeHtml(maker)}</bdi></p>
        <p class="summary">${escapeHtml(localize(app.summary, locale))}</p>
      </div>
    </div>
    <span class="url">apps.tallaby.com</span>
  </main>
  <script>
    // Two lines at most: shrink the name until it fits.
    (async () => {
      await document.fonts.ready;
      const name = document.getElementById("name");
      let size = 66;
      const lines = () => Math.round(name.offsetHeight / parseFloat(getComputedStyle(name).lineHeight));
      while (size > 36 && lines() > 2) { size -= 2; name.style.fontSize = size + "px"; }
      document.body.dataset.ready = "1";
    })();
  </script>
</body>
</html>`;
}

const outputs = (slug: string): string[] => LOCALES.map((locale) => path.join(OUT, `${slug}.${locale}.jpg`));

async function main() {
  const asked = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
  const unknown = asked.filter((slug) => !SITE_APPS.some((app) => app.slug === slug));
  if (unknown.length) throw new Error(`no app with the slug ${unknown.join(", ")}`);
  const apps = asked.length ? SITE_APPS.filter((app) => asked.includes(app.slug)) : SITE_APPS;

  const sharp = createRequire(path.join(path.dirname(appRequire.resolve("next/package.json")), "package.json"))("sharp");
  const browser = await loadPlaywright().chromium.launch({ executablePath: chromePath() });
  fs.mkdirSync(OUT, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: 1 });
    for (const app of apps) {
      for (const locale of LOCALES) {
        await page.setContent(cardHtml(app, locale), { waitUntil: "networkidle" });
        await page.waitForSelector("body[data-ready='1']", { timeout: 20000 });
        const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT } });
        const jpg: Buffer = await sharp(png).jpeg({ quality: 82, mozjpeg: true }).toBuffer();
        fs.writeFileSync(path.join(OUT, `${app.slug}.${locale}.jpg`), jpg);
        console.log(`${app.slug}.${locale}.jpg: ${Math.round(jpg.length / 1024)} KB`);
      }
    }
  } finally {
    await browser.close();
  }

  // Every app that has both files, whoever made them; a deleted app's files drop out.
  const slugs = SITE_APPS.map(({ slug }) => slug).filter((slug) => outputs(slug).every((file) => fs.existsSync(file)));
  fs.writeFileSync(INDEX, `${JSON.stringify({ slugs: slugs.sort() }, null, 2)}\n`);
  console.log(`${slugs.length} of ${SITE_APPS.length} apps have their share images (${path.relative(APP, INDEX)})`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
