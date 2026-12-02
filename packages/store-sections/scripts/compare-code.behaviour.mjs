// "Convert to code" must keep what moves (ROADMAP F-121). This uses the same controls on a section as the
// renderer draws it and as converted code, with the store's real runtimes in Chromium, and compares what happens.
//
//   node packages/store-sections/scripts/compare-code.mjs --keep --ids hero-carousel,hero-carousel-panel,about-before-after,about-product-anatomy,gallery-shop-look,promo-marquee,stats-band,promo-countdown,image-text-steps
//   node packages/store-sections/scripts/compare-code.behaviour.mjs <the folder it prints>
//
// PLAYWRIGHT_DIR and CHROME_PATH: as for compare-code.mjs.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { build } from "esbuild";

const render = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/render");
const pages = process.argv[2];
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR || "playwright-core");
const browsers = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const newest = fs.existsSync(browsers) ? fs.readdirSync(browsers).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))[0] : null;
const found = newest && ["chrome-win64", "chrome-win"].map((d) => path.join(browsers, newest, d, "chrome.exe")).find((p) => fs.existsSync(p));

const bundled = await build({
  stdin: {
    contents: `import { createElement } from "react"; import { createRoot } from "react-dom/client";
      import { CarouselRuntime } from "./carousel-runtime.client"; import { MotionRuntime } from "./motion-runtime.client"; import { PhotoToolsRuntime } from "./photo-tools-runtime.client";
      createRoot(document.body.appendChild(document.createElement("div"))).render([CarouselRuntime, MotionRuntime, PhotoToolsRuntime].map((Runtime, key) => createElement(Runtime, { key })));`,
    resolveDir: render,
    loader: "ts",
  },
  bundle: true,
  format: "iife",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  write: false,
  logLevel: "error",
});
const runtimes = bundled.outputFiles[0].text;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || found || undefined });
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#88a"/></svg>';

async function open(name, kind, options = {}) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, ...options });
  const page = await context.newPage();
  await page.route(/^https?:/, (route) => route.fulfill({ contentType: "image/svg+xml", body: PICTURE }));
  await page.goto(pathToFileURL(path.join(pages, `${name}.${kind}.html`)).href, { waitUntil: "load" });
  if (options.below) await page.evaluate(() => document.body.prepend(Object.assign(document.createElement("div"), { style: "height:1500px" })));
  await page.addScriptTag({ content: runtimes });
  await page.waitForTimeout(150);
  return page;
}

/** Runs the same steps on both pages: they must answer the same, and `check` says what the answer is. */
async function same(what, name, steps, check, options) {
  const answers = [];
  for (const kind of ["before", "after"]) {
    const page = await open(name, kind, options);
    answers.push(await steps(page));
    await page.context().close();
  }
  assert.deepEqual(answers[1], answers[0], `${what} (${name})`);
  check(answers[1]);
  console.log(`same: ${what} (${name}) ${JSON.stringify(answers[1])}`);
}

const slider = (page) =>
  page.evaluate(() => {
    const track = document.querySelector("[data-carousel-track]");
    return {
      slide: Math.round(Math.abs(track.scrollLeft) / track.clientWidth),
      dot: [...document.querySelectorAll("[data-carousel-dot]")].findIndex((dot) => dot.getAttribute("aria-current") === "true"),
      inert: [...track.children].map((slide) => slide.hasAttribute("inert")),
      labels: [...track.children].map((slide) => slide.getAttribute("aria-label")),
      play: document.querySelector("[data-carousel-play]").getAttribute("aria-label"),
      paused: document.querySelector("[data-carousel-play]").getAttribute("aria-pressed"),
    };
  });

for (const name of ["hero-carousel.ar", "hero-carousel.en", "hero-carousel-panel.ar"]) {
  await same("the slider's arrows, dots and pause", name, async (page) => {
    const out = [await slider(page)];
    await page.click('[data-carousel-go="1"]');
    await page.waitForTimeout(900);
    out.push(await slider(page));
    await page.click('[data-carousel-dot="2"]');
    await page.waitForTimeout(900);
    out.push(await slider(page));
    await page.click("[data-carousel-play]");
    out.push(await slider(page));
    return out;
  }, (steps) => assert.deepEqual(steps.map((s) => [s.slide, s.dot, s.paused]), [[0, 0, "false"], [1, 1, "false"], [2, 2, "false"], [2, 2, "true"]]));
}
await same("the slider plays by itself after its time", "hero-carousel.ar", async (page) => {
  await page.evaluate(() => (document.querySelector("[data-carousel]").dataset.interval = "400"));
  await page.waitForFunction(() => document.querySelectorAll('[data-carousel-dot][aria-current="true"]')[0]?.dataset.carouselDot === "1", null, { timeout: 5000 });
  return true;
}, (moved) => assert.equal(moved, true));
await same("reduced motion: the slider starts paused", "hero-carousel.ar", slider, (s) => assert.equal(s.paused, "true"), { reducedMotion: "reduce" });

