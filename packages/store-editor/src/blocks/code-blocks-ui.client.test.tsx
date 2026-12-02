import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ComponentProps, ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { SectionInstance } from "@workspace/store-sections";
import { EditorAdapterProvider } from "../adapter.client";
import type { CodeImportSection, EditorAdapter, SavedBlock } from "../adapter.types";
import { ConvertPageOffer } from "../code/code-inspector.client";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { createEditorStore } from "../state/editor.store";
import { PasteCodeEntry, PasteNewPage, SectionMoreMenu } from "./code-blocks-entries.client";
import { CodeBlocksProvider, CodeBlocksValueProvider, type CodeBlocksApi } from "./code-blocks.client";
import { MyBlocks } from "./my-blocks.client";
import { PasteInput, PasteResult } from "./paste-code-dialog.client";
import type { ConvertedPage } from "./paste-code.lib";

const CODE_NODE = { id: "n-code", type: "code", props: { name: "Offer" }, children: [] };
const section = { id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [{ id: "r", type: "section", props: {}, children: [CODE_NODE] }] } as unknown as SectionInstance;

const store = createEditorStore({
  pages: [{ id: "p1", slug: "", isHome: true, name: {}, seo: {}, showInNav: true, content: { sections: [section] }, version: 1 }],
  header: null,
  footer: null,
  designSystem: { colors: {}, typography: {}, spacing: {} },
  designVersion: 1,
  chromeVersion: 1,
  defaultLocale: "ar",
});

