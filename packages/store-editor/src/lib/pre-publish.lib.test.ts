import { describe, expect, it, vi } from "vitest";
import { CODE_TEMPLATES, type ComponentNode, type SectionInstance, type SiteLocale } from "@workspace/store-sections";
import { LIQUID_LIBRARY, libraryEntryInstance } from "@workspace/store-sections/liquid-library";
import { createEditorStore, type EditorPage } from "../state/editor.store";
import {
  PRE_PUBLISH_SHOWN,
  capIssues,
  hasPlaceholderText,
  needsReview,
  pairedButtonId,
  prePublishIssues,
  requestPublish,
  selectIssue,
  type PrePublishIssue,
} from "./pre-publish.lib";

type Def = Record<string, unknown> & { type: string; id?: string };
const bi = (ar: string, en: string) => ({ ar, en });

function liquid(id: string, opts: { settings?: Def[]; values?: Record<string, unknown>; blocks?: { type: string; settings: Def[] }[]; items?: { id: string; type: string; settings: Record<string, unknown> }[]; source?: string; name?: string } = {}): SectionInstance {
  return {
    id,
    sectionId: "custom-section",
    version: 1,
    props: {},
    componentTree: [
      {
        id: `section-${id}`,
        type: "section",
        props: {},
        children: [
          {
            id: `code-${id}`,
            type: "code",
            props: {
              apiVersion: 1,
              source: opts.source ?? "<div>{{ section.settings.heading }}</div>",
              css: "",
              schema: {
                name: bi("قسم", opts.name ?? "Promo"),
                settings: opts.settings ?? [],
                blocks: (opts.blocks ?? []).map((b) => ({ type: b.type, name: b.type, settings: b.settings })),
              },
              settings: opts.values ?? {},
              blocks: opts.items ?? [],
            },
            children: [],
          },
        ],
      },
    ],
  } as SectionInstance;
}

const node = (id: string, type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = []): ComponentNode => ({ id, type, props, children }) as ComponentNode;
const tree = (id: string, children: ComponentNode[]): SectionInstance =>
  ({ id, sectionId: "custom-section", version: 1, props: {}, componentTree: [node(`${id}-root`, "section", {}, children)] }) as SectionInstance;

const page = (id: string, sections: SectionInstance[]): EditorPage => ({ id, slug: id, isHome: id === "home", name: { ar: id, en: id }, seo: {}, showInNav: true, content: { sections }, version: 1 });

function issuesOf(sections: SectionInstance[], opts: { locales?: SiteLocale[]; header?: SectionInstance | null; footer?: SectionInstance | null; pages?: EditorPage[] } = {}) {
  return prePublishIssues({
    pages: opts.pages ?? [page("home", sections)],
    header: opts.header ?? null,
    footer: opts.footer ?? null,
    defaultLocale: "ar",
    locales: opts.locales ?? ["ar"],
    uiLocale: "en",
  });
}

const TEXT = (id: string, value?: { ar: string; en: string }): Def => ({ type: "text", id, label: bi("نص", "Text"), ...(value && { default: value }) });
const URL = (id: string, def?: string, label = bi("رابط الزر", "Button link")): Def => ({ type: "url", id, label, ...(def && { default: def }) });
const IMAGE = (id = "image", label = bi("الصورة", "Image")): Def => ({ type: "image_picker", id, label });

describe("pairedButtonId: the kit's button ↔ link naming", () => {
  it("pairs link/button, numbered and prefixed links", () => {
    expect(pairedButtonId("link")).toBe("button");
    expect(pairedButtonId("link2")).toBe("button2");
    expect(pairedButtonId("link_2")).toBe("button_2");
    expect(pairedButtonId("strip_link")).toBe("strip_button");
    expect(pairedButtonId("map_link")).toBe("map_button");
    expect(pairedButtonId("url")).toBeNull();
  });
});

