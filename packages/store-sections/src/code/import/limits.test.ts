import { describe, expect, it } from "vitest";
import { convertHtmlPage } from "./convert.server";
import { isCandidate } from "./tailwind.server";
import { endWork, IMPORT_MAX_WORK, ImportLimitError, keepWork, spend, startWork } from "./work";

const many = (n: number, f: (i: number) => string, separator = "") => Array.from({ length: n }, (_, i) => f(i)).join(separator);
const sections = (n: number, inner = "") => many(n, (i) => `<section class="s"><h2>Title ${i}</h2><p>hello there</p>${inner}</section>`);
const V3 = '<script src="https://cdn.tailwindcss.com"></script>';
const V4 = '<script src="https://cdn.jsdelivr.net/npm/@tailwindcss/browser@4"></script>';
const tailwind = (css: string) => `<style type="text/tailwindcss">${css}</style>`;
const name = (i: number) => `--spacing-a${i}`;
/** Elements with 800 classes each: `f(i)` is the class. */
const classes = (n: number, f: (i: number) => string) => many(Math.ceil(n / 800), (j) => `<div class="${many(800, (i) => f(j * 800 + i), " ")}">x</div>`);

/** `ok` when the answer matters; without it, converted or refused are both fine as long as it ends. */
type Case = { html: string; ok?: boolean };

