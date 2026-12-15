import { renderToString } from "react-dom/server";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import type { ComponentNode } from "@workspace/store-sections";
import { EditorAdapterProvider } from "../adapter.client";
import type { EditorAdapter } from "../adapter.types";
import { codeNodeFromFile } from "@workspace/store-sections/code-server";
import ar from "../messages/ar.json";
import en from "../messages/en.json";
import { CodeSectionEntry } from "../panels/add/code-section-entry.client";
import { CodeNodeInspector, LiquidSectionInspector } from "./code-inspector.client";
import { CodePreviewValueProvider, renderCanvasCodeNode } from "./code-preview.client";
import { codePreviewInput, createCodePreviewRunner, createCodePreviewStore, previewKey } from "./code-preview.lib";

const CAPABILITIES = {
  pages: true,
  templates: true,
  forms: true,
  explore: true,
  mediaLibrary: true,
  revisions: true,
  unpublish: true,
  preview: true,
  industrySwitcher: false,
  designSystem: true,
  publishLabel: "site",
} as const;

const preview = vi.fn();
const withCode = { capabilities: CAPABILITIES, code: { preview } } as unknown as EditorAdapter;
const withoutCode = { capabilities: CAPABILITIES } as unknown as EditorAdapter;

function render(adapter: EditorAdapter, node: ReactNode): string {
  return renderToString(
    <NextIntlClientProvider locale="en" messages={en} timeZone="Africa/Cairo">
      <EditorAdapterProvider adapter={adapter}>{node}</EditorAdapterProvider>
    </NextIntlClientProvider>,
  );
}

const ALL_TYPES_SCHEMA = {
  name: "All",
  settings: [
    { type: "header", content: "Heading row" },
    { type: "paragraph", content: "Help row" },
    { type: "text", id: "f_text", label: "L text", default: "Hello" },
    { type: "textarea", id: "f_textarea", label: "L textarea" },
    { type: "inline_richtext", id: "f_inline", label: "L inline" },
    { type: "richtext", id: "f_rich", label: "L rich" },
    { type: "number", id: "f_number", label: "L number", min: 1, max: 9 },
    { type: "range", id: "f_range", label: "L range", min: 0, max: 40, step: 2, unit: "px", default: 12 },
    { type: "checkbox", id: "f_check", label: "L check" },
    { type: "select", id: "f_select", label: "L select", options: [{ value: "a", label: "Opt A" }, { value: "b", label: "Opt B" }] },
    { type: "radio", id: "f_radio", label: "L radio", options: [{ value: "x", label: "Opt X" }] },
    { type: "text_alignment", id: "f_align", label: "L align" },
    { type: "color", id: "f_color", label: "L color", default: "#112233" },
    { type: "color_background", id: "f_bg", label: "L bg" },
    { type: "image_picker", id: "f_image", label: "L image" },
    { type: "url", id: "f_url", label: "L url" },
    { type: "video_url", id: "f_video", label: "L video" },
    { type: "product", id: "f_product", label: "L product" },
    { type: "product_list", id: "f_products", label: "L products", limit: 4 },
    { type: "collection", id: "f_collection", label: "L collection" },
    { type: "collection_list", id: "f_collections", label: "L collections" },
    { type: "article_list", id: "f_articles", label: "L articles" },
    { type: "form", id: "f_form", label: "L form" },
    { type: "datetime", id: "f_date", label: "L date" },
  ],
  blocks: [{ type: "item", name: "Item", settings: [{ type: "text", id: "label", label: "Item text" }] }],
  max_blocks: 3,
};

const codeNode = (props: Record<string, unknown> = {}): ComponentNode =>
  ({
    id: "n1",
    type: "code",
    props: {
      apiVersion: 1,
      name: "My code",
      source: "<p class=\"secret-source\">{{ section.settings.f_text }}</p>",
      schema: ALL_TYPES_SCHEMA,
      settings: { f_text: { ar: "مرحبا", en: "Hi there" } },
      blocks: [
        { id: "b1", type: "item", settings: { label: { ar: "أ", en: "A" } } },
        { id: "b2", type: "item", settings: {} },
      ],
      ...props,
    },
    children: [],
  }) as ComponentNode;