const render = (node: ReactNode, locale: "ar" | "en" = "en") =>
  renderToString(
    <NextIntlClientProvider locale={locale} messages={locale === "ar" ? ar : en} timeZone="Africa/Cairo">
      {node}
    </NextIntlClientProvider>,
  ).replace(/&#x27;/g, "'");

describe("where Paste code and My Blocks are offered", () => {
  const ENTRIES = (
    <>
      <PasteCodeEntry />
      <PasteNewPage disabled={false} />
      <SectionMoreMenu section={section} />
      <ConvertPageOffer nodeId="n-code" html="<!doctype html>" />
      <MyBlocks query="" onInsert={() => true} />
    </>
  );
  const entries = (adapter: Partial<EditorAdapter>, readOnly = false) =>
    render(
      <EditorAdapterProvider adapter={adapter as EditorAdapter}>
        <CodeBlocksProvider store={store} readOnly={readOnly}>
          {ENTRIES}
        </CodeBlocksProvider>
      </EditorAdapterProvider>,
    );
  const importHtml = vi.fn();
  const blocks = { list: vi.fn(), save: vi.fn(), rename: vi.fn(), remove: vi.fn() };

  it("nowhere while the switch is off: the editor renders nothing new", () => {
    expect(entries({})).toBe("");
    // Code sections alone (`code_sections` on, `code_blocks` off), as Admin's and today's editors.
    expect(entries({ code: { preview: vi.fn() } })).toBe("");
  });
  it("nowhere in a read-only store", () => {
    expect(entries({ code: { preview: vi.fn(), importHtml }, blocks }, true)).toBe("");
  });
  it("everywhere while it is on", () => {
    const html = entries({ code: { preview: vi.fn(), importHtml }, blocks });
    for (const text of [en.storeEditor.paste.entry.label, en.storeEditor.paste.entry.page, en.storeEditor.paste.convert.action, en.storeEditor.blocks.title]) expect(html).toContain(text);
    expect(html).toContain('aria-haspopup="menu"');
    // Nothing is converted or loaded by drawing the entries.
    expect(importHtml).not.toHaveBeenCalled();
  });
  it("offers no conversion for a code node that isn't a whole page section", () => {
    const api: CodeBlocksApi = { paste: vi.fn(), sectionOf: () => null, blocks: null };
    expect(render(<CodeBlocksValueProvider value={api}><ConvertPageOffer nodeId="x" html="" /></CodeBlocksValueProvider>)).toBe("");
  });
});

describe("My Blocks", () => {
  const block = (id: string, name: string, kind: SavedBlock["kind"] = "code"): SavedBlock => ({ id, name, kind, updatedAt: "", instance: section });
  const list = (status: "loading" | "ready" | "error", items: SavedBlock[], query: string) =>
    render(
      <CodeBlocksValueProvider value={{ paste: null, sectionOf: () => null, blocks: { state: { status, items }, load: vi.fn(), save: vi.fn(), rename: vi.fn(), remove: vi.fn() } }}>
        <MyBlocks query={query} onInsert={() => true} />
      </CodeBlocksValueProvider>,
    );
  it("shows the blocks that match the search, opened", () => {
    const html = list("ready", [block("1", "Size guide"), block("2", "FAQ", "tree")], "size");
    expect(html).toContain("Size guide");
    expect(html).not.toContain("FAQ");
    expect(html).toContain("Options for Size guide");
  });
  it("gives way when nothing matches, and starts closed", () => {
    expect(list("ready", [block("1", "Size guide")], "zzz")).toBe("");
    expect(list("ready", [block("1", "Size guide")], "")).not.toContain("Options for");
  });
});

describe("Paste code, the code step", () => {
  const input = (extra: Partial<ComponentProps<typeof PasteInput>> = {}, locale: "ar" | "en" = "en") =>
    render(<PasteInput html="" onHtml={vi.fn()} busy={false} error={null} onError={vi.fn()} onCheck={vi.fn()} storeName="Lamsa" siteLocale="ar" {...extra} />, locale);

  it("starts with an empty area, the prompt and nothing to convert yet", () => {
    const html = input();
    expect(html).toContain('accept=".html,.htm,.txt"');
    expect(html).toContain(en.storeEditor.paste.prompt.copy);
    expect(html).toMatch(/<button[^>]*disabled[^>]*>(?:(?!<\/button>).)*Convert code/);
  });
  it("is in Arabic for an Arabic seller", () => {
    const html = input({}, "ar");
    expect(html).toContain("حوّل الكود");
    expect(html).toContain("ChatGPT");
  });
  it("says it is working, and what is wrong", () => {
    expect(input({ busy: true, html: "<p>x</p>" })).toContain(en.storeEditor.paste.input.checking);
    const html = input({ error: en.storeEditor.paste.errors.react_code, html: "x" });
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-describedby="paste-code-error"');
    expect(html).toContain("This is React code");
  });
  it("asks ChatGPT for just the part, when it is for one", () => {
    // The text holds HTML tags, so it must not go through the message parser.
    expect(input({ part: "header" })).toContain("in a &lt;header&gt; tag");
    expect(input({ part: "card" }, "ar")).toContain(ar.storeEditor.paste.part.promptLabel);
  });
  it("never draws the pasted code as HTML", () => {
    const html = input({ html: "<img src=x onerror=alert(1)>" });
    expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;");
    expect(html).not.toContain("<img");
  });
});

describe("Paste code, the result step", () => {
  const part = (key: string, extra: Partial<CodeImportSection> = {}): CodeImportSection => ({
    key,
    name: `Part ${key}`,
    kind: "section",
    nodeId: `n-${key}`,
    props: {},
    issues: [],
    notes: [],
    uses: { storeProducts: false, buyProduct: false },
    preview: { html: "", css: "" },
    ...extra,
  });
  const view: ConvertedPage = {
    ok: true,
    title: "Glow",
    locale: "en",
    productIds: ["p1"],
    notes: [{ code: "scripts_removed", params: { count: 1 } }],
    sections: [
      part("s1", { kind: "header", name: "Header" }),
      part("s2", { uses: { storeProducts: true, buyProduct: true }, notes: [{ code: "form_removed", params: { count: 1 } }] }),
      part("s3", { issues: [{ code: "not_a_known_code", message: "Too big" }] }),
    ],
  };
  const product = { id: "p1", title: { ar: "سيروم", en: "Serum" }, image: null } as never;
  const result = (extra: Partial<ComponentProps<typeof PasteResult>> = {}) =>
    render(
      <PasteResult
        view={view}
        locale="en"
        ticks={new Set(["s2"])}
        onTick={vi.fn()}
        mode="insert"
        name=""
        onName={vi.fn()}
        products={[product]}
        options={{}}
        onOptions={vi.fn()}
        busy={false}
        adding={false}
        error={null}
        canAdd
        chosen={1}
        onBack={vi.fn()}
        onAdd={vi.fn()}
        renderPreview={(width) => <i>preview {width}</i>}
        {...extra}
      />,
    );
  const t = en.storeEditor.paste;

  it("lists the parts: the header with its reason, a bad one that can't be ticked", () => {
    const html = result();
    expect(html).toContain("Part s2");
    expect(html).toContain("Your store has a header on every page");
    expect(html).toContain("This section can't be added.");
    expect(html).toContain("Too big");
    const boxes = html.match(/<button[^>]*role="checkbox"[^>]*>/g) ?? [];
    expect(boxes.map((box) => [/data-state="([a-z]+)"/.exec(box)![1], box.includes("data-disabled")])).toEqual([
      ["unchecked", false],
      ["checked", false],
      ["unchecked", true],
    ]);
  });
  it("offers the product choices only with products in the store", () => {
    expect(result()).toContain(t.products.grid);
    expect(result()).toContain(">Serum<");
    const none = result({ products: [] });
    expect(none).not.toContain(t.products.grid);
    expect(none).not.toContain('id="paste-buy-product"');
  });
  it("groups the notes", () => {
    const html = result();
    expect(html).toContain(t.notes.fix);
    expect(html).toContain("We kept the form's text");
    expect(html).toContain(t.notes.done);
    expect(html).not.toContain(t.notes.look);
  });
  it("names the button by what it does", () => {
    expect(result()).toContain("Add section");
    expect(result({ chosen: 2 })).toContain("Add 2 sections");
    expect(result({ mode: "replace" })).toContain("Replace with 1 section");
    const page = result({ mode: "page", name: "Glow" });
    expect(page).toContain("Create page with 1 section");
    expect(page).toContain('value="Glow"');
    expect(result()).not.toContain("paste-page-name");
  });
  it("waits while updating, and says when nothing is chosen or it failed", () => {
    expect(result({ busy: true })).toContain(t.result.updating);
    expect(result({ chosen: 0, canAdd: false })).toContain(t.result.noneChosen);
    expect(result({ error: "No room" })).toMatch(/role="alert"[^]*No room/);
  });
  it("offers one part for the header, footer or product card, without page choices", () => {
    const header = { ...view, sections: [view.sections[0]!] };
    const html = result({ mode: "part", part: "header", view: header, ticks: new Set(["s1"]) });
    expect(html).toContain(t.part.found.header);
    expect(html).toContain(t.part.use.header);
    expect(html).not.toContain(t.result.header);
    const card = result({ mode: "part", part: "card", view: { ...view, locale: "ar", sections: [view.sections[1]!] } });
    expect(card).toContain(t.part.use.card);
    expect(card).not.toContain(t.products.grid);
    expect(card).not.toContain('id="paste-buy-product"');
    expect(card).not.toContain(t.result.writtenIn.ar);
  });
  it("says where to edit a page written in the other language", () => {
    expect(result()).not.toContain(t.result.writtenIn.en);
    expect(result({ locale: "ar" })).toContain(t.result.writtenIn.en);
  });
});
