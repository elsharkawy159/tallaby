// From store-sections: node scripts/liquid-template-preview.mjs <yasmin|noura|dafa|mihna|khodra|a digital theme> <output directory>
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
const folders = new Map([["yasmin", "flowers-bouquets"], ["noura", "womens-tops"], ["dafa", "winter-wear"], ["mihna", "uniforms-scrubs"], ["khodra", "khodra"]]);
// Digital products (ROADMAP F-163): drawn covers, already WebP.
const DIGITAL_LANDINGS = ["manhaj", "hamish", "molsaq", "roznama", "sada"];
const digital = new Map([["sabbora", "online-courses"], ["warraq", "ebooks"], ["mastara", "design-templates"], ["ajenda", "planners-printables"], ["naghma", "audio-files"], ...DIGITAL_LANDINGS.map(key => [key, `landing-${key}`])]);
for (const [key, folder] of digital) folders.set(key, folder);
const landings = new Set(["khodra", ...DIGITAL_LANDINGS]);
// Keep the original, single-directory Yasmin invocation working.
const args = process.argv.slice(2);
const [key, directory] = args.length === 1 && !folders.has(args[0]) ? ["yasmin", args[0]] : args;
if (!folders.has(key) || !directory) throw new Error(`Usage: liquid-template-preview.mjs <${[...folders.keys()].join("|")}> <outside directory>`);
const requested = path.resolve(directory);
let ancestor = requested;
while (!fs.existsSync(ancestor)) ancestor = path.dirname(ancestor);
const absolute = path.resolve(fs.realpathSync(ancestor), path.relative(ancestor, requested));
const relative = path.relative(repo, absolute);
if (!(relative.startsWith(".." + path.sep) || path.isAbsolute(relative))) throw new Error("Choose an output directory outside the repository.");
fs.mkdirSync(absolute, { recursive: true });
// An isolated run also avoids overwriting another preview or following existing asset links.
const out = fs.mkdtempSync(path.join(absolute, key + "-"));
console.log("Preview directory:", out);
const assets = path.join(out, "assets");
fs.mkdirSync(assets);
const sharp = createRequire(path.join(repo, "apps/ecommerce/package.json"))("sharp");
const inbox = path.join(repo, ".editions-inbox", digital.has(key) ? "17-digital" : key === "khodra" ? "15-landing" : "14-wave-14-new-niches", folders.get(key));
for (const file of digital.has(key) ? fs.readdirSync(inbox).filter(f => f.endsWith(".webp")) : []) fs.copyFileSync(path.join(inbox, file), path.join(assets, file));
for (const file of fs.readdirSync(inbox).filter(f => f.endsWith(".png"))) {
  await sharp(path.join(inbox, file)).resize({ width: 1800, withoutEnlargement: true }).webp({ quality: 88 }).toFile(path.join(assets, path.basename(file, ".png") + ".webp"));
}

const vitest = path.join(path.dirname(require.resolve("vitest/package.json")), "vitest.mjs");
const result = spawnSync(process.execPath, [vitest, "run", "--config", "scripts/liquid-template-preview.vitest.config.ts"], {
  cwd: pkg, stdio: "inherit", env: { ...process.env, LIQUID_PREVIEW_OUT: out, LIQUID_PREVIEW_KEY: key },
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
    for (const width of slug === "home" ? [360, 390, 768, 1024, 1280, 1440, 1920] : [360, 390, 1440]) {
      await page.setViewportSize({ width, height: width >= 1024 ? 960 : 844 });
      await page.goto(pathToFileURL(path.join(out, `${slug}.${locale}.html`)).href);
      await page.evaluate(async ({ landingHome, key }) => {
        await document.fonts.ready;
        const shown = [...document.images].filter(img => img.getClientRects().length);
        for (const img of shown) img.loading = "eager";
        await Promise.all(shown.map(img => img.decode()));
        if (document.documentElement.scrollWidth > innerWidth) throw new Error("Horizontal overflow");
        if (document.querySelectorAll("h1").length !== 1) throw new Error("Expected one page heading");
        if (landingHome) {
          const anchor = document.querySelector("#buy");
          if (!anchor || !document.querySelector('a[href="#buy"]')) throw new Error("Missing buy panel or closing link");
          if (innerWidth === 390) {
            const hero = document.querySelector(`[data-section-id="${key}-hero"]`);
            const firstScreen = [hero?.querySelector("h1"), hero?.querySelector('[data-tl-action="buy-now"]'), ...shown.filter(img => hero?.contains(img))];
            if (firstScreen.length < 3 || firstScreen.some(el => !el || el.getBoundingClientRect().bottom > innerHeight)) throw new Error("Hero purchase controls or photo below fold");
          }
        }
        for (const target of document.querySelectorAll("[data-node-id^=code-] :is(a,button,summary)")) {
          // A platform control (search) whose tap area is a pseudo-element over its whole box.
          if (target.classList.contains("before:inset-0")) continue;
          // The kit header and footer are shared by every kit theme; their links are not this theme's to size.
          if (target.closest('[data-section-id$="-header"], [data-section-id$="-footer"]')) continue;
          const rect = target.getBoundingClientRect();
          if (rect.width && rect.height && (rect.width < 44 || rect.height < 44)) throw new Error("Small touch target: " + target.outerHTML.slice(0, 180));
        }
      }, { landingHome: landings.has(key) && slug === "home", key });
      if (slug === "home" ? [390, 1024, 1440, 1920].includes(width) : locale === "ar" && width !== 360) {
        await page.screenshot({ fullPage: true, path: path.join(out, `${slug}.${locale}.${width}.png`) });
      }
    }
  }
} finally {
  await browser.close();
}
