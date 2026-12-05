// From store-sections: node scripts/liquid-template-preview.mjs <output directory>
/* eslint turbo/no-undeclared-env-vars: ["warn", { allowList: ["PLAYWRIGHT_DIR", "LOCALAPPDATA", "CHROME_PATH"] }] -- standalone local tool */
import { spawnSync } from "node:child_process";
import process from "node:process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const pkg = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = fs.realpathSync(path.resolve(pkg, "../.."));
const require = createRequire(import.meta.url);
if (!process.argv[2]) throw new Error("Pass an output directory outside the checkout.");
const requested = path.resolve(process.argv[2]);
let ancestor = requested;
while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
const absolute = path.resolve(fs.realpathSync(ancestor), path.relative(ancestor, requested));
const relative = path.relative(repo, absolute);
if (!(relative.startsWith(".." + path.sep) || path.isAbsolute(relative))) throw new Error("Choose an output directory outside the repository.");
fs.mkdirSync(absolute, { recursive: true });
// An isolated run also avoids overwriting another preview or following existing asset links.
const out = fs.mkdtempSync(path.join(absolute, "yasmin-"));
console.log("Preview directory:", out);
const assets = path.join(out, "assets");
fs.mkdirSync(assets);
const sharp = createRequire(path.join(repo, "apps/ecommerce/package.json"))("sharp");
const inbox = path.join(repo, ".editions-inbox/14-wave-14-new-niches/flowers-bouquets");
for (const file of fs.readdirSync(inbox).filter(f => f.endsWith(".png"))) {
  await sharp(path.join(inbox, file)).resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 88 }).toFile(path.join(assets, path.basename(file, ".png") + ".webp"));
}

// Reuse next/font's local subsets when the storefront has been built.
const chunks = path.join(repo, "apps/ecommerce/.next/static/chunks");
const faces = new Set();
for (const file of fs.existsSync(chunks) ? fs.readdirSync(chunks).filter(f => f.endsWith(".css")) : []) {
  const css = fs.readFileSync(path.join(chunks, file), "utf8");
  for (const [face] of css.matchAll(/@font-face\{font-family:(?:Amiri|IBM Plex Sans Arabic|Cormorant Garamond);[^}]+\}/g)) {
    const src = face.match(/url\(\.\.\/media\/([\w.-]+\.woff2)\)/);
    if (!src) continue;
    fs.copyFileSync(path.join(chunks, "../media", src[1]), path.join(assets, src[1]));
    faces.add(face.replace(src[0], `url("assets/${src[1]}")`));
  }
}
if (!faces.size) console.warn("No compiled storefront fonts found. The standalone pages will use system fallbacks.");
fs.writeFileSync(path.join(out, "fonts.css"), [...faces].join("\n"));
const vitest = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");
const result = spawnSync(process.execPath, [vitest, "run", "--config", "scripts/liquid-template-preview.vitest.config.ts"], {
  cwd: pkg, stdio: "inherit", env: { ...process.env, LIQUID_PREVIEW_OUT: out },
});
if (result.status !== 0) throw result.error ?? new Error("Page writer failed.");
const { chromium } = require(process.env.PLAYWRIGHT_DIR || "playwright-core");
const cache = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const latest = fs.existsSync(cache) && fs.readdirSync(cache).filter(d => /^chromium-\d+$/.test(d)).sort((a,b) => Number(b.slice(9))-Number(a.slice(9)))[0];
const executable = latest && ["chrome-win64", "chrome-win"].map(d => path.join(cache, latest, d, "chrome.exe")).find(p => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || executable || undefined });
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.route(/^https?:/, route => route.abort());
  for (const locale of ["ar", "en"]) for (const slug of ["home", "about", "contact", "faq"]) {
    for (const width of slug === "home" ? [360, 390, 1440] : [360, 390]) {
      await page.setViewportSize({ width, height: width === 1440 ? 960 : 844 });
      await page.goto(pathToFileURL(path.join(out, `${slug}.${locale}.html`)).href);
      await page.evaluate(async () => {
        await document.fonts.ready;
        const shown = [...document.images].filter(img => img.getClientRects().length);
        for (const img of shown) img.loading = "eager";
        await Promise.all(shown.map(img => img.decode()));
        if (document.documentElement.scrollWidth > innerWidth) throw new Error("Horizontal overflow");
        if (document.querySelectorAll("h1").length !== 1) throw new Error("Expected one page heading");
        for (const target of document.querySelectorAll("[data-node-id^=code-] :is(a,button,summary)")) {
          const rect = target.getBoundingClientRect();
          if (rect.width && rect.height && (rect.width < 44 || rect.height < 44)) throw new Error("Small touch target: " + target.outerHTML.slice(0, 180));
        }
      });
      if (width !== 360 && (slug === "home" || locale === "ar")) {
        await page.screenshot({ fullPage: true, path: path.join(out, `${slug}.${locale}.${width}.png`) });
      }
    }
  }
} finally {
  await browser.close();
}
