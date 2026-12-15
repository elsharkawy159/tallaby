import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentNode } from "../config/schema";
import type { RenderContext } from "../core/types";
import { collectFormIds } from "../core/registry";
import { storeSectionRegistry } from "../sections";
import { codeNodeFromFile } from "./code-node.server";
import { cleanCodeOutput } from "./code-output";
import { drawCodePieces } from "./draw-store-elements";
import { checkLiquidSource, renderLiquid } from "./liquid.server";
import type { LiquidScope } from "./liquid-objects";
import { renderCodePreview } from "./preview-code.server";
import { clearCodeRenderCache, codeNodeRenderer, renderCodeNode } from "./render-code.server";
import { MAX_STORE_ELEMENTS, STORE_ELEMENT_TYPES, elementPlaceholder, readElementArgs, storeElementArgs } from "./store-elements";

const FORM = { id: "f1", fields: [{ key: "email", type: "email" as const, label: "Email", required: true }] };
const VIDEO = "https://www.youtube.com/watch?v=abcdefghijk";

const context = (over: Partial<RenderContext> = {}): RenderContext =>
  ({
    mode: "public",
    locale: "en",
    dir: "ltr",
    store: { name: "Glow", url: "https://glow.tallaby.com" },
    pages: [],
    catalog: { products: {}, categories: [] },
    Link: ({ href, className, children }) => (
      <a href={href} className={className}>
        {children}
      </a>
    ),
    imageUrl: (src) => src ?? null,
    formatPrice: (n) => `${n} EGP`,
    forms: { f1: FORM },
    renderForm: (form, id, options) => (
      <form id={id} data-layout={options?.layout}>
        {form.id}
      </form>
    ),
    codeSections: { enabled: true, storeId: "s1", pageType: "page", passThrough: false, currency: "EGP" },
    ...over,
  }) as RenderContext;

const SCHEMA = `{% schema %}{"name":"X","settings":[{"type":"form","id":"form","label":"Form"},{"type":"video_url","id":"video","label":"Video","accept":["youtube","file"]},{"type":"datetime","id":"ends","label":"Ends"},{"type":"text","id":"title","label":"T"}]}{% endschema %}`;
const SETTINGS = { form: "f1", video: VIDEO, ends: "2099-01-01T00:00:00Z" };
const codeNode = (source: string, settings: Record<string, unknown> = SETTINGS): ComponentNode => {
  const { props, issues } = codeNodeFromFile(source + SCHEMA, { settings });
  expect(issues).toEqual([]);
  return { id: "n1", type: "code", props: props as unknown as Record<string, unknown>, children: [] };
};
const draw = (source: string, ctx = context(), settings?: Record<string, unknown>) => renderToStaticMarkup(<>{renderCodeNode(codeNode(source, settings), ctx, undefined)}</>);

beforeEach(clearCodeRenderCache);