const catalog = {
  products: [{ id: "p1", title: { ar: "منتج", en: "Shirt" } }],
  categories: [
    { id: "c1", name: { ar: "قسم", en: "Shirts" }, productCount: 2, parentId: null, childCount: 1 },
    { id: "c2", name: { ar: "بولو", en: "Polo" }, productCount: 2, parentId: "c1", childCount: 1 },
    { id: "c3", name: { ar: "كم طويل", en: "Long sleeve" }, productCount: 2, parentId: "c2", childCount: 0 },
  ],
  forms: [],
} as never;

describe("Add › Code section", () => {
  it("is hidden when the host has no code preview", () => {
    expect(render(withoutCode, <CodeSectionEntry onAdd={() => {}} />)).toBe("");
  });

  it("shows when the host previews code", () => {
    const html = render(withCode, <CodeSectionEntry onAdd={() => {}} />);
    expect(html).toContain(en.storeEditor.code.add.label);
    expect(html).toContain('data-palette-entry="code-section"');
  });
});

describe("code node inspector", () => {
  const inspector = (props: Partial<Parameters<typeof CodeNodeInspector>[0]> = {}) =>
    render(
      withCode,
      <CodeNodeInspector
        node={codeNode()}
        onEdit={() => {}}
        locale="en"
        defaultLocale="en"
        uiLocale="en"
        catalog={catalog}
        storeId="s1"
        readOnly={false}
        {...props}
      />,
    );

  it("renders a field per schema setting type", () => {
    const html = inspector();
    for (const def of ALL_TYPES_SCHEMA.settings) {
      if ("label" in def) expect(html, def.type).toContain(`>${def.label}<`);
      if ("id" in def) expect(html, def.type).toContain(`id="n1-s-${def.id}"`);
    }
    expect(html).toContain("Heading row");
    expect(html).toContain("Help row");
    // Text shows the current language; the range shows its value and unit; choices and pickers are drawn.
    expect(html).toContain('value="Hi there"');
    expect(html).toContain('type="range"');
    expect(html).toContain("12<!-- -->px");
    expect(html).toContain("Opt A");
    expect(html).toContain(">Center<");
    expect(html).toContain('type="color"');
    expect(html).toContain("Shirt");
    expect(html).toContain("Shirts");
  });

  it("shows where a list's records come from, with only that source's choices", () => {
    const list = en.storeEditor.code.content.list;
    const settings = (f_products: unknown, f_collections: unknown = []) => inspector({ node: codeNode({ settings: { f_products, f_collections } }) });
    // Picked by hand, as every list was before sources.
    const picked = settings(["p1"]);
    expect(picked).toContain(`<option value="picked" selected="">${list.picked}</option>`);
    expect(picked).not.toContain('id="n1-s-f_products-limit"');
    const best = settings({ source: "best-sellers", limit: 4, offset: 1 });
    expect(best).toContain(`<option value="best-sellers" selected="">${list.products["best-sellers"]}</option>`);
    expect(best).toMatch(/id="n1-s-f_products-limit"[^>]*max="4"[^>]*value="4"/);
    expect(best).not.toContain('id="n1-s-f_products-category"');
    expect(settings({ source: "category", category: "c1", limit: 4 })).toContain('id="n1-s-f_products-category"');
    expect(settings({ source: "category", limit: 4 })).toContain('id="n1-s-f_products-category_index"');
    const children = settings([], { source: "children", limit: 4 }).split('id="n1-s-f_collections-parent"')[1]?.split("</select>")[0] ?? "";
    // Any category that holds others can be the parent, by its full path (F-125).
    expect(children).toContain('<option value="c1">Shirts<');
    expect(children).toContain('<option value="c2">Shirts › Polo<');
    expect(children).not.toContain('<option value="c3">');
  });

  it("lists the blocks with add, reorder and remove controls", () => {
    const html = inspector();
    expect(html).toContain(en.storeEditor.code.blocks.title);
    expect(html).toContain("2<!-- -->/<!-- -->3");
    expect(html).toContain("Drag &amp; Drop to reorder Item 1");
    expect(html).toContain("Remove Item");
    expect(html).toContain("Add Item");
  });

  it("shows the name field and both tabs, with Content first", () => {
    const html = inspector();
    expect(html).toContain('value="My code"');
    expect(html).toMatch(/aria-selected="true"[^>]*>.*?Content/);
    expect(html).toContain(">Code<");
  });

  it("locks non-text settings and blocks while translating", () => {
    const html = inspector({ locale: "ar", defaultLocale: "en" });
    expect(html).toContain('value="مرحبا"');
    expect(html).toMatch(/<fieldset disabled=""[^>]*>.*?id="n1-s-f_color"/s);
  });

  describe("groups and blocks (F-147c)", () => {
    const GROUPED = {
      name: "Grouped",
      settings: [
        { type: "text", id: "g_title", label: "L title" },
        { type: "header", content: "Layout" },
        { type: "select", id: "g_layout", label: "L layout", options: [{ value: "a", label: "Opt A" }] },
        { type: "header", content: "Section style" },
        { type: "range", id: "g_space", label: "L space", min: 0, max: 10 },
      ],
      blocks: [{ type: "item", name: "Item", settings: [{ type: "text", id: "label", label: "Item text" }] }],
      max_blocks: 3,
    };
    const later = (html: string, title: string) => html.match(new RegExp(`<button[^>]*aria-expanded="(true|false)"[^>]*>(?:(?!</button>).)*${title}`, "s"))?.[1];

    it("shows the first group open and folds the later ones", () => {
      const html = inspector({ node: codeNode({ schema: GROUPED, settings: {} }) });
      expect(html).toContain('id="n1-s-g_title"');
      expect(later(html, "Layout")).toBe("false");
      expect(later(html, "Section style")).toBe("false");
      expect(html).not.toContain('id="n1-s-g_layout"');
      expect(html).not.toContain('id="n1-s-g_space"');
    });

    it("folds the display options under More options when the schema has no headers", () => {
      const schema = { ...GROUPED, settings: GROUPED.settings.filter((s) => s.type !== "header") };
      const html = inspector({ node: codeNode({ schema, settings: {} }) });
      expect(html).toContain('id="n1-s-g_title"');
      expect(later(html, en.storeEditor.code.content.moreOptions)).toBe("false");
      expect(html).not.toContain('id="n1-s-g_layout"');
    });

    it("opens the group of the setting clicked on the page", () => {
      const html = render(
        withCode,
        <LiquidSectionInspector
          node={codeNode({ schema: GROUPED, settings: {} })}
          onEdit={() => {}}
          codeEditing={false}
          locale="en"
          defaultLocale="en"
          uiLocale="en"
          catalog={catalog}
          storeId="s1"
          readOnly={false}
          focusSetting="g_space"
        />,
      );
      expect(later(html, "Section style")).toBe("true");
      expect(html).toContain('id="n1-s-g_space"');
      expect(later(html, "Layout")).toBe("false");
    });

    it("shows a message and a main Add button while there are no blocks", () => {
      const html = inspector({ node: codeNode({ schema: GROUPED, settings: {}, blocks: [] }) });
      expect(html).toContain(en.storeEditor.code.blocks.empty);
      expect(html.match(/Add Item/g)).toHaveLength(1);
      // With blocks, the message goes and Add stays.
      expect(inspector()).not.toContain(en.storeEditor.code.blocks.empty);
      expect(inspector()).toContain("Add Item");
    });

    it("titles a block row with its first text, else the block's name", () => {
      const html = inspector();
      // b1 has the text "A"; b2 has none.
      expect(html).toMatch(/truncate">A<!-- --> <span[^>]*>#<!-- -->1/);
      expect(html).toMatch(/truncate">Item<!-- --> <span[^>]*>#<!-- -->2/);
    });

    it("shows the text being typed on the page in its field (F-147h)", () => {
      const html = render(
        withCode,
        <LiquidSectionInspector
          node={codeNode({ schema: GROUPED, settings: { g_title: { ar: "قديم", en: "Old" } } })}
          onEdit={() => {}}
          codeEditing={false}
          locale="en"
          defaultLocale="en"
          uiLocale="en"
          catalog={catalog}
          storeId="s1"
          readOnly={false}
          focusSetting="g_title"
          inlineDraft={{ mark: "g_title", text: "Typed now" }}
        />,
      );
      expect(html).toMatch(/id="n1-s-g_title"[^>]*value="Typed now"/);
      expect(html).not.toContain('value="Old"');
    });
  });
});

describe("canvas code node", () => {
  // The server render reads the store's initial state, so each case starts with its entries.
  const draw = (entries: (node: ComponentNode) => Parameters<typeof createCodePreviewStore>[0] = () => ({})) => {
    const node = codeNode();
    const store = createCodePreviewStore(entries(node));
    const target = { locale: "en" as const, pageId: "home" };
    const runner = createCodePreviewRunner({ preview: () => new Promise<never>(() => {}), store });
    return render(
      withCode,
      <CodePreviewValueProvider value={{ runner, store, target }}>{renderCanvasCodeNode(node, {} as never, undefined)}</CodePreviewValueProvider>,
    );
  };

  it("draws only the host's html and css", () => {
    const html = draw((node) => ({
        entries: { n1: { key: previewKey(codePreviewInput(node, { locale: "en", pageId: "home" })), status: "ready", html: "<p>From server</p>", css: '[data-node-id="n1"] p{color:red}', issues: [] } },
      }));
    expect(html).toContain('<div data-node-id="n1" data-node-type="code" class="code-node"><p>From server</p></div>');
    expect(html).toContain("<style data-code-node-css=\"n1\">[data-node-id=\"n1\"] p{color:red}</style>");
    // Nothing of the stored source reaches the frame.
    expect(html).not.toContain("secret-source");
    expect(html).not.toContain("section.settings");
  });

  it("draws store elements in their place, still, as the canvas draws the Drag & Drop ones", () => {
    const form = { id: "f1", submitLabel: "Send", successMessage: "", fields: [{ key: "email", type: "email", label: "Email", required: true }] };
    const ctx = { mode: "edit", locale: "en", dir: "ltr", forms: { f1: form }, catalog: { products: {}, categories: [] }, imageUrl: (src: string) => src } as never;
    const tree = [{ tag: "div", props: { className: "join" }, kids: [{ tag: "h2", props: {}, html: "Join <b>us</b>" }, { element: { type: "form" as const, args: { form: "f1", class: "join__form" } } }] }];
    const store = createCodePreviewStore({ entries: { n1: { key: "x", status: "ready", html: '<div class="join"><h2>Join <b>us</b></h2></div>', tree, css: "", issues: [] } } });
    const runner = createCodePreviewRunner({ preview: () => new Promise<never>(() => {}), store });
    const html = render(withCode, <CodePreviewValueProvider value={{ runner, store, target: { locale: "en" } }}>{renderCanvasCodeNode(codeNode(), ctx, undefined)}</CodePreviewValueProvider>);
    expect(html).toContain('<div data-node-id="n1" data-node-type="code" class="code-node"><div class="join"><h2>Join <b>us</b></h2><div data-node-type="storeForm" class="flex min-w-0 flex-col gap-4 join__form">');
    expect(html).toMatch(/<input[^>]*disabled=""[^>]*type="email"/);
    // A click anywhere in it selects the code.
    expect(html.match(/data-node-id=/g)).toHaveLength(1);
  });

  it("shows the placeholder while loading and the first issue on an error", () => {
    expect(draw()).toContain(en.storeEditor.code.canvas.loading);
    const failed = draw(() => ({ entries: { n1: { key: "x", status: "error", html: "", css: "", issues: [{ code: "liquid", message: "Unknown tag", line: 3 }] } } }));
    expect(failed).toContain('role="alert"');
    // An unknown code: a generic line, then the host's English message.
    expect(failed).toContain(`Line 3: ${en.storeEditor.code.issueUnknown.replace("'", "&#x27;")} Unknown tag`);
    expect(failed).not.toContain("secret-source");
  });

  it("shows a <script> issue in Arabic in the Arabic editor", () => {
    const issue = codeNodeFromFile("<p>x</p>\n<script>alert(1)</script>").issues.find((i) => i.code === "blocked_script")!;
    const node = codeNode();
    const store = createCodePreviewStore({ entries: { n1: { key: "x", status: "error", html: "", css: "", issues: [{ ...issue, line: 2 }] } } });
    const runner = createCodePreviewRunner({ preview: () => new Promise<never>(() => {}), store });
    const html = renderToString(
      <NextIntlClientProvider locale="ar" messages={ar} timeZone="Africa/Cairo">
        <EditorAdapterProvider adapter={withCode}>
          <CodePreviewValueProvider value={{ runner, store, target: { locale: "ar", pageId: "home" } }}>{renderCanvasCodeNode(node, {} as never, undefined)}</CodePreviewValueProvider>
        </EditorAdapterProvider>
      </NextIntlClientProvider>,
    );
    expect(html).toContain("السطر 2: وسوم &lt;script&gt; غير مسموحة.");
    expect(html).not.toContain(issue.message);
  });
});
