/**
 * A pasted HTML page → code sections (ROADMAP F-119c, code-blocks design §4).
 * Server only: it runs the Liquid engine, postcss and Tailwind (loaded on
 * first use). No network, file or module access, and nothing of the page is
 * ever executed: scripts are only read, `tailwind.config` by a literal parser.
 *
 * The result is seller input like any other: every section goes through
 * `codeNodeFromFile`, and the cleaner (`sanitize-code.ts`) stays the boundary
 * when it is drawn. The same page always gives the same result.
 */
import { codeNodeFromFile } from "../code-node.server";
import { MAX_CODE_CSS_BYTES, MAX_CODE_NAME_LENGTH, MAX_CODE_SOURCE_BYTES, utf8Length, type CodeNodeIssue } from "../code-node";
import { blockSettingDefs } from "../code-props";
import { renderLiquid } from "../liquid.server";
import { toLiquidBlock, toLiquidProduct, type LiquidScope } from "../liquid-objects";
import { scopeCss } from "../scope-css";
import { joinSectionFile } from "../section-file";
import type { SettingDef } from "../section-schema";
import { BEHAVIOUR_CSS, SLIDE_CSS, convertBehaviours } from "./behaviours";
import { BUY_ATTR, convertButtons } from "./buttons";
import { cleanAttributes, cleanContent, collect, type Collected } from "./content";
import {
  applyRem, idClass, isStoreFont, joinSheets, newStats, PAGE_CLASS, parseInlineStyle, printDecl, readStylesheet, scaleRems, sectionCss, usableImageUrl, type CssStats, type Rewrites, type Sheet, type Used,
} from "./css";
import { addClass, classList, elements, parsePage, serialize, setClasses, textOf, type El } from "./dom";
import { extractFields } from "./fields";
import { readHtmlInput } from "./input";
import { mergeNotes, note, type Page } from "./page";
import { findProductGrids, useStoreProducts } from "./products";
import { readScripts } from "./scripts";
import { buildPiece, halve, splitPage, WRAPPER_CSS, type Piece } from "./split";
import { StyleReader } from "./styles";
import { compileTailwind, emptyConfig, isCandidate, looksLikeTailwind, MAX_CANDIDATES, mergeOpacityClasses, readTailwindConfig, type TailwindConfig, type TailwindVersion } from "./tailwind.server";
import { IMPORT_MAX_BYTES, IMPORT_MAX_SECTIONS, type ConvertHtmlOptions, type ConvertHtmlResult, type ImportedSection, type ImportNote, type ImportNoteCode } from "./types";
import { endWork, ImportLimitError, keepWork, spend, startWork } from "./work";

export * from "./types";

// ---------------------------------------------------------------------------
// What the browser and the storefront give a page
// ---------------------------------------------------------------------------

const PAGE_DEFAULTS = `:where(.${PAGE_CLASS}) { position: relative; background-color: #ffffff; color: #000000; font-size: 16px; font-weight: 400; text-align: start; `;

/** A page without Tailwind counts on the browser's own look, which the storefront resets. No specificity: every rule of the page wins. */
const BROWSER_CSS = `
*, ::before, ::after { border-color: currentcolor; box-sizing: content-box; }
:where(.container) { max-width: none; margin-inline: 0; padding-inline: 0; }
:where(h1, h2, h3, h4, h5, h6) { font-weight: bold; }
:where(h1) { font-size: 2em; margin-block: 0.67em; }
:where(h2) { font-size: 1.5em; margin-block: 0.83em; }
:where(h3) { font-size: 1.17em; margin-block: 1em; }
:where(h4) { margin-block: 1.33em; }
:where(h5) { font-size: 0.83em; margin-block: 1.67em; }
:where(h6) { font-size: 0.67em; margin-block: 2.33em; }
:where(p, dl, ul, ol, pre, blockquote, figure) { margin-block: 1em; }
:where(blockquote, figure) { margin-inline: 40px; }
:where(ul, ol) { padding-inline-start: 40px; }
:where(ul) { list-style: disc; }
:where(ol) { list-style: decimal; }
:where(dd) { margin-inline-start: 40px; }
:where(a:not(.tl-was-button)) { color: #0000ee; text-decoration: underline; }
:where(strong, b, th) { font-weight: bolder; }
:where(hr) { border: 1px inset; margin-block: 0.5em; }
:where(img, svg) { display: inline; vertical-align: baseline; max-width: none; }
:where(table) { border-collapse: separate; border-spacing: 2px; }
:where(th, td) { padding: 1px; }
:where(summary) { cursor: pointer; }
:where(button, .tl-was-button:not(summary, span)) { display: inline-block; box-sizing: border-box; padding: 1px 6px; border: 2px outset #767676; background-color: #efefef; color: #000000; font-size: 13.3333px; font-weight: 400; line-height: normal; letter-spacing: normal; text-align: center; text-decoration: none; cursor: default; }
`;