describe("{% store_element %} on the storefront", () => {
  it("draws the renderer's own form in its place, inside the section's HTML", () => {
    const html = draw(`<div class="join" style="--gap: 4px; color: red"><h2>Join &amp; save</h2>{% store_element 'form', form: section.settings.form, layout: 'inline', class: 'join__form' %}<p>No <b>spam</b></p></div>`);
    expect(html).toBe(
      `<div data-node-id="n1" class="code-node"><div class="join" style="--gap:4px;color:red"><h2>Join &amp; save</h2><div data-node-type="storeForm" class="min-w-0 join__form"><form id="n1-e0" data-layout="inline">f1</form></div><p>No <b>spam</b></p></div></div>`,
    );
  });

  it("draws a video, a playlist and a countdown", () => {
    const html = draw(`{% store_element 'video', url: section.settings.video, title: 'Our film', class: 'film' %}{% store_element 'countdown', ends_at: section.settings.ends, caption: 'Ends in', reveal: 'fade-up' %}`);
    expect(html).toContain('<iframe src="https://www.youtube-nocookie.com/embed/abcdefghijk?');
    expect(html).toContain("overflow-hidden bg-black film");
    expect(html).toMatch(/data-node-type="countdown" data-reveal="fade-up"/);
    expect(html).toContain('data-countdown-ends="2099-01-01T00:00:00Z"');
    const file = `{% store_element 'video_playlist', videos: section.blocks, list: 'below' %}{% schema %}{"name":"X","blocks":[{"type":"video","name":"V","settings":[{"type":"video_url","id":"url","label":"L"},{"type":"text","id":"title","label":"T"}]}]}{% endschema %}`;
    const blocks = ["one", "two"].map((title, i) => ({ id: `b${i}`, type: "video", settings: { url: VIDEO, title } }));
    const { props } = codeNodeFromFile(file, { blocks });
    const list = renderToStaticMarkup(<>{renderCodeNode({ id: "n1", type: "code", props: props as never, children: [] }, context(), undefined)}</>);
    expect(list).toContain('name="vp-n1-e0"');
    expect(list.match(/target="vp-n1-e0"/g)).toHaveLength(2);
    expect(list).not.toMatch(/data-node-id="(?!n1")/);
  });

  it("draws nothing for an empty or wrong value, and keeps the HTML around it", () => {
    expect(draw(`<p>a</p>{% store_element 'video', url: section.settings.video %}<p>b</p>`, context(), {})).toBe('<div data-node-id="n1" class="code-node"><p>a</p><p>b</p></div>');
    // Another store's form: the host never loads it.
    expect(draw(`{% store_element 'form', form: section.settings.form %}<p>b</p>`, context(), { form: "other" })).not.toContain("storeForm");
    expect(draw(`{% if section.settings.form %}<h2>Join</h2>{% endif %}<i>x</i>`, context(), { form: "other" })).toBe('<div data-node-id="n1" class="code-node"><i>x</i></div>');
  });

  it("is never drawn where code isn't: checkout, sign-in, the switch off", () => {
    const source = `{% store_element 'form', form: section.settings.form %}`;
    const cs = context().codeSections!;
    for (const codeSections of [{ ...cs, passThrough: true }, { ...cs, enabled: false }, { ...cs, pageType: "checkout" }, undefined]) {
      expect(draw(source, context({ codeSections }))).toBe("");
    }
  });

  it("caches the HTML and the arguments, never what an element drew", () => {
    const source = `<p>Hi</p>{% store_element 'form', form: section.settings.form %}`;
    const visitor = (name: string) => context({ renderForm: () => <b>{name}</b> });
    expect(draw(source, visitor("first"))).toContain("<b>first</b>");
    expect(draw(source, visitor("second"))).toContain("<b>second</b>");
  });

  it("keeps the output of a section without store elements byte for byte", () => {
    const source = `<p>A<b>b</b></p><table><tr><td>x</td></tr></table>`;
    expect(draw(source)).toBe(`<div data-node-id="n1" class="code-node">${source}</div>`);
  });

  it("loads the forms a section's settings hold with the page's others", () => {
    const instance = { id: "i", sectionId: "custom-section", version: 1, props: {}, componentTree: [codeNode("<p>x</p>")] };
    expect(collectFormIds([instance], storeSectionRegistry)).toEqual(["f1"]);
  });

  it("a preview renderer keeps the store elements and sends site links through its href (template gallery)", () => {
    const href = (path: string) => `/preview?to=${encodeURIComponent(path)}`;
    const render = codeNodeRenderer({ href });
    const node = codeNode(`<div class="hero"><a href="/products?category=a&amp;b=1">Shop</a>{% store_element 'search', placeholder: 'Find' %}<section><a href="/about">About</a></section><a href="https://x.com/">X</a></div>`);
    const html = renderToStaticMarkup(<>{render(node, context(), undefined)}</>);
    expect(html).toContain(`href="/preview?to=${encodeURIComponent("/products?category=a&b=1")}"`);
    expect(html).toContain(`href="/preview?to=${encodeURIComponent("/about")}"`);
    expect(html).toContain('role="search"');
    expect(html).toContain('placeholder="Find"');
    expect(html).toContain('href="https://x.com/"');
    // Without store elements: the cleaned HTML, links rewritten the same way.
    const plain = renderToStaticMarkup(<>{render(codeNode(`<a href="/faq?a=1&amp;b=2">FAQ</a>`), context(), undefined)}</>);
    expect(plain).toBe(`<div data-node-id="n1" class="code-node"><a href="/preview?to=${encodeURIComponent("/faq?a=1&b=2")}">FAQ</a></div>`);
  });
});

