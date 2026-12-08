#!/usr/bin/env node
/* global process */
// The changelog card images (ROADMAP.md F-137, docs/superpowers/specs/2026-12-08-changelog-design.md).
//
//   pnpm --filter marketing changelog:card <slug> [<slug>…]
//   pnpm --filter marketing changelog:card --all        every entry
//   pnpm --filter marketing changelog:card --missing    entries without their three files
//
// For each entry it reads content/changelog/{ar,en}/<slug>.md, fills
// scripts/changelog-card/template.html and writes, under public/changelog/:
//   <slug>.ar.webp and <slug>.en.webp (1080×1080, the page and its share image)
//   <slug>.ar.png (1080×1080, the file for the WhatsApp channel)
// The illustration is public/changelog/art/<slug>.webp, else art/<slug>.png,
// else the entry's lucide `icon` on a brand square.
//
// Playwright is not a dependency of the repo: point PLAYWRIGHT_DIR at an installed `playwright` or
// `playwright-core` package (for example PLAYWRIGHT_DIR=%LOCALAPPDATA%/npm-cache/_npx/<id>/node_modules/playwright-core).
// CHROME_PATH picks the browser (default: the newest Playwright Chromium in %LOCALAPPDATA%/ms-playwright),
// as packages/store-sections/scripts/template-shots.mjs does. sharp comes from Next. Fonts load from
// Google Fonts, so it needs internet.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = path.join(APP, "content", "changelog");
const PUBLIC = path.join(APP, "public");
const OUT = path.join(PUBLIC, "changelog");
const TEMPLATE = fs.readFileSync(path.join(APP, "scripts", "changelog-card", "template.html"), "utf8");
const SIZE = 1080;
const BOM = new RegExp(`^${String.fromCharCode(0xfeff)}`);
const LOCALES = ["ar", "en"];
const BADGE = { ar: { new: "جديد", improved: "تحسين" }, en: { new: "New", improved: "Improved" } };
const FONT = { ar: '"Noto Kufi Arabic", sans-serif', en: '"Montserrat", sans-serif' };

const appRequire = createRequire(path.join(APP, "package.json"));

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
  return fs
    .readdirSync(base)
    .filter((d) => /^chromium-\d+$/.test(d))
    .sort((a, b) => Number(b.split("-")[1]) - Number(a.split("-")[1]))
    .map((d) => path.join(base, d, "chrome-win64/chrome.exe"))
    .find((exe) => fs.existsSync(exe));
}

/** The front matter keys the card needs (`key: value` lines, as lib/changelog/changelog.lib.ts reads them). */
function readEntry(locale, slug) {
  const file = path.join(CONTENT, locale, `${slug}.md`);
  if (!fs.existsSync(file)) throw new Error(`missing ${path.relative(APP, file)}`);
  const text = fs.readFileSync(file, "utf8").replace(BOM, "").replace(/\r\n/g, "\n");
  const match = /^---\n([\s\S]*?)\n---/.exec(text);
  if (!match) throw new Error(`${path.relative(APP, file)}: no front matter`);
  const data = {};
  for (const line of match[1].split("\n")) {
    const pair = /^([a-z]+):\s+(.+)$/.exec(line);
    if (!pair) continue;
    let value = pair[2].trim();
    if (/^(["']).*\1$/.test(value)) value = value.slice(1, -1);
    else value = value.replace(/\s+#.*$/, "");
    data[pair[1]] = value;
  }
  for (const key of ["title", "date", "kind"]) if (!data[key]) throw new Error(`${path.relative(APP, file)}: no ${key}`);
  return data;
}

const escapeHtml = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MIME = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg" };
function dataUri(file) {
  return `data:${MIME[path.extname(file)]};base64,${fs.readFileSync(file).toString("base64")}`;
}

/** The lucide icon as an SVG string, rendered with the app's own lucide-react. */
function iconSvg(name) {
  const React = appRequire("react");
  const { renderToStaticMarkup } = appRequire("react-dom/server");
  const { icons } = appRequire("lucide-react");
  const pascal = (name || "sparkles").replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
  const Icon = icons[pascal] ?? icons.Sparkles;
  return renderToStaticMarkup(React.createElement(Icon, { strokeWidth: 1.6, "aria-hidden": true }));
}

function slotHtml(slug, icon) {
  const art = ["webp", "png"].map((ext) => path.join(OUT, "art", `${slug}.${ext}`)).find((file) => fs.existsSync(file));
  if (art) return `<div class="slot art"><img src="${dataUri(art)}" alt="" /></div>`;
  return `<div class="slot icon">${iconSvg(icon)}</div>`;
}

function formatDate(date, locale) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString(locale === "en" ? "en-GB" : "ar-EG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function cardHtml(slug, locale, entry) {
  const values = {
    LANG: locale,
    DIR: locale === "ar" ? "rtl" : "ltr",
    FONT: FONT[locale],
    PATTERN: dataUri(path.join(PUBLIC, "marketing", "home", "home-hero-pattern.webp")),
    LOGO: dataUri(path.join(PUBLIC, "logo-primary.png")),
    KIND: entry.kind === "new" ? "new" : "improved",
    BADGE: escapeHtml(BADGE[locale][entry.kind] ?? BADGE[locale].improved),
    TITLE: escapeHtml(entry.title),
    DATE: escapeHtml(formatDate(entry.date, locale)),
    SLOT: slotHtml(slug, entry.icon),
  };
  return TEMPLATE.replace(/\{\{([A-Z]+)\}\}/g, (all, key) => (key in values ? values[key] : all));
}

const outputs = (slug) => [`${slug}.ar.webp`, `${slug}.en.webp`, `${slug}.ar.png`].map((file) => path.join(OUT, file));

function allSlugs() {
  const dir = path.join(CONTENT, "ar");
  return fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort() : [];
}

async function main() {
  const args = process.argv.slice(2);
  let slugs = args.filter((arg) => !arg.startsWith("--"));
  if (args.includes("--all")) slugs = allSlugs();
  else if (args.includes("--missing")) slugs = allSlugs().filter((slug) => outputs(slug).some((file) => !fs.existsSync(file)));
  if (!slugs.length) {
    console.log(args.includes("--missing") ? "Every entry has its cards." : "Usage: changelog-card.mjs <slug>… | --all | --missing");
    return;
  }

  const nextDir = path.dirname(appRequire.resolve("next/package.json"));
  const sharp = createRequire(path.join(nextDir, "package.json"))("sharp");
  const { chromium } = loadPlaywright();
  const browser = await chromium.launch({ executablePath: chromePath() });
  fs.mkdirSync(OUT, { recursive: true });
  try {
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
    for (const slug of slugs) {
      for (const locale of LOCALES) {
        const entry = readEntry(locale, slug);
        await page.setContent(cardHtml(slug, locale, entry), { waitUntil: "networkidle" });
        await page.waitForSelector("body[data-ready='1']", { timeout: 20000 });
        const png = await page.screenshot({ type: "png", clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
        const webp = await sharp(png).webp({ quality: 85, effort: 6 }).toBuffer();
        fs.writeFileSync(path.join(OUT, `${slug}.${locale}.webp`), webp);
        if (locale === "ar") fs.writeFileSync(path.join(OUT, `${slug}.ar.png`), await sharp(png).png({ compressionLevel: 9 }).toBuffer());
        console.log(`${slug}.${locale}: ${Math.round(webp.length / 1024)} KB webp`);
      }
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