const TAILWIND_CSS = (version: TailwindVersion) => `
*, ::before, ::after { border-color: ${version === 3 ? "#e5e7eb" : "currentcolor"}; }
:where(.container) { max-width: none; margin-inline: 0; padding-inline: 0; }
:where(.tl-was-button:not(summary, span)) { display: inline-block; text-align: center; }
${version === 3 ? ":where(button, .tl-was-button) { cursor: pointer; }" : ""}
`;

// ---------------------------------------------------------------------------
// Reading the page's setup
// ---------------------------------------------------------------------------

/** Stylesheets whose job the importer does itself: icons are drawn, sliders and reveals are rows and plain content. */
const REPLACED_SHEET = /font-?awesome|fontawesome|bootstrap-icons|remixicon|boxicons|material|lucide|phosphor|themify|line-?awesome|ionicons|swiper|slick|splide|glide|owl\.|keen-slider|aos|flickity/i;

const fontNames = (url: string): string[] => {
  if (!/fonts\.(?:googleapis|bunny)/i.test(url)) return [];
  return [...url.matchAll(/[?&]family=([^&:]{1,300})/g)].flatMap((m) => {
    let names = m[1]!;
    try {
      names = decodeURIComponent(names);
    } catch {
      // As written.
    }
    return names.split("|").map((n) => n.replace(/\+/g, " ").replace(/:.*$/, "").trim());
  });
};

function noteSheets(page: Page, collected: Collected): void {
  const fonts = new Set<string>(page.stats.fonts);
  let missing = 0;
  for (const url of [...collected.links.filter((l) => /stylesheet/.test(l.rel)).map((l) => l.href), ...page.stats.imports]) {
    const names = fontNames(url);
    if (names.length) names.forEach((n) => fonts.add(n));
    else if (url && !REPLACED_SHEET.test(url) && !/tailwind/i.test(url)) missing++;
  }
  const unloaded = [...fonts].filter((name) => name && !isStoreFont(name) && !REPLACED_SHEET.test(name));
  if (unloaded.length) page.notes.push({ at: null, code: "fonts_removed", count: unloaded.length });
  page.stats.fonts = new Set(unloaded);
  note(page, "stylesheets_not_loaded", null, missing);
}

type TailwindUse = { version: TailwindVersion; config: TailwindConfig };