describe("arguments", () => {
  const codes = (source: string) => checkLiquidSource(source).map((issue) => `${issue.code} ${Object.values(issue.params ?? {}).join(" ")}`);

  it("says which type or argument is wrong when the section is saved", () => {
    expect(codes("{% store_element 'frame' %}")).toEqual(["element_unknown frame"]);
    expect(codes("{% store_element name %}")).toEqual(["element_unknown "]);
    expect(codes("{% store_element '__proto__' %}")).toEqual(["element_unknown __proto__"]);
    expect(codes("{% store_element 'video', src: 'x' %}")).toEqual(["element_arg video src"]);
    expect(codes("{% store_element 'video', constructor: 'x' %}")).toEqual(["element_arg video constructor"]);
    expect(codes("{% store_element 'form', layout: 'grid' %}")).toEqual(["element_arg form layout"]);
    expect(codes("{% store_element 'form', class: 'a\"b' %}")).toEqual(["element_arg form class"]);
    expect(codes("{% store_element 'video', url: 'javascript:alert(1)' %}")).toEqual(["element_arg video url"]);
    expect(codes("{% store_element 'video', start: 'soon' %}")).toEqual(["element_arg video start"]);
    expect(codes("{% store_element 'video', title %}")).toEqual(["element_arg video title"]);
    expect(codes("{% store_element 'video' | upcase %}")).toHaveLength(1);
    expect(codes("a\n{% liquid\n  store_element 'nope'\n%}")).toEqual(["element_unknown nope"]);
    expect(codes("{% store_element 'video', url: x.y, muted, loop: true, start: 3, title: '' %}")).toEqual([]);
  });

  it("drops a value of the wrong kind", () => {
    expect(readElementArgs("video", { url: "javascript:alert(1)", title: {}, poster: { src: "data:text/html,x" }, muted: "true", start: -1, thumbnail: "big", class: "a b", extra: 1 })).toEqual({ class: "a b" });
    expect(readElementArgs("form", { form: "../x", layout: "inline" })).toEqual({ layout: "inline" });
    expect(readElementArgs("video", { poster: { src: "https://a.b/c.jpg" }, title: `  ${"x".repeat(500)}` })).toEqual({ poster: "https://a.b/c.jpg", title: "x".repeat(120) });
  });

  it("gives every type class and reveal", () => {
    for (const type of STORE_ELEMENT_TYPES) expect(Object.keys(storeElementArgs(type))).toEqual(expect.arrayContaining(["class", "reveal"]));
  });
});

describe("placeholders", () => {
  const scope = { section: { id: "n1", settings: {}, blocks: [] } } as unknown as LiquidScope;
  const render = (source: string) => renderLiquid(source, scope, { locale: "en", currency: "EGP" });
  const clean = (source: string) => {
    const rendered = render(source);
    expect(rendered.error).toBeUndefined();
    return { ...cleanCodeOutput(rendered, "n1"), token: rendered.elements?.token };
  };
  const EL = "{% store_element 'countdown', caption: 'x' %}";

  it("makes a new word for every render", () => {
    expect(render(EL).elements!.token).not.toBe(render(EL).elements!.token);
    expect(render(EL).elements!.token).toMatch(/^t[0-9a-f]{32}$/);
    expect(render("<p>x</p>").elements).toBeUndefined();
  });

  it("accepts an element once, as text, where it can stand", () => {
    const { output, issue } = clean(`<div>${EL}</div>`);
    expect(issue).toBeUndefined();
    expect(output.tree).toEqual([{ tag: "div", props: {}, kids: [{ element: { type: "countdown", args: { caption: "x" } } }] }]);
    expect(output.html).toBe("<div></div>");
  });

  it.each([
    ["an attribute", `<div title="${EL}">a</div>`, "element_once"],
    ["a link", `<a href="/${EL}">a</a>`, "element_once"],
    ["printed twice", `{% capture x %}${EL}{% endcapture %}<div>{{ x }}{{ x }}</div>`, "element_once"],
    ["never printed", `{% capture x %}${EL}{% endcapture %}<div></div>`, "element_once"],
    ["removed with its tag", `<div><select>${EL}</select></div>`, "element_once"],
    ["another element's number", `{% capture x %}${EL}{% endcapture %}<div>{{ x | replace: 'n0z', 'n1z' }}</div>`, "element_once"],
    ["a comment", `<div><!-- ${EL} --></div>`, "element_once"],
    ["a paragraph", `<p>${EL}</p>`, "element_place"],
    ["a link's inside", `<a href="/x"><span>${EL}</span></a>`, "element_place"],
    ["a button", `<button>${EL}</button>`, "element_place"],
    ["a table", `<table><tbody><tr><td>${EL}</td></tr></tbody></table>`, "element_place"],
    ["HTML the browser rearranges", `<p><span><div>x</div></span></p>${EL}`, "element_markup"],
    ["a link in a link", `<a href="/a"><span><a href="/b">x</a></span></a>${EL}`, "element_markup"],
    ["text in a table", `<table>x<tbody><tr><td>y</td></tr></tbody></table>${EL}`, "element_markup"],
  ])("refuses an element in %s, and leaves no trace of it", (_name, source, code) => {
    const { output, issue, token } = clean(source);
    expect(issue?.code).toBe(code);
    expect(output.tree).toBeUndefined();
    expect(output.html).not.toContain(token!.slice(4, 30));
  });

  it("draws nothing for a placeholder the template cut", () => {
    expect(clean(`{% capture x %}${EL}{% endcapture %}<div>{{ x | slice: 3, 99 }}</div>`)).toMatchObject({ issue: { code: "element_once" } });
  });

  it("can't be written by hand: text that looks like one is text", () => {
    const fake = elementPlaceholder("t" + "0".repeat(32), 0);
    const { output } = clean(`<div>${fake} data-store-element ${EL}</div>`);
    expect(output.tree).toEqual([{ tag: "div", props: {}, kids: [`${fake} data-store-element `, { element: expect.anything() }] }]);
    expect(clean(`<div>${fake}</div>`).output).toEqual({ html: `<div>${fake}</div>` });
  });

  it("caps the elements of one section", () => {
    expect(render(`{% for i in (1..${MAX_STORE_ELEMENTS}) %}${EL}{% endfor %}`).elements?.calls).toHaveLength(MAX_STORE_ELEMENTS);
    expect(render(`{% for i in (1..${MAX_STORE_ELEMENTS + 1}) %}${EL}{% endfor %}`).error).toMatchObject({ kind: "limit", code: "too_many_elements" });
  });

  it("writes the cleaned attributes as React names them", () => {
    const { output } = clean(
      `<section class="a" style="color: red; --x: url('https://a.b/;c.png')" data-a="&quot;1&quot;" onclick="x()">${EL}<ol start="3" reversed><li>1</li></ol><svg viewBox="0 0 2 2" stroke-width="2"><path d="M0 0" /></svg><img src="https://a.b/c.png" srcset="https://a.b/c.png 2x" alt=""></section>`,
    );
    const html = renderToStaticMarkup(<>{drawCodePieces(output.tree!, "n1", context())}</>);
    expect(html).toContain('<section class="a" style="color:red;--x:url(&#x27;https://a.b/;c.png&#x27;)" data-a="&quot;1&quot;">');
    expect(html).toContain('<ol start="3" reversed=""><li>1</li></ol><svg viewBox="0 0 2 2" stroke-width="2"><path d="M0 0"></path></svg>');
    expect(html).toContain('srcSet="https://a.b/c.png 2x"');
    expect(html).not.toContain("onclick");
  });
});