/** Pages that once held or killed the server: each was a loop inside a loop, or a value that doubled at every step. */
const CASES: Record<string, Case> = {
  "theme() inside theme values, 24 doublings": { ok: true, html: `${V4}${tailwind(`@theme inline{${many(24, (i) => `${name(i)}:theme(${name(i + 1)}) theme(${name(i + 1)});`)}${name(24)}:1px;}.s{margin:theme(${name(0)})}`)}${sections(2, "<p class=p-a0>x</p>")}` },
  "the same with --theme() and comments in the words": { ok: true, html: `${V4}${tailwind(`@theme inline{${many(24, (i) => `${name(i)}:--th/**/eme(${name(i + 1)}) the/*x*/me(${name(i + 1)});`)}${name(24)}:1px;}.s{margin:the/**/me(${name(0)})}`)}${sections(2, "<p class=p-a0>x</p>")}` },
  "the same in tailwind.config": { ok: true, html: `${V3}<script>tailwind.config={theme:{extend:{spacing:{${many(24, (i) => `a${i}:"theme(spacing.a${i + 1}) theme(spacing.a${i + 1})",`)}a24:"1px"}}}}</script>${sections(2, "<p class=p-a0>x</p>")}` },
  "one long theme value put in 21,000 places": { ok: true, html: `${V4}${tailwind(`@theme inline{--spacing-big:${"9".repeat(8000)};}${many(150, () => `.s{margin:${"theme(--spacing-big) ".repeat(140)}}`)}`)}${sections(2)}` },
  "fallbacks inside fallbacks of theme()": { ok: true, html: `${V3}${tailwind(`@theme{--spacing-m:${"var(--a) ".repeat(60)}}${many(400, () => `.s{margin:${"--theme(--spacing-m,".repeat(6)}1px${")".repeat(6)}}`)}`)}${sections(2)}` },
  "theme() in 5,600 classes": { html: `${V3}${tailwind(`@theme{--spacing-m:${"1px ".repeat(149)}}`)}${sections(1)}${classes(5600, (i) => `[&_a${i}]:m-[theme(--spacing-m)_theme(--spacing-m)]`)}` },
  "container with 2,000 breakpoints in 5,600 variants": { html: `${V3}${tailwind(`@theme{${many(2000, (i) => `--breakpoint-b${i}:${i}px;`)}}`)}${sections(1)}${classes(5600, (i) => `[&_a${i}]:container`)}` },
  "30 unknown names in 460 KB of @apply": { html: `${V3}${tailwind(`${many(30, (i) => `.u${i}{@apply nope${i};}`)}${many(8000, (i) => `.k${i}{@apply p-${i % 99} m-[${i}px];color:red}`)}`)}${sections(3)}` },
  "6,000 utilities with four variants": { html: `${V3}${sections(1)}${classes(5900, (i) => `group-hover:peer-focus:sm:dark:p-[${i}px]`)}` },
  "a chain of 2,000 variables": { ok: true, html: `<style>:root{${many(2000, (i) => `--v${1999 - i}:var(--v${2000 - i});`)}}.s{color:var(--v0)}</style>${sections(1)}` },
  "a chain of 20,000 variables": { html: `<style>:root{${many(20_000, (i) => `--v${19_999 - i}:var(--v${20_000 - i});`)}}.s{color:var(--v0)}</style>${sections(19)}` },
  "animations made of one long variable": { html: `<style>:root{--a:${"x ".repeat(4000)}}${many(500, (i) => `.s{animation:${"var(--a)".repeat(95)} ${i}s}`)}</style>${sections(19)}` },
  "300 sibling rules over 1,000 siblings": { html: `<style>${many(300, () => ".z~i{display:none}")}</style><div>${"<i>a</i>".repeat(1000)}</div>` },
  "1,400 sibling rules over 4,900 siblings": { html: `<style>${many(1400, () => ".z~i{display:none}")}</style><div>${"<i>a</i>".repeat(4900)}</div>` },
  "1,500 rules for everything over 4,900 elements": { html: `<style>${many(1500, (i) => `* *{height:${i}px}`)}</style>${"<i>a</i>".repeat(4900)}` },
  "1,400 hiding rules over waiting content": { html: `<style>${".h{display:none}".repeat(1400)}</style>${"<div class=h><b>q</b><p class=h>text</p></div>".repeat(500)}` },
  "one element with 90,000 classes": { ok: false, html: `<style>${many(800, (i) => `.s{--a${i}:${i};top:calc(${i}px)}`)}</style>${sections(1)}<section class="s ${many(90_000, (i) => `c${i.toString(36)}`, " ")}">x</section>` },
  "90,000 classes of ours": { ok: false, html: `<style>.s{top:0}</style>${sections(1)}<section class="s ${many(90_000, (i) => `tl-${i.toString(36)}`, " ").slice(0, 440_000)}">x</section>` },
  "400 KB of nested selector lists": { html: `<style>${many(300, () => `${many(150, (i) => `.a${i}`, ",")}{${many(40, (i) => `&.b${i}{top:${i}px}`)}}`).slice(0, 480_000)}</style>${sections(19)}` },
  "nested selector lists that match": { html: `<style>${many(300, () => `${many(200, () => ".s", ",")}{${many(40, (i) => `&.s{top:${i}px}`)}}`).slice(0, 480_000)}</style>${sections(19)}` },
  "480 KB of attribute selectors": { html: `<style>${many(900, (i) => `[a${i}='x']${"[b=c]".repeat(100)}{top:${i}px}`)}</style>${sections(5)}` },
  "2,400 made-up tags and rules for the tag they become": { html: `<style>${many(9000, (i) => `div p{top:${i}px}`)}</style>${many(2400, (i) => `<x-t${i}><p>hi there</p></x-t${i}>`)}` },
  "2,500 handlers looked up in 380 KB of script": { html: `<script>${many(24_000, (i) => `var a${i}=1;`)}</script><div>${many(2500, (i) => `<button onclick="zz${i}()">go</button>`)}</div>` },
  "2,000 lookups in 300 KB of script": { html: `<script>${many(2000, (i) => `v${i}=document.getElementById("i${i}");`)}${"a.innerHTML=1;".repeat(20_000)}</script>${sections(2)}${"<i></i>".repeat(4000)}` },
  "words lost in 400 KB of spaces in a product card": { ok: true, html: `<div>${many(4, () => `<div class=card><img src=https://a.co/x.jpg><h3>Nice</h3><b>${" ".repeat(100_000)}x</b><i>EGP 30</i></div>`)}</div>` },
  // Not hostile at all: a long text, such as terms or a story.
  "an ordinary page of 4,900 paragraphs": { ok: true, html: many(4900, (i) => `<p>Paragraph number ${i}</p>`) },
  "the biggest page of 19 full sections": { ok: true, html: `<style>${many(280, (i) => `.s .c${i % 9}{color:#${(4096 + i).toString(16)};margin:${i}px;background:linear-gradient(90deg,red,blue)}`)}</style>${many(19, (j) => `<section class=s><h2>Title ${j}</h2>${many(120, (i) => `<p class=c${i % 9}><b class=x>word ${i}</b> ${"lorem ".repeat(28)}</p>`)}</section>`)}` },
};

describe("a page can't hold the server", () => {
  for (const [title, { html, ok }] of Object.entries(CASES)) {
    it(title, async () => {
      expect(html.length).toBeLessThan(512 * 1024);
      const start = performance.now();
      const result = await convertHtmlPage(html, title.includes("product card") ? { productIds: ["p1"], useStoreProducts: true } : {});
      const ms = performance.now() - start;
      if (process.env.IMPORT_TIMINGS) console.log(`${String(Math.round(ms)).padStart(6)} ms  ${Math.round(html.length / 1024)} KB  ${result.ok ? `${result.sections.length} sections` : result.code}  ${title}`);
      if (!result.ok) expect(["too_complex", "too_many_sections"]).toContain(result.code);
      if (ok !== undefined) expect(result.ok).toBe(ok);
      // At most about 1.2 s on a laptop; the deadline is 2.5 s, and no step between two looks at the clock takes a second.
      expect(ms).toBeLessThan(4000);
    }, 30_000);
  }
});

describe("the work of one conversion", () => {
  it("is refused over the limit, and counted only while one runs", () => {
    spend(IMPORT_MAX_WORK * 2);
    const work = startWork();
    spend(IMPORT_MAX_WORK / 2);
    expect(() => spend(IMPORT_MAX_WORK)).toThrow(ImportLimitError);
    endWork(work);
    spend(IMPORT_MAX_WORK * 2);
  });

  it("is refused past the deadline, however little was counted", () => {
    const work = startWork();
    work.deadline = performance.now() - 1;
    expect(() => {
      for (let i = 0; i < 100; i++) spend(1000);
    }).toThrow(ImportLimitError);
    endWork(work);
  });

  it("stays with its own conversion when two run at once", async () => {
    const run = async (units: number) => {
      const work = startWork();
      for (let i = 0; i < 5; i++) {
        spend(units);
        const resume = keepWork();
        await Promise.resolve();
        resume();
      }
      endWork(work);
      return work.used;
    };
    expect(await Promise.all([run(1), run(1000)])).toEqual([5, 5000]);
  });
});

describe("theme() in a class name", () => {
  it("is a plain call, at most twice", () => {
    for (const ok of ["p-4", "bg-[theme(colors.red.500)]", "w-[calc(100%-theme(spacing.4))]", "bg-[--theme(--color-red-500/50%)]"]) expect(isCandidate(ok), ok).toBe(true);
    for (const no of ["m-[theme(a,theme(b))]", "m-[theme(a,1px)]", "m-[theme(a)_theme(b)_theme(c)]"]) expect(isCandidate(no), no).toBe(false);
  });
});