describe("prePublishIssues: button with no link", () => {
  it("flags a typed button text whose link is empty, focusing the link", () => {
    const section = liquid("s1", { settings: [TEXT("button", bi("", "")), URL("link")], values: { button: bi("اطلب الآن", "Order now") } });
    const [issue] = issuesOf([section]);
    expect(issue).toMatchObject({ kind: "buttonNoLink", severity: "problem", pageId: "home", ref: { target: "page", sectionId: "s1" }, focusSetting: "link", sectionName: "Promo" });
  });

  it("flags a cleared default link even when the text is the default", () => {
    const section = liquid("s1", { settings: [TEXT("button", bi("تسوّق", "Shop")), URL("link", "/products")], values: { link: "" } });
    expect(issuesOf([section]).map((i) => i.kind)).toEqual(["buttonNoLink"]);
  });

  it("keeps a 'hidden until set' button quiet (default text, no default link), an empty button, and a set link", () => {
    const hidden = liquid("a", { settings: [TEXT("button", bi("عرض الكل", "View all")), URL("link")] });
    const noText = liquid("b", { settings: [TEXT("button", bi("", "")), URL("link")] });
    const linked = liquid("c", { settings: [TEXT("button", bi("", "")), URL("link")], values: { button: bi("اطلب", "Order"), link: "/products" } });
    expect(issuesOf([hidden, noText, linked])).toEqual([]);
  });

  it("skips a link whose label says empty means something", () => {
    const section = liquid("s1", { settings: [TEXT("button"), URL("link", undefined, bi("رابط الزر (فارغ = حساب المتجر)", "Button link (empty = the store's account)"))], values: { button: bi("تابعنا", "Follow") } });
    expect(issuesOf([section])).toEqual([]);
  });

  it("checks each block with its own mark", () => {
    const section = liquid("s1", {
      blocks: [{ type: "slide", settings: [TEXT("heading"), TEXT("button2"), URL("link2")] }],
      items: [{ id: "b1", type: "slide", settings: { heading: bi("عرض", "Sale"), button2: bi("قصتنا", "Our story") } }],
    });
    expect(issuesOf([section])).toEqual([expect.objectContaining({ kind: "buttonNoLink", focusSetting: "b1.link2" })]);
  });

  it("flags a tree button with a label and no link, not one with a link", () => {
    const section = tree("t", [node("btn", "button", { label: "اشترِ", href: "" }), node("ok", "button", { label: "اشترِ", href: "/products" })]);
    expect(issuesOf([section])).toEqual([expect.objectContaining({ kind: "buttonNoLink", nodeId: "btn", ref: { target: "page", sectionId: "t" } })]);
  });
});

describe("prePublishIssues: unsafe links", () => {
  it("flags a Liquid url that isn't a web address or store path", () => {
    const section = liquid("s1", { settings: [TEXT("button"), URL("link")], values: { button: bi("اطلب", "Order"), link: "javascript:alert(1)" } });
    expect(issuesOf([section])).toEqual([expect.objectContaining({ kind: "unsafeLink", focusSetting: "link" })]);
    const relative = liquid("s2", { settings: [URL("link")], values: { link: "www.example.com" } });
    expect(issuesOf([relative]).map((i) => i.kind)).toEqual(["unsafeLink"]);
  });

  it("accepts store paths and https links, and phone links in tree buttons", () => {
    const ok = liquid("s1", { settings: [URL("link"), URL("strip_link")], values: { link: "/products?category=1", strip_link: "https://wa.me/201000000000" } });
    const phone = tree("t", [node("btn", "button", { label: "اتصل", href: "tel:+201000000000" })]);
    expect(issuesOf([ok, phone])).toEqual([]);
  });
});