describe("the editor's previews", () => {
  const env = {
    locale: "en" as const,
    pageType: "page" as const,
    storeId: "s1",
    store: { name: "Glow", url: "https://glow.tallaby.com", logoUrl: null },
    currency: "EGP",
    catalog: { products: {}, categories: [] },
    imageUrl: (path: string) => path,
  };
  const preview = (source: string, settings: Record<string, unknown> = SETTINGS) => renderCodePreview({ nodeId: "n1", file: source + SCHEMA, settings, blocks: [], ...env });

  it("gives the same tree, drawn still with the canvas's own context", () => {
    const { tree, issues } = preview(`<div>{% store_element 'form', form: section.settings.form %}{% store_element 'video', url: section.settings.video %}{% store_element 'countdown' %}</div>`);
    expect(issues).toEqual([]);
    const html = renderToStaticMarkup(<>{drawCodePieces(tree!, "n1", context({ mode: "edit", renderForm: undefined, codeSections: undefined }))}</>);
    expect(html).toContain('type="email"');
    expect(html).toContain("disabled");
    expect(html).toContain("https://i.ytimg.com/vi/abcdefghijk/hqdefault.jpg");
    expect(html).not.toContain("<iframe");
    // No date yet: zeros, never a hole. And no node ids: a click selects the code.
    expect(html).toContain('data-countdown-value="days"');
    expect(html).not.toContain("data-node-id");
  });

  it("says where an element can't stand", () => {
    expect(preview(`<p>{% store_element 'form', form: section.settings.form %}</p>`)).toMatchObject({ issues: [{ code: "element_place", params: { tag: "p" } }], html: "<p></p>" });
    expect(preview(`{% for i in (1..50) %}{% store_element 'countdown' %}{% endfor %}`).issues).toMatchObject([{ code: "render_limit", params: { reason: "elements", max: MAX_STORE_ELEMENTS } }]);
  });

  it("writes one plain warning on the storefront", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(draw(`<p>a{% store_element 'form', form: section.settings.form %}</p>`)).toBe('<div data-node-id="n1" class="code-node"><p>a</p></div>');
    expect(warn).toHaveBeenCalledWith("[code-section] store elements left out store=s1 node=n1 reason=element_place");
    warn.mockRestore();
  });
});
