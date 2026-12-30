// "Convert to code" must not change how a section looks (ROADMAP F-121). This draws every library section
// that converts twice, with the renderer and as converted code, and compares them in Chromium.
//
//   node packages/store-sections/scripts/compare-code.mjs [--category hero,faq] [--ids a,b] [--templates] [--keep]
//
// --theme compares Classic's header and footer with its theme files (ROADMAP F-148) instead, with the Header & footer
// page's settings changed (--ids header-custom,footer-default).
// --theme-pages shoala,khizana compares every page of a flagship theme with its theme files instead (--ids home,product
// for some of its pages).
// --templates compares what a new store gets from the templates instead (add --category sections, headers or footers
// for one kind). A header or footer is drawn with every
// option on (logo, languages, theme switch, sign in). A section that looks different in a store with no logo,
// contact details, social links or payment methods is compared there too (<id>.bare), and what opens (questions,
// the phone menu) is compared closed and opened.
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
const themePages = arg("theme-pages");
const theme = process.argv.includes("--theme") || themePages !== "";
const keep = process.argv.includes("--keep");
const out = fs.mkdtempSync(path.join(os.tmpdir(), "compare-code-"));

// 1. The pages, written by a test file so the TypeScript sources load as they do in the tests.
const made = spawnSync("npx", ["vitest", "run", "--config", "scripts/compare-code.vitest.config.ts"], {
  cwd: PKG,
  shell: true,
  encoding: "utf8",
  env: { ...process.env, COMPARE_OUT: out, COMPARE_CATEGORIES: arg("category"), COMPARE_IDS: arg("ids"), COMPARE_THEME: theme ? "1" : "", COMPARE_THEME_PAGES: themePages, COMPARE_TEMPLATES: process.argv.includes("--templates") ? "1" : "" },
});
if (made.status !== 0) {
  console.error(made.stdout, made.stderr);
  process.exit(1);
}
const { names, refused, converted } = JSON.parse(fs.readFileSync(path.join(out, "list.json"), "utf8"));

// 2. The comparison.
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_DIR || "playwright-core");
const browsers = path.join(process.env.LOCALAPPDATA ?? "", "ms-playwright");
const newest = fs.existsSync(browsers) ? fs.readdirSync(browsers).filter((d) => /^chromium-\d+$/.test(d)).sort((a, b) => Number(b.slice(9)) - Number(a.slice(9)))[0] : null;
const found = newest && ["chrome-win64", "chrome-win"].map((d) => path.join(browsers, newest, d, "chrome.exe")).find((p) => fs.existsSync(p));
// Grey text edges everywhere: coloured ones come and go with the layer a card is painted on.
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || found || undefined, args: ["--disable-lcd-text"] });
const PICTURE = '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800"><rect width="1200" height="800" fill="#88a"/><circle cx="300" cy="300" r="200" fill="#e94"/></svg>';

/** Opens what a visitor can open: the questions, and the phone menu where its button shows. False when there is nothing. */
const openAll = (page) =>
  page.evaluate(() => {
    // The questions, the sliders' controls and the photo dots.
    const closed = [...document.querySelectorAll("details:not([open]),[data-carousel],[data-sf-hotspot]")];
    for (const item of closed) item.toggleAttribute(item.matches("details") ? "open" : item.matches("[data-carousel]") ? "data-carousel-ready" : "data-hs-open", true);
    const shows = (e) => e && e.getClientRects().length > 0;
    const dialog = document.querySelector("dialog[data-sf-sheet]");
    const button = document.querySelector('[data-tl-action="toggle"]');
    if (shows(document.querySelector("[data-sf-menu-open]"))) dialog.showModal();
    // As `code-actions.client.ts` opens a panel.
    else if (shows(button)) document.getElementById(button.dataset.tlTarget).style.setProperty("display", "block", "important");
    else return closed.length > 0;
    document.activeElement?.blur();
    return true;
  });

/** What shows, whatever its tags: the place, size, font and colour of every line of text, icon and picture. For files written by hand. */
const visible = () => {
  const round = (b) => [b.x, b.y, b.width, b.height].map((v) => Math.round(v)).join(",");
  const out = [];
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.data.trim() || !node.parentElement.checkVisibility({ visibilityProperty: true })) continue;
    const range = document.createRange();
    range.selectNodeContents(node);
    const style = getComputedStyle(node.parentElement);
    if (range.getClientRects().length) out.push(`text ${round(range.getBoundingClientRect())} ${style.fontSize} ${style.fontWeight} ${style.color} ${node.data.trim().slice(0, 40)}`);
  }
  for (const e of document.querySelectorAll("svg,img")) if (e.checkVisibility({ visibilityProperty: true }) && e.getClientRects().length) out.push(`${e.tagName} ${round(e.getBoundingClientRect())}${e.tagName === "IMG" ? "" : ` ${getComputedStyle(e).color}`}`);
  return out.sort();
};