describe("prePublishIssues: missing photos", () => {
  it("flags a block photo missing while its siblings have one", () => {
    const section = liquid("g", {
      blocks: [{ type: "tile", settings: [IMAGE(), TEXT("caption")] }],
      items: [
        { id: "t1", type: "tile", settings: { image: "https://cdn/x.webp", caption: bi("أ", "A") } },
        { id: "t2", type: "tile", settings: { caption: bi("ب", "B") } },
      ],
    });
    expect(issuesOf([section])).toEqual([expect.objectContaining({ kind: "missingPhoto", focusSetting: "t2.image" })]);
  });

  it("flags a photo-only block without a photo", () => {
    const section = liquid("g", { blocks: [{ type: "photo", settings: [IMAGE()] }], items: [{ id: "p1", type: "photo", settings: {} }] });
    expect(issuesOf([section]).map((i) => i.kind)).toEqual(["missingPhoto"]);
  });

  it("never flags optional photos: section photos, labelled-optional ones, or chips whose siblings have none", () => {
    const sectionPhoto = liquid("a", { settings: [IMAGE(), TEXT("heading", bi("عنوان", "Heading"))] });
    const optional = liquid("b", { blocks: [{ type: "photo", settings: [IMAGE("image", bi("صورة (اختيارية)", "Photo (optional)"))] }], items: [{ id: "p1", type: "photo", settings: {} }] });
    const chips = liquid("c", {
      blocks: [{ type: "chip", settings: [TEXT("label"), IMAGE()] }],
      items: [{ id: "c1", type: "chip", settings: { label: bi("جديد", "New") } }],
    });
    expect(issuesOf([sectionPhoto, optional, chips])).toEqual([]);
  });

  it("flags an empty tree image but not a data-bound one", () => {
    const section = tree("t", [node("img", "image", { src: "", alt: "" }), node("bound", "image", { bind: "image", src: "" })]);
    expect(issuesOf([section])).toEqual([expect.objectContaining({ kind: "missingPhoto", nodeId: "img" })]);
  });
});

describe("prePublishIssues: demo text", () => {
  it("knows the markers the kit and the elements use, and nothing else", () => {
    expect(hasPlaceholderText("اكتب هنا ما يميز المنتج في سطرين")).toBe(true);
    expect(hasPlaceholderText("Lorem ipsum dolor")).toBe(true);
    expect(hasPlaceholderText("هذا نص تجريبي")).toBe(true);
    expect(hasPlaceholderText("Write a short text here that explains your idea to customers.")).toBe(true);
    expect(hasPlaceholderText("تسوّق حسب القسم")).toBe(false);
    expect(hasPlaceholderText("Shop by category")).toBe(false);
  });

  it("flags a Liquid text with a marker in any store language (rich text included)", () => {
    const section = liquid("s1", { settings: [{ type: "richtext", id: "text", label: bi("النص", "Text") }], values: { text: bi("<p>مرحبا</p>", "<p>Lorem ipsum</p>") } });
    expect(issuesOf([section], { locales: ["ar", "en"] })).toEqual([expect.objectContaining({ kind: "placeholderText", focusSetting: "text" })]);
  });

  it("flags a tree element still holding its placeholder, and real demo copy is left alone", () => {
    const section = tree("t", [node("p", "paragraph", { text: "اكتب هنا نصًا يشرح فكرتك للعملاء.", translations: { en: { text: "Write a short text here that explains your idea to customers." } } }), node("h", "heading", { text: "مجموعة الصيف" })]);
    expect(issuesOf([section]).filter((i) => i.severity === "problem")).toEqual([expect.objectContaining({ kind: "placeholderText", nodeId: "p" })]);
  });
});

