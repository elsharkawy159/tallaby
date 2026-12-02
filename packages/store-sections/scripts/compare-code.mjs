// "Convert to code" must not change how a section looks (ROADMAP F-121). This draws every library section
// that converts twice, with the renderer and as converted code, and compares them in Chromium.
//
//   node packages/store-sections/scripts/compare-code.mjs [--category hero,faq] [--ids a,b] [--keep]
//
// Compared in Arabic at 1440 and 390 px and in English at 820 px: the place, size and font of every text,
// link, icon and photo, and the pixels. Photos are replaced by one local picture. Prints what differs and
// exits 1. --keep leaves the pages (<scratch>/<id>.<locale>.before|after.html) and prints their folder.
//
// Playwright is not a dependency of the repo: PLAYWRIGHT_DIR points at an installed `playwright-core`
// (as for template-shots.mjs). CHROME_PATH picks the browser (default: the newest Playwright Chromium).
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PKG = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i < 0 ? "" : (process.argv[i + 1] ?? "");
};
const keep = process.argv.includes("--keep");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "compare-code-"));

// 1. The pages, written by a test file so the TypeScript sources load as they do in the tests.
const made = spawnSync("npx", ["vitest", "run", "--config", "scripts/compare-code.vitest.config.ts"], {
  cwd: PKG,
  shell: true,
  encoding: "utf8",
  env: { ...process.env, COMPARE_OUT: out, COMPARE_CATEGORIES: arg("category"), COMPARE_IDS: arg("ids") },
});
if (made.status !== 0) {
  console.error(made.stdout, made.stderr);
  process.exit(1);
}
const { names, refused } = JSON.parse(fs.readFileSync(path.join(out, "list.json"), "utf8"));

// 2. The comparison.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR || "playwright-core");
const browsers = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const newest = fs.existsSync(browsers) ? fs.readdirSync(browsers).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))[0] : null;
const found = newest && ["chrome-win64", "chrome-win"].map((d) => path.join(browsers, newest, d, "chrome.exe")).find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || found || undefined });
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#88a"/><circle cx="300" cy="300" r="200" fill="#e94"/></svg>';

async function shot(page, name, kind) {
  await page.goto(pathToFileURL(path.join(out, `${name}.${kind}.html`)).href, { waitUntil: "load" });
  await page.evaluate(async () => {
    for (const image of document.images) image.loading = "eager";
    await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
  });
  const boxes = await page.evaluate(() =>
    [...document.querySelectorAll("h1,h2,h3,h4,p,a,button,input,summary,svg,img,video,blockquote,li")]
      .filter((e) => e.getClientRects().length)
      .map((e) => {
        const b = e.getBoundingClientRect();
        const style = getComputedStyle(e);
        return `${e.tagName} ${[b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10).join(",")} ${style.fontSize} ${style.fontWeight} ${e.children.length ? "" : (e.textContent ?? "").trim().slice(0, 40)}`;
      }),
  );
  return { boxes, png: (await page.screenshot({ fullPage: true, animations: "disabled" })).toString("base64") };
}

const pixels = (page, a, b) =>
  page.evaluate(
    async ([x, y]) => {
      const load = async (data) => {
        const image = new Image();
        image.src = `data:image/png;base64,${data}`;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.width;
        canvas.height = image.height;
        const g = canvas.getContext("2d");
        g.drawImage(image, 0, 0);
        return g.getImageData(0, 0, image.width, image.height);
      };
      const [p, q] = [await load(x), await load(y)];
      if (p.width !== q.width || p.height !== q.height) return `page height ${p.height} / ${q.height}`;
      let n = 0;
      for (let i = 0; i < p.data.length; i += 4) if (Math.abs(p.data[i] - q.data[i]) + Math.abs(p.data[i + 1] - q.data[i + 1]) + Math.abs(p.data[i + 2] - q.data[i + 2]) > 12) n++;
      return n;
    },
    [a, b],
  );

const jobs = names.flatMap((name) => (name.endsWith(".ar") ? [1440, 390] : [820]).map((width) => ({ name, width })));
const bad = [];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await (await browser.newContext()).newPage();
    await page.route(/^https?:/, (route) => route.fulfill({ contentType: "image/svg+xml", body: PICTURE }));
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await page.setViewportSize({ width: job.width, height: 900 });
      const [before, after] = [await shot(page, job.name, "before"), await shot(page, job.name, "after")];
      const at = before.boxes.findIndex((box, i) => box !== after.boxes[i]);
      const diff = before.png === after.png ? 0 : await pixels(page, before.png, after.png);
      // A few pixels of anti-aliasing are not a difference.
      if (typeof diff === "string" || diff > 300 || at >= 0 || before.boxes.length !== after.boxes.length) {
        bad.push(`${job.name} @${job.width}: ${diff} px; ${before.boxes.length}/${after.boxes.length} boxes${at >= 0 ? `\n    before ${before.boxes[at]}\n    after  ${after.boxes[at]}` : ""}`);
      }
    }
  }),
);
await browser.close();
console.log(`${names.length / 2} sections convert, ${refused.length} don't (${refused.join(", ") || "none"}).`);
console.log(bad.length ? `${bad.length} comparisons differ:\n${bad.sort().join("\n")}` : "All look the same.");
if (keep) console.log(`Pages: ${out}`);
else fs.rmSync(out, { recursive: true, force: true });
process.exit(bad.length ? 1 : 0);