async function shot(page, name, kind, open) {
  await page.goto(pathToFileURL(path.join(out, `${name}.${kind}.html`)).href, { waitUntil: "load" });
  await page.addStyleTag({ content: "*{transition:none!important;animation:none!important}iframe,video{opacity:0!important}" });
  await page.evaluate(async () => {
    for (const image of document.images) image.loading = "eager";
    await Promise.all([...document.images].map((image) => image.decode().catch(() => {})));
  });
  if (open && !(await openAll(page))) return null;
  const boxes = theme ? await page.evaluate(visible) : await page.evaluate(() =>
    [...document.querySelectorAll("h1,h2,h3,h4,p:not(dialog a p,[id$=phone-menu] a p),a[href],button:not(:empty),input,summary,svg,img,video,iframe,[role=slider],[data-sf-hotspot-pop],blockquote,li")]
      .filter((e) => e.getClientRects().length)
      .map((e) => {
        const b = e.getBoundingClientRect();
        // The phone menu's lines are plain links in code: the font is that of the text itself.
        let text = e;
        while (text.matches("a,a *") && text.tagName !== "svg" && text.children.length === 1 && text.firstElementChild.textContent.trim() === text.textContent.trim()) text = text.firstElementChild;
        const style = getComputedStyle(text);
        // A link or picture with no text of its own has no font to compare.
        const font = text.matches("a,a *,img,video") && !text.matches("svg") && (text.children.length || !text.textContent.trim()) ? "" : `${style.fontSize} ${style.fontWeight}`;
        return `${e.tagName} ${[b.x, b.y, b.width, b.height].map((v) => Math.round(v * 10) / 10).join(",")} ${font} ${e.matches("iframe,video") ? `${e.src} ${e.srcdoc ?? e.poster}` : text.children.length ? "" : (e.textContent ?? "").trim().slice(0, 40)}`;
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

const jobs = names.flatMap((name) => (name.endsWith(".ar") ? [1440, 390] : [820]).flatMap((width) => [false, true].map((open) => ({ name, width, open }))));
const bad = [];
await Promise.all(
  Array.from({ length: 4 }, async () => {
    const page = await (await browser.newContext()).newPage();
    await page.route(/^https?:|[/]icons[/]payments[/]/, (route) => route.fulfill({ contentType: "image/svg+xml", body: PICTURE }));
    for (let job = jobs.shift(); job; job = jobs.shift()) {
      await page.setViewportSize({ width: job.width, height: 900 });
      const [before, after] = [await shot(page, job.name, "before", job.open), await shot(page, job.name, "after", job.open)];
      if (!before && !after) continue;
      if (!before || !after) {
        bad.push(`${job.name} @${job.width}: only ${before ? "the section" : "the code"} has something to open`);
        continue;
      }
      if (theme) {
        const only = (a, b) => a.filter((box) => !b.includes(box));
        [before.boxes, after.boxes] = [only(before.boxes, after.boxes), only(after.boxes, before.boxes)];
      }
      const at = before.boxes.findIndex((box, i) => box !== after.boxes[i]);
      let diff = before.png === after.png ? 0 : await pixels(page, before.png, after.png);
      // Chrome draws a scaled picture's edges in one of two ways, at random: with every box the same, look again. A real difference stays.
      const seen = { before: [before.png], after: [after.png] };
      for (let again = 0; theme && typeof diff === "number" && diff > 300 && at < 0 && again < 6; again++) {
        const [kind, other] = again % 2 ? ["before", "after"] : ["after", "before"];
        const { png } = await shot(page, job.name, kind, job.open);
        seen[kind].push(png);
        for (const old of new Set(seen[other])) diff = Math.min(diff, png === old ? 0 : await pixels(page, png, old));
      }
      // A few pixels of anti-aliasing are not a difference.
      if (typeof diff === "string" || diff > 300 || at >= 0 || before.boxes.length !== after.boxes.length) {
        bad.push(`${job.name} @${job.width}${job.open ? " opened" : ""}: ${diff} px; ${before.boxes.length}/${after.boxes.length} boxes${at >= 0 ? `\n    before ${before.boxes[at]}\n    after  ${after.boxes[at]}` : ""}`);
      }
    }
  }),
);
await browser.close();
console.log(`${converted} sections convert, ${refused.length} don't (${refused.join(", ") || "none"}).`);
console.log(bad.length ? `${bad.length} comparisons differ:\n${bad.sort().join("\n")}` : "All look the same.");
if (keep) console.log(`Pages: ${out}`);
else fs.rmSync(out, { recursive: true, force: true });
process.exit(bad.length ? 1 : 0);