describe("prePublishIssues: tips", () => {
  it("counts photos with no description where the schema has an alt setting (one tip per section)", () => {
    const section = liquid("s1", {
      settings: [IMAGE(), TEXT("image_alt"), IMAGE("image_2"), TEXT("image_2_alt"), IMAGE("logo")],
      values: { image: "https://cdn/a.webp", image_2: "https://cdn/b.webp", logo: "https://cdn/c.webp" },
    });
    const [tip] = issuesOf([section]);
    expect(tip).toMatchObject({ kind: "missingAlt", severity: "tip", count: 2, focusSetting: "image_alt" });
    expect(needsReview([tip!])).toBe(false);
    const described = liquid("s2", { settings: [IMAGE(), TEXT("image_alt")], values: { image: "https://cdn/a.webp", image_alt: bi("كوب", "Mug") } });
    expect(issuesOf([described])).toEqual([]);
  });

  it("flags an empty list only when the section has nothing else to show", () => {
    const blocks = [{ type: "question", settings: [TEXT("q")] }];
    const empty = liquid("faq", { settings: [TEXT("heading", bi("", ""))], blocks });
    const withHeading = liquid("faq2", { settings: [TEXT("heading", bi("أسئلة", "Questions"))], blocks });
    const storeDetails = liquid("contact", { blocks, source: "<a href='{{ shop.whatsapp_url }}'>wa</a>" });
    expect(issuesOf([empty, withHeading, storeDetails])).toEqual([expect.objectContaining({ kind: "emptyList", severity: "tip", ref: { target: "page", sectionId: "faq" } })]);
    expect(issuesOf([], { footer: empty })).toEqual([]);
    expect(issuesOf([tree("t", [node("acc", "accordion")])])).toEqual([expect.objectContaining({ kind: "emptyList", nodeId: "acc" })]);
  });

  it("sums untranslated texts into one tip per page, and only for a store with two languages", () => {
    const a = liquid("a", { settings: [TEXT("heading"), TEXT("line")], values: { heading: bi("أهلا", ""), line: bi("سطر", "") } });
    const b = tree("b", [node("h", "heading", { text: "عنوان" })]);
    const other = liquid("c", { settings: [TEXT("heading")], values: { heading: bi("مرحبا", "") } });
    const pages = [page("home", [a, b]), page("about", [other])];
    const tips = issuesOf([], { pages, locales: ["ar", "en"] });
    expect(tips).toEqual([
      expect.objectContaining({ kind: "missingTranslation", pageId: "home", count: 3, locale: "en", ref: { target: "page", sectionId: "a" }, focusSetting: "heading" }),
      expect.objectContaining({ kind: "missingTranslation", pageId: "about", count: 1 }),
    ]);
    expect(issuesOf([], { pages })).toEqual([]);
    const done = liquid("d", { settings: [TEXT("heading")], values: { heading: bi("أهلا", "Hi") } });
    expect(issuesOf([done], { locales: ["ar", "en"] })).toEqual([]);
  });

  it("reports the header and footer once, on every page, with their own translation tip", () => {
    const header = liquid("h", { settings: [TEXT("announcement")], values: { announcement: bi("شحن مجاني", "") } });
    const [tip] = issuesOf([], { header, locales: ["ar", "en"] });
    expect(tip).toMatchObject({ kind: "missingTranslation", pageId: null, ref: { target: "header" }, count: 1 });
  });
});

describe("prePublishIssues: order and cap", () => {
  it("lists problems before tips, in page order inside each kind", () => {
    const tip = liquid("tip", { settings: [IMAGE(), TEXT("image_alt")], values: { image: "https://cdn/a.webp" } });
    const p1 = liquid("p1", { settings: [TEXT("button"), URL("link")], values: { button: bi("اطلب", "Order") } });
    const p2 = liquid("p2", { settings: [TEXT("button"), URL("link")], values: { button: bi("اطلب", "Order") } });
    const kinds = issuesOf([tip, p1, p2]).map((i) => [i.kind, i.ref.target === "page" ? i.ref.sectionId : ""]);
    expect(kinds).toEqual([["buttonNoLink", "p1"], ["buttonNoLink", "p2"], ["missingAlt", "tip"]]);
  });

  it("shows at most 20 lines and counts the rest", () => {
    const many = Array.from({ length: 23 }, (_, i) => i);
    expect(capIssues(many)).toEqual({ shown: many.slice(0, PRE_PUBLISH_SHOWN), more: 3 });
    expect(capIssues([1, 2])).toEqual({ shown: [1, 2], more: 0 });
  });
});