const split = (page) => page.evaluate(() => [document.querySelector("[data-sf-ba]").style.getPropertyValue("--sf-ba").trim(), document.querySelector("[data-sf-ba-handle]").getAttribute("aria-valuenow")]);
for (const name of ["about-before-after.ar", "about-before-after.en"]) {
  await same("the before and after handle: dragged, and moved with the keys", name, async (page) => {
    const out = [await split(page)];
    const box = await page.locator("[data-sf-ba]").boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 4, box.y + box.height / 2, { steps: 4 });
    await page.mouse.up();
    out.push(await split(page));
    await page.focus("[data-sf-ba-handle]");
    await page.keyboard.press("ArrowRight");
    out.push(await split(page));
    await page.keyboard.press("End");
    out.push(await split(page));
    return out;
  }, (steps) => assert.deepEqual(steps.map((s) => s[0]), name.endsWith(".ar") ? ["50%", "75%", "70%", "100%"] : ["50%", "25%", "30%", "100%"]));
}

const notes = (page) =>
  page.evaluate(() => [...document.querySelectorAll("[data-sf-hotspot]")].map((dot) => [getComputedStyle(dot.querySelector("[data-sf-hotspot-pop]")).visibility, dot.querySelector("[data-sf-hotspot-dot]").getAttribute("aria-expanded")].join(" ")));
for (const name of ["about-product-anatomy.ar", "gallery-shop-look.ar"]) {
  await same("photo dots: one note at a time, closed with Escape", name, async (page) => {
    const out = [await notes(page)];
    for (const step of [() => page.locator("[data-sf-hotspot-dot]").nth(0).click(), () => page.locator("[data-sf-hotspot-dot]").nth(1).click(), () => page.keyboard.press("Escape")]) {
      await step();
      await page.waitForTimeout(300);
      out.push(await notes(page));
    }
    return out;
  }, (steps) => assert.deepEqual(steps.map((dots) => dots.filter((dot) => dot === "visible true").length), [0, 1, 1, 0]));
}

await same("the marquee runs, stops under the pointer, and is a still row with reduced motion", "promo-marquee.ar", async (page) => {
  const state = () => page.evaluate(() => {
    const style = getComputedStyle(document.querySelector("[data-marquee-track]"));
    return [style.animationName, style.animationDuration, style.animationPlayState, document.querySelector("[data-marquee-copy]").hasAttribute("inert")];
  });
  const out = [await state()];
  // The row never stands still for page.hover.
  const box = await page.evaluate(() => document.querySelector("[data-marquee-track]").parentElement.getBoundingClientRect().toJSON());
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(50);
  out.push(await state());
  await page.emulateMedia({ reducedMotion: "reduce" });
  out.push(await page.evaluate(() => [getComputedStyle(document.querySelector("[data-marquee-copy]")).display, getComputedStyle(document.querySelector("[data-marquee-row]")).flexWrap]));
  return out;
}, (steps) => assert.deepEqual(steps, [["sf-marquee-rtl", "36s", "running", true], ["sf-marquee-rtl", "36s", "paused", true], ["none", "wrap"]]));

await same("numbers count up once they are seen", "stats-band.ar", async (page) => {
  const live = () => page.evaluate(() => [...document.querySelectorAll("[data-sf-count-live]")].map((n) => n.textContent));
  const out = [await live()];
  await page.evaluate(() => document.querySelector("[data-sf-count]").scrollIntoView({ block: "center" }));
  await page.waitForTimeout(1800);
  out.push(await live());
  return out;
}, ([start, end]) => {
  assert.notDeepEqual(start, end);
  assert.deepEqual(end, ["+٢٥ ألف", "٢٧", "١٤"]); // The renderer counts whole numbers only.
}, { below: true });

for (const reducedMotion of ["no-preference", "reduce"]) {
  await same(`steps follow the scroll beside their photo (motion: ${reducedMotion})`, "image-text-steps.ar", async (page) => {
    const state = () => page.evaluate(() => ({
      step: document.querySelector("[data-sf-steps]").getAttribute("data-sf-step"),
      shown: [...document.querySelectorAll("[data-sf-step-media]")].map((photo) => (photo.getClientRects().length ? getComputedStyle(photo).opacity : "none")),
      own: [...document.querySelectorAll("[data-sf-step-own]")].filter((photo) => photo.getClientRects().length).length,
    }));
    const out = [];
    for (const k of [0, 1, 2]) {
      await page.evaluate((i) => document.querySelectorAll("[data-sf-step-item]")[i].scrollIntoView({ block: "center", behavior: "instant" }), k);
      await page.waitForTimeout(900);
      out.push(await state());
    }
    return out;
  }, (steps) => assert.deepEqual(steps.map((s) => s.own), reducedMotion === "reduce" ? [3, 3, 3] : [0, 0, 0]), { below: true, reducedMotion });
}

await same("the countdown ticks", "promo-countdown.ar", async (page) => {
  const second = () => page.textContent('[data-countdown-value="seconds"]');
  const first = await second();
  await page.waitForTimeout(1300);
  return (await second()) !== first;
}, (ticked) => assert.equal(ticked, true));

await browser.close();
console.log("Everything moves the same.");