function detectTailwind(page: { root: El; htmlClasses: string[] }, collected: Collected, plain: Sheet): TailwindUse | null {
  const sources = [...collected.scriptSources, ...collected.links.map((l) => l.href)].join(" ");
  const css = collected.styles.map((s) => s.css).join("\n");
  const v4 = /@tailwindcss\/browser|tailwindcss@4/i.test(sources) || /@import\s+["']tailwindcss["']/.test(css);
  const v3 = /cdn\.tailwindcss\.com|tailwindcss(?:@[0-3])?[^\s"']{0,200}\.(?:js|css)/i.test(sources) || collected.styles.some((s) => s.tailwind);
  const config = collected.scripts.map((script) => readTailwindConfig(script)).find((c) => c !== null) ?? emptyConfig();
  if (v4) return { version: 4, config };
  if (v3) return { version: 3, config };
  if (/bootstrap|bulma|foundation|materialize/i.test(sources)) return null;
  const own = new Set<string>();
  for (const rule of plain.rules) for (const sel of rule.selectors) for (const c of sel.compounds) c.classes.forEach((name) => own.add(name));
  const classes = new Set([...page.htmlClasses, ...elements(page.root).flatMap(classList)]);
  return looksLikeTailwind(classes, own) ? { version: 3, config } : null;
}

// ---------------------------------------------------------------------------
// Page-wide clean-up
// ---------------------------------------------------------------------------

/** The cleaner drops a whole `style` attribute for one part it refuses; those parts go to the stylesheet or away. */
const STYLE_REFUSED = /[\\{}@<>]|\/\*|\*\/|(?:^|[^a-z-])(?:-webkit-)?(?:image-set|image|cross-fade|element|src)\s*\(/i;

function cleanStyles(page: Page, factor: number): void {
  const hoisted = new Map<string, string>();
  for (const el of [page.root, ...elements(page.root)]) {
    const style = el.attrs.get("style");
    if (style === undefined) continue;
    const inline: string[] = [];
    const moved: string[] = [];
    let urls = 0;
    let length = 0;
    for (const decl of parseInlineStyle(style, page.stats)) {
      // Delays of reveals that no longer happen.
      if (decl.prop === "transition-delay") continue;
      decl.value = scaleRems(decl.value, factor);
      const text = printDecl(decl);
      if (/url\(/i.test(text)) urls++;
      // Keyframes are renamed only in the stylesheet, and the cleaner lower-cases inline variable names.
      if (/^animation/.test(decl.prop) || (decl.prop.startsWith("--") && !/^--[a-z0-9-]+$/.test(decl.prop))) moved.push(text);
      else if (STYLE_REFUSED.test(decl.value) || urls > 4 || length + text.length > 3500) page.stats.removed++;
      else {
        // As `inline.join("; ")` counts it.
        length += text.length + (inline.length ? 2 : 0);
        inline.push(text);
      }
    }
    if (inline.length) el.attrs.set("style", inline.join("; "));
    else el.attrs.delete("style");
    if (moved.length) {
      const css = moved.join("; ");
      const name = hoisted.get(css) ?? `tl-style-${hoisted.size + 1}`;
      hoisted.set(css, name);
      addClass(el, name);
    }
  }
  if (hoisted.size) page.sheet = joinSheets(page.sheet, readStylesheet([...hoisted].map(([css, name]) => `${`.${name}`.repeat(3)} { ${css} }`).join("\n"), newStats()));
}

function cleanImages(page: Page): void {
  for (const el of elements(page.root)) {
    if (el.tag !== "img" || el.liquidAttrs.has("src")) continue;
    const raw = [el.attrs.get("src"), el.attrs.get("data-src"), el.attrs.get("data-lazy"), (el.attrs.get("srcset") ?? "").split(/[\s,]+/)[0]].find((src) => src && usableImageUrl(src));
    for (const name of ["srcset", "sizes", "data-src", "data-lazy", "data-srcset"]) el.attrs.delete(name);
    const url = raw ? usableImageUrl(raw) : null;
    if (url && !/\/placeholder\.(?:png|jpg|svg)$|example\.com|your-?image/i.test(url)) el.attrs.set("src", url);
    else {
      el.attrs.delete("src");
      // A drawing holds its place (`writeLeaf` in fields.ts): rules for `img` size that too.
      page.renamed.set("img", new Set(["svg"]));
      note(page, "images_missing", el);
    }
    // Without the storefront's `height: auto`, `height="200"` set the height.
    const height = el.attrs.get("height");
    if (height && /^\d{1,4}$/.test(height) && !page.styles.read(el).has("height") && page.sheet.properties.size === 0 && !el.attrs.get("style")?.includes("height")) {
      el.attrs.set("style", [el.attrs.get("style"), `height: ${height}px`].filter(Boolean).join("; "));
    }
    if (!/^\d{1,5}%?$/.test(el.attrs.get("width") ?? "0")) el.attrs.delete("width");
  }
}

/** Ids and data-* nothing refers to only make rows look different from each other. */
function dropUnusedHooks(page: Page): void {
  const used = new Set<string>();
  const attributes = new Set<string>();
  const readSel = (list: Page["sheet"]["rules"][number]["selectors"]) => {
    for (const sel of list) {
      for (const c of sel.compounds) {
        c.ids.forEach((id) => used.add(id));
        c.attrs.forEach((a) => attributes.add(a.name));
        c.nested.forEach((n) => readSel(n.list));
      }
    }
  };
  for (const rule of page.sheet.rules) readSel(rule.selectors);
  const all = elements(page.root);
  for (const el of all) {
    for (const [name, value] of el.attrs) {
      if (name === "href" && value.startsWith("#")) {
        used.add(value.slice(1));
        try {
          used.add(decodeURIComponent(value.slice(1)));
        } catch {
          // As written.
        }
      } else if (name === "data-tl-target" || name.startsWith("aria-")) value.split(/\s+/).forEach((id) => used.add(id));
      else if (value.includes("url(#")) for (const m of value.matchAll(/url\(#([^)\s]{1,64})\)/g)) used.add(m[1]!);
    }
  }
  for (const el of all) {
    const id = el.attrs.get("id");
    if (id !== undefined && (!id || /\s/.test(id) || !used.has(id))) el.attrs.delete("id");
    for (const name of [...el.attrs.keys()]) if (name.startsWith("data-") && !name.startsWith("data-tl-") && !attributes.has(name)) el.attrs.delete(name);
  }
}

// ---------------------------------------------------------------------------
// Sections
// ---------------------------------------------------------------------------

const KIND_NAMES = {
  header: { ar: "رأس الموقع", en: "Header" },
  footer: { ar: "تذييل الموقع", en: "Footer" },
  section: { ar: "قسم", en: "Section" },
} as const;

function nameOf(root: El, kind: ImportedSection["kind"], number: number, locale: "ar" | "en"): string {
  if (kind !== "section") return KIND_NAMES[kind][locale];
  const heading = ["h1", "h2", "h3", "h4"].map((tag) => elements(root).find((el) => el.tag === tag && textOf(el, 5))).find(Boolean);
  const text = heading ? textOf(heading, 200) : textOf(root, 200);
  if (!text) return `${KIND_NAMES.section[locale]} ${number}`;
  if (text.length <= 50) return text;
  return `${text.slice(0, 50).replace(/\s+\S*$/, "")}…`;
}

function usedBy(root: El, used: Used = { tags: new Set(), classes: new Set(), ids: new Set() }): Used {
  for (const el of [root, ...elements(root)]) {
    used.tags.add(el.tag.toLowerCase());
    for (const name of classList(el)) {
      used.classes.add(name);
      // Rules for the tag it had still reach it (`writeSelector` in css.ts).
      if (name.startsWith("tl-was-")) used.tags.add(name.slice(7));
    }
    const id = el.attrs.get("id");
    if (id) used.ids.add(id);
  }
  return used;
}

const SAMPLE_PRODUCT = toLiquidProduct({ id: "p", title: "Product", slug: "p", url: "/products/p", price: 100, compareAtPrice: 150, available: true, images: [{ url: "https://example.com/p.jpg" }] });

/** Renders the section as the store would, to find what only shows then (the output limits). */
function renderIssues(props: ImportedSection["props"], locale: "ar" | "en"): CodeNodeIssue[] {
  const read = (defs: readonly SettingDef[], values: Record<string, unknown>) =>
    Object.fromEntries(
      defs.flatMap((def) => {
        if (def.type === "header" || def.type === "paragraph") return [];
        const value = values[def.id];
        if (value === undefined) return [];
        if (def.type === "product") return [[def.id, SAMPLE_PRODUCT]];
        if (def.type === "product_list") return [[def.id, (value as string[]).map(() => SAMPLE_PRODUCT)]];
        if (def.type === "image_picker") return [[def.id, { src: value, alt: "", width: null, height: null }]];
        const text = value as { ar?: string; en?: string };
        return [[def.id, typeof value === "object" ? text[locale] || text.ar || text.en || "" : value]];
      }),
    );
  const shop = { name: "", url: "/", logo: null, currency: "EGP", locale, dir: locale === "ar" ? ("rtl" as const) : ("ltr" as const) };
  const scope = {
    section: {
      id: "s",
      settings: read(props.schema.settings, props.settings),
      blocks: props.blocks.map((b) => toLiquidBlock({ ...b, settings: read(blockSettingDefs(props.schema, b.type), b.settings) })),
    },
    shop,
    request: { locale, page_type: "page", design_mode: false },
    routes: { root_url: "/", collections_url: "/products", cart_url: "/cart", search_url: "/products", blog_url: "/blog" },
    settings: {},
    localization: { language: { iso_code: locale, name: "" }, direction: shop.dir },
  } as unknown as LiquidScope;
  const { error } = renderLiquid(props.source, scope, { locale, currency: "EGP" });
  // A parse error is an issue of the check already.
  return error && error.kind !== "parse" ? [{ code: error.code, field: "source", message: error.message, ...(error.params && { params: error.params }) }] : [];
}

/** One blank line where rows went away, not twenty. */
function tidy(source: string): string {
  if (source.includes("<pre")) return source;
  const lines = source.split("\n");
  return lines.filter((line, i) => line.trim() !== "" || (i > 0 && lines[i - 1]!.trim() !== "")).join("\n");
}

type Written = Omit<ImportedSection, "key" | "notes"> & { left: number };

type WriteOptions = { dir: string; productIds: readonly string[]; buyProductId: string | undefined; rewrites: Rewrites };

/** The section, or null when it is over a limit and `mayCut` (the caller cuts it in two). */
function writeSection(page: Page, piece: Piece, number: number, options: WriteOptions, mayCut: boolean): Written | null {
  const root = buildPiece(page, piece, options.dir);
  const name = nameOf(root, piece.kind, number, page.locale).slice(0, MAX_CODE_NAME_LENGTH);
  // Read before the words move out of the markup too: `<b>` in a rich text is drawn from its setting.
  const before = usedBy(root);
  const fields = extractFields([root], { locale: page.locale, productIds: options.productIds, buyProductId: options.buyProductId });

  const used = usedBy(root, before);
  const inlineVars = new Set<string>();
  for (const el of [root, ...elements(root)]) {
    const style = `${el.attrs.get("style") ?? ""} ${el.liquidAttrs.get("style") ?? ""}`;
    if (style.includes("var(")) for (const m of style.matchAll(/var\(\s*(--[\w-]{1,120})/g)) inlineVars.add(m[1]!);
  }
  const build = (compact: boolean) => sectionCss(page.sheet, { used, rewrites: options.rewrites, inlineVars, compact });
  let css = build(false);
  // The compact form saves at most half.
  if (utf8Length(css) > MAX_CODE_CSS_BYTES * 2 && mayCut) return null;
  if (utf8Length(css) > MAX_CODE_CSS_BYTES) css = build(true);
  if (utf8Length(css) > MAX_CODE_CSS_BYTES && mayCut) return null;

  // Ids are prefixed when the section is drawn, so its CSS knows them as classes; our own classes stay only where a rule uses them.
  const named = new Set(css.match(/(?<=\.)tl-[A-Za-z0-9_-]+/g));
  for (const el of [root, ...elements(root)]) {
    const id = el.attrs.get("id");
    if (id && named.has(idClass(id))) addClass(el, idClass(id));
    const classes = classList(el);
    if (classes.some((c) => c.startsWith("tl-"))) setClasses(el, classes.filter((c) => !c.startsWith("tl-") || named.has(c)));
  }

  const source = tidy(serialize([root]));
  // The checks below parse the file and its CSS twice, and draw it.
  spend((source.length + css.length) * 20);
  if (utf8Length(source) > MAX_CODE_SOURCE_BYTES && mayCut) return null;
  const schema = { name, settings: fields.settings, ...(fields.blocks.length && { blocks: fields.blocks, max_blocks: 50 }) };
  const file = joinSectionFile({ source, css, schema });
  const { props, issues } = codeNodeFromFile(file, { name, settings: fields.values, blocks: fields.blockValues });
  if (!issues.length) issues.push(...renderIssues(props, page.locale));
  if (mayCut && issues.some((i) => i.code.startsWith("output_"))) return null;
  if (!issues.length && css) page.stats.removed += scopeCss(css, { scope: ".s", keyframePrefix: "s-" }).issues.length;
  return {
    name,
    kind: piece.kind,
    file,
    props,
    issues,
    uses: { storeProducts: fields.storeProducts, buyProduct: fields.buyProduct },
    left: fields.left,
  };
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

function localeOf(text: string, lang: string | undefined): "ar" | "en" {
  const arabic = (text.match(/[؀-ۿ]/g) ?? []).length;
  const latin = (text.match(/[A-Za-z]/g) ?? []).length;
  if (arabic + latin < 10 && lang) return /^ar/i.test(lang) ? "ar" : "en";
  return arabic > latin * 0.7 ? "ar" : "en";
}

const PAGE_ATTRS = /^(?:style|data-[a-z-]{1,40})$/;

async function convert(html: string, options: ConvertHtmlOptions): Promise<ConvertHtmlResult> {
  const input = readHtmlInput(html);
  if (!input.ok) return input;

  const { root, htmlAttrs, bodyAttrs, title } = parsePage(input.html);
  const collected = collect(root);
  if (collected.styles.length + collected.scripts.length > 400) throw new ImportLimitError("too_complex");
  root.tag = "body";
  setClasses(root, [PAGE_CLASS, ...`${htmlAttrs.get("class") ?? ""} ${bodyAttrs.get("class") ?? ""}`.split(/\s+/).filter(Boolean)]);
  for (const attrs of [htmlAttrs, bodyAttrs]) for (const [name, value] of attrs) if (PAGE_ATTRS.test(name)) root.attrs.set(name, value);

  const stats: CssStats = newStats();
  const plainCss = collected.styles.filter((s) => !s.tailwind).map((s) => s.css);
  const isV4 = /@tailwindcss\/browser|tailwindcss@4/i.test(collected.scriptSources.join(" ")) || plainCss.some((css) => /@import\s+["']tailwindcss["']/.test(css));
  let plain = isV4 ? readStylesheet("", stats) : readStylesheet(plainCss.join("\n"), stats);

  const locale = localeOf(textOf(root, 200_000), htmlAttrs.get("lang"));
  const scripts = readScripts(collected.scripts.filter((s) => !/^\s*tailwind\s*\.\s*config/.test(s)));
  const page: Page = { root, locale, sheet: plain, styles: new StyleReader(plain), scripts, stats, renamed: new Map(), openStates: new Map(), notes: [] };

  cleanContent(page);
  if (!textOf(root, 5) && !elements(root).some((el) => el.tag === "img" || el.tag === "svg" || el.attrs.has("style"))) {
    const drawn = /\breact\b|react-dom|createRoot|ReactDOM|@babel\/standalone/i.test(`${scripts.text.slice(0, 5000)} ${collected.scriptSources.join(" ")}`);
    return { ok: false, code: drawn ? "react_code" : "no_content" };
  }

  // Tailwind, compiled once for the page; each section takes its own rules later.
  const tailwind = detectTailwind({ root, htmlClasses: [...classList(root)] }, collected, plain);
  let compiled = readStylesheet("", stats);
  if (tailwind) {
    const candidates = new Set<string>();
    for (const el of [root, ...elements(root)]) {
      if (tailwind.version === 3 && el.attrs.has("class")) setClasses(el, mergeOpacityClasses(classList(el)));
      for (const name of classList(el)) candidates.add(name);
      if (candidates.size > MAX_CANDIDATES) throw new ImportLimitError("too_complex");
    }
    // Classes a script would have added, to see what they change.
    for (const name of [...scripts.added].filter(isCandidate).slice(0, 300)) candidates.add(name);
    const own = collected.styles.filter((s) => s.tailwind || isV4).map((s) => s.css).join("\n");
    const resume = keepWork();
    const css = await compileTailwind({ candidates, version: tailwind.version, config: tailwind.config, css: own, stats });
    resume();
    compiled = readStylesheet(css, stats);
    if (tailwind.config.skipped) note(page, "tailwind_config_ignored", null, tailwind.config.skipped);
    if (/[?&]plugins=/.test(collected.scriptSources.join(" "))) note(page, "tailwind_plugins_ignored", null, 1);
  } else if (isV4) {
    plain = readStylesheet(plainCss.join("\n"), stats);
  }
  // Tailwind 3's CDN adds its styles after the page's own.
  page.sheet = joinSheets(plain, compiled);
  const factor = applyRem(page.sheet);
  page.styles = new StyleReader(page.sheet);

  convertBehaviours(page);
  const grids = findProductGrids(page);
  const useProducts = options.useStoreProducts ?? Boolean(options.productIds?.length);
  if (useProducts) useStoreProducts(page, grids);
  else for (const grid of grids) note(page, "product_cards_found", grid.list, grid.cards.length);
  convertButtons(page, new Set(useProducts ? [] : grids.flatMap((grid) => grid.cards)));
  cleanImages(page);
  cleanAttributes(page);
  cleanStyles(page, factor);
  dropUnusedHooks(page);
  if (!options.buyProductId) {
    for (const el of elements(root)) if (el.attrs.has(BUY_ATTR)) note(page, "buy_buttons_need_product", el);
  }

  const sans = tailwind?.config.theme.some((t) => t.startsWith("--font-sans:")) ? "font-family: var(--font-sans); " : "";
  const defaults = `${PAGE_DEFAULTS}${sans}line-height: ${tailwind ? "1.5" : "normal"}; }${tailwind ? TAILWIND_CSS(tailwind.version) : BROWSER_CSS}`;
  const quiet = newStats();
  page.sheet = joinSheets(readStylesheet(defaults, quiet), page.sheet, readStylesheet(`${BEHAVIOUR_CSS}${SLIDE_CSS}${WRAPPER_CSS}`, quiet));

  const lang = htmlAttrs.get("dir") ?? bodyAttrs.get("dir");
  const dir = /^(?:rtl|ltr)$/i.test(lang ?? "") ? lang!.toLowerCase() : /direction\s*:\s*rtl/i.test(plainCss.join(" ").slice(0, 100_000)) || locale === "ar" ? "rtl" : "ltr";

  // A section over a limit is cut in two, as often as it helps.
  const queue = splitPage(page);
  const sections: ImportedSection[] = [];
  const writing: WriteOptions = { dir, productIds: options.productIds ?? [], buyProductId: options.buyProductId, rewrites: { renamed: page.renamed, openStates: page.openStates } };
  let cuts = 0;
  while (queue.length) {
    const piece = queue.shift()!;
    const halves = cuts < 12 && queue.length + sections.length < IMPORT_MAX_SECTIONS - 1 ? halve(page, piece) : null;
    const written = writeSection(page, piece, sections.length + 1, writing, halves !== null);
    if (!written) {
      cuts++;
      queue.unshift(...halves!);
      continue;
    }
    const { left, ...section } = written;
    const inside = new Set<El>(piece.nodes.flatMap((n) => (n.kind === "el" ? [n, ...elements(n)] : [])));
    const own: { code: ImportNoteCode; count: number }[] = page.notes.filter((n) => n.at && inside.has(n.at));
    if (left > 0) own.push({ code: "fields_limited", count: left });
    sections.push({ key: `s${sections.length + 1}`, ...section, notes: mergeNotes(own) });
    page.notes = page.notes.filter((n) => !(n.at && inside.has(n.at)));
  }
  if (!sections.some((s) => s.props.source.length > 0)) return { ok: false, code: "no_content" };

  noteSheets(page, collected);
  const realScripts = collected.scriptCount - (tailwind ? collected.scriptSources.filter((s) => /tailwind/i.test(s)).length + collected.scripts.filter((s) => /^\s*tailwind\s*\.\s*config/.test(s)).length : 0);
  note(page, "scripts_removed", null, realScripts);
  note(page, "css_removed", null, stats.removed);
  if (stats.broken) note(page, "css_invalid", null);
  note(page, "images_missing", null, stats.images);
  const notes: ImportNote[] = mergeNotes(page.notes.map((n) => (n.code === "fonts_removed" ? { ...n, params: { names: [...page.stats.fonts].slice(0, 10).join(", ").slice(0, 200) } } : n)));

  return { ok: true, title: title || sections.find((s) => s.kind === "section")?.name || sections[0]!.name, locale, sections, notes };
}

/**
 * Converts a pasted page. Never throws: a page it can't take gives
 * `{ ok: false, code }` (one of `IMPORT_ERROR_CODES`).
 */
export async function convertHtmlPage(html: string, options: ConvertHtmlOptions = {}): Promise<ConvertHtmlResult> {
  if (typeof html !== "string" || !html.trim()) return { ok: false, code: "empty" };
  if (html.length > IMPORT_MAX_BYTES || utf8Length(html) > IMPORT_MAX_BYTES) return { ok: false, code: "too_large", params: { kb: IMPORT_MAX_BYTES / 1024 } };
  const work = startWork();
  try {
    return await convert(html, options);
  } catch (error) {
    if (error instanceof ImportLimitError) return { ok: false, code: error.code, ...(error.params && { params: error.params }) };
    // Never the page itself in a log; a page that breaks the importer is told apart from a limit by this line.
    console.warn(`[code-import] failed: ${error instanceof Error ? error.name : "unknown"}`);
    return { ok: false, code: "too_complex" };
  } finally {
    endWork(work);
  }
}