describe("requestPublish", () => {
  const problem = { kind: "buttonNoLink", severity: "problem", pageId: "home", ref: { target: "page", sectionId: "s" }, sectionName: "S" } as PrePublishIssue;
  const tip = { ...problem, kind: "missingAlt", severity: "tip" } as PrePublishIssue;

  it("publishes straight away with no issues or only tips", () => {
    for (const issues of [[], [tip]]) {
      const publish = vi.fn();
      const review = vi.fn();
      requestPublish(issues, { publish, review });
      expect(publish).toHaveBeenCalledOnce();
      expect(review).not.toHaveBeenCalled();
    }
  });

  it("opens the review (problems and tips together) when something needs fixing", () => {
    const publish = vi.fn();
    const review = vi.fn();
    requestPublish([problem, tip], { publish, review });
    expect(publish).not.toHaveBeenCalled();
    expect(review).toHaveBeenCalledWith([problem, tip]);
  });
});

describe("selectIssue (Fix)", () => {
  const store = (pages: EditorPage[], header: SectionInstance | null = null) =>
    createEditorStore({ pages, header, footer: null, designSystem: { colors: {}, typography: {}, spacing: {} } as never, designVersion: 1, chromeVersion: 1, defaultLocale: "ar", industry: undefined });

  it("opens the page and selects the Liquid section with the setting to focus", () => {
    const section = liquid("s1", { settings: [TEXT("button"), URL("link")], values: { button: bi("اطلب", "Order") } });
    const s = store([page("home", []), page("about", [section])]);
    s.getState().setInspectorTab("style");
    const [issue] = issuesOf([], { pages: s.getState().pages });
    selectIssue(s, issue!);
    expect(s.getState().activePageId).toBe("about");
    expect(s.getState().selection).toEqual({ target: "page", sectionId: "s1", focusSetting: "link" });
    expect(s.getState().inspectorTab).toBe("content");
  });

  it("selects a tree element, and the header without changing the page", () => {
    const section = tree("t", [node("btn", "button", { label: "اشترِ", href: "" })]);
    const header = liquid("h", { settings: [TEXT("announcement_button"), URL("announcement_link")], values: { announcement_button: bi("تسوق", "Shop") } });
    const s = store([page("home", [section]), page("about", [])], header);
    s.getState().setActivePage("about");
    const issues = issuesOf([], { pages: s.getState().pages, header });
    selectIssue(s, issues.find((i) => i.ref.target === "header")!);
    expect(s.getState().activePageId).toBe("about");
    expect(s.getState().selection).toEqual({ target: "header", focusSetting: "announcement_link" });
    selectIssue(s, issues.find((i) => i.nodeId === "btn")!);
    expect(s.getState().activePageId).toBe("home");
    expect(s.getState().selection).toEqual({ target: "page", sectionId: "t", nodeId: "btn" });
  });
});

describe("no false alarms on Tallaby's own designs", () => {
  it("finds no problem in any code template", () => {
    const problems: string[] = [];
    for (const template of CODE_TEMPLATES) {
      const config = template.config();
      const pages = config.pages.map((p, i) => ({ ...page(`p${i}`, []), content: p.content }));
      const issues = prePublishIssues({ pages, header: config.header ?? null, footer: config.footer ?? null, defaultLocale: "ar", locales: ["ar", "en"], uiLocale: "en" });
      for (const issue of issues) if (issue.severity === "problem") problems.push(`${template.key}: ${issue.kind} in ${issue.sectionName}`);
    }
    expect(problems).toEqual([]);
  });

  it("finds a problem in a library entry only for starter copy that asks the seller to write", () => {
    const problems: string[] = [];
    for (const entry of LIQUID_LIBRARY) {
      const section = libraryEntryInstance(entry, { id: "x", defaultLocale: "ar" });
      for (const issue of issuesOf([section], { locales: ["ar", "en"] })) if (issue.severity === "problem") problems.push(`${entry.id}: ${issue.kind}`);
    }
    expect(problems).toEqual(["hero-product: placeholderText"]);
  });
});
