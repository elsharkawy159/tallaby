/** Page parts as code: header, footer, contact details, questions, lists (ROADMAP F-121). */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { chromeHasThemeToggle, drawChrome, flushHeaderOnMobile, mobileMenuRows, CODE_PART_PROP, type ChromePart } from "../../config/header";
import { MOBILE_MENU_PROP } from "../../config/mobile-menu";
import type { ComponentNode, SectionInstance } from "../../config/schema";
import { resolveSectionForLocale } from "../../core/locale";
import { collectCatalogQueries } from "../../core/registry";
import type { RenderContext } from "../../core/types";
import { DESIGNS, instantiateDesign } from "../../designs";
import { ELEMENT_ICON_NAMES } from "../../elements/registry";
import { renderElementTree } from "../../elements/render";
import { storeSectionRegistry } from "../../sections";
import { codeNodeFromFile } from "../code-node.server";
import type { CodeNodeProps } from "../code-node";
import { sampleCatalog } from "../import/sample-store.test-lib";
import { joinSectionFile } from "../section-file";
import { iconShapes } from "./icons";
import { chromeToCode, treeToCode, type TreeToCodeResult } from "./index";
import { withContent } from "./interactive.test-lib";
import { drawCode, storeContext, type TestStore } from "./store.test-lib";

const LOCALES = ["ar", "en"] as const;

/** What a visitor reads, clicks and sees, in order. */
const content = (html: string) => ({
  text: html.replace(/<[^>]*>/g, " ").replaceAll("&#x27;", "'").replaceAll("&quot;", '"').replace(/\s+/g, " ").trim(),
  links: [...html.matchAll(/<a [^>]*?href="([^"]*)"/g)].map((m) => m[1]!.replace(/^\/en(?=\/|$)/, "") || "/"),
  images: [...html.matchAll(/<img [^>]*?src="([^"]*)"[^>]*?alt="([^"]*)"/g)].map((m) => `${m[1]} ${m[2]}`),
});
const propsOf = (result: TreeToCodeResult): CodeNodeProps => {
  if (!result.ok) throw new Error(result.blockers.join());
  const { source, css = "", schema, settings, blocks } = result.props;
  const saved = codeNodeFromFile(joinSectionFile({ source, css, schema }), { settings, blocks });
  expect(saved.issues).toEqual([]);
  return saved.props;
};
const draw = (tree: ComponentNode[] | undefined, instance: SectionInstance, ctx: RenderContext) =>
  renderToStaticMarkup(<>{renderElementTree(resolveSectionForLocale({ ...instance, componentTree: tree }, ctx.locale, "ar").componentTree, ctx)}</>);

const n = (type: string, props: Record<string, unknown> = {}, children: ComponentNode[] = [], id = `n-${type}-${Object.values(props).join("-").replace(/[^a-z0-9]+/gi, "").slice(0, 30)}`) => ({ id, type, props, children }) as ComponentNode;
const section = (children: ComponentNode[]): SectionInstance => ({ id: "s1", sectionId: "custom-section", version: 1, props: {}, componentTree: [n("section", { label: "Box" }, children, "root")] });
/** The section as the renderer draws it in a store, and as its code does. */
const both = (instance: SectionInstance, ctx: RenderContext) => ({
  seen: content(draw(instance.componentTree, instance, ctx)),
  code: content(drawCode(propsOf(treeToCode(instance, { defaultLocale: "ar" })), ctx).html),
});
const storeWith = (store: Partial<RenderContext["store"]>): RenderContext => {
  const ctx = storeContext("en", "bare");
  return { ...ctx, store: { ...ctx.store, ...store } };
};

const parts = DESIGNS.flatMap((design) => {
  const part: ChromePart | null = design.category === "headers" ? "header" : design.category === "footers" ? "footer" : null;
  return part ? [{ id: design.id, part, instance: withContent(instantiateDesign(design, { id: "s1", defaultLocale: "ar" })) }] : [];
});
const ON = { themeToggle: true, account: true, languageSwitcher: true };
const optionsOf = (store: TestStore) => ({ translated: store === "full", hasLogo: store === "full", appInstall: true });

describe("header and footer", () => {
  it("keep every text, link and picture of the drawn part, in a store with everything and in one with nothing", () => {
    expect(parts).toHaveLength(28);
    for (const { id, part, instance: plain } of parts) {
      const instance = { ...plain, props: { ...plain.props, ...ON } };
      for (const store of ["full", "bare"] as const) {
        const props = propsOf(chromeToCode(part, instance, { defaultLocale: "ar", ...optionsOf(store) }));
        for (const locale of LOCALES) {
          const ctx = storeContext(locale, store);
          const drawn = drawChrome(part === "header" ? flushHeaderOnMobile(instance) : instance, part, { ...optionsOf(store), locale, hideTallabyCredit: true })!;
          const seen = draw(drawn.componentTree, instance, { ...ctx, catalog: sampleCatalog(collectCatalogQueries([drawn], storeSectionRegistry), locale) });
          expect(content(drawCode(props, ctx).html), `${id} ${store} ${locale}`).toEqual(content(seen));
        }
      }
    }
  }, 120_000);

  it("follows the store when a logo is uploaded or removed later", () => {
    for (const { id, part, instance } of parts) {
      for (const [made, later] of [["bare", "full"], ["full", "bare"]] as const) {
        const props = propsOf(chromeToCode(part, instance, { defaultLocale: "ar", translated: false, hasLogo: made === "full" }));
        const { html } = drawCode(props, storeContext("ar", later));
        // What Drag & Drop shows in that store: the logo or, without one, the name (one footer is a wordmark and never has a logo).
        const drawn = drawChrome(part === "header" ? flushHeaderOnMobile(instance) : instance, part, { translated: false, hasLogo: later === "full", locale: "ar" })!;
        const seen = draw(drawn.componentTree, instance, { ...storeContext("ar", later), catalog: sampleCatalog(collectCatalogQueries([drawn], storeSectionRegistry), "ar") });
        const count = (text: string, what: string) => text.split(what).length - 1;
        expect(count(html, `src="https://cdn.example.com/logo.png"`), `${id} ${later}`).toBe(count(seen, `src="https://cdn.example.com/logo.png"`));
        expect(count(html, ">اسم متجرك<"), `${id} ${later}`).toBe(count(seen, ">اسم متجرك<"));
      }
    }
  }, 120_000);

  it("changes a menu link in the menu and the phone menu at once, and keeps the seller's phone menu", () => {
    const header = parts.find(({ id }) => id === "header-classic")!.instance;
    const props = propsOf(chromeToCode("header", header, { defaultLocale: "ar", translated: false, hasLogo: false }));
    const changed = { ...props, settings: { ...props.settings, menu_2: { ar: "كل الساعات", en: "All watches" }, menu_2_link: "/watches" } };
    const { links, text } = content(drawCode(changed, storeContext("en")).html);
    expect(links.filter((href) => href === "/watches")).toHaveLength(2);
    expect(text.split("All watches")).toHaveLength(3);
    expect(props.source).toContain('data-tl-action="toggle" data-tl-target="phone-menu"');
    expect(props.source).toContain("data-tl-cart-count");
  });

  it("keeps the seller's own names in the phone menu, in both languages", () => {
    const { instance: plain } = parts.find(({ id }) => id === "header-classic")!;
    const [, shop] = mobileMenuRows(plain, "ar");
    const header = { ...plain, props: { ...plain.props, [MOBILE_MENU_PROP]: { labels: { [shop!.id]: { ar: "كل شيء", en: "Everything" } } } } };
    const props = propsOf(chromeToCode("header", header, { defaultLocale: "ar", translated: false, hasLogo: false }));
    expect(content(drawCode(props, storeContext("ar")).html).text.split("كل شيء")).toHaveLength(2);
    expect(content(drawCode(props, storeContext("en")).html).text.split("Everything")).toHaveLength(2);
  });

  it("leaves the sections moved above the header out: they stay in the store's tree", () => {
    const { instance } = parts.find(({ id }) => id === "header-classic")!;
    const root = instance.componentTree![0]!;
    const bar = n("div", { pageSection: { id: "s-top" } }, [n("text", { text: "Moved bar" })]);
    const moved = { ...instance, componentTree: [{ ...root, children: [bar, ...root.children] }] };
    const options = { defaultLocale: "ar", translated: false, hasLogo: false } as const;
    expect(chromeToCode("header", moved, options)).toEqual(chromeToCode("header", instance, options));
  });

  it("draws the tools once (in the code, else after it), and the credit always after the code", () => {
    const { instance } = parts.find(({ id }) => id === "footer-classic")!;
    const footer = { ...instance, props: { ...instance.props, ...ON } };
    const props = propsOf(chromeToCode("footer", footer, { defaultLocale: "ar", ...optionsOf("full") }));
    const coded = (source: string): SectionInstance => ({
      ...footer,
      props: { ...footer.props, [CODE_PART_PROP]: true },
      componentTree: [n("section", {}, [n("code", { ...props, source }, [], "c1")], "root")],
    });
    const opts = { ...optionsOf("full"), locale: "ar" };
    const mine = coded(props.source);
    expect(drawChrome(mine, "footer", { ...opts, hideTallabyCredit: true })!.componentTree).toEqual(mine.componentTree);
    // Whatever the code says, the credit is a sibling of the code element: its CSS can't reach it.
    expect(props.source).not.toContain("tallaby.com");
    const around = drawChrome(mine, "footer", opts)!.componentTree![0]!.children;
    expect(around[0]!.type).toBe("code");
    expect(JSON.stringify(around.slice(1))).toContain("https://www.tallaby.com");
    expect(chromeHasThemeToggle({ ...mine, props: { [CODE_PART_PROP]: true } }, null)).toBe(true);
    // The seller took one out of the code.
    const without = coded(props.source.replace(/\{% store_element 'theme_switch'[^%]*%\}/, ""));
    const types = JSON.stringify(drawChrome(without, "footer", opts)!.componentTree);
    expect(types).toContain('"themeToggle"');
    expect(types).not.toContain('"languageSwitcher","props":{},"children"');
    // A code header before this draws as it did.
    expect(chromeHasThemeToggle({ ...without, props: { [CODE_PART_PROP]: true, themeToggle: true } }, null)).toBe(false);
  });

});

describe("contact details", () => {
  const phone = n("hFlex", {}, [n("icon", { name: "phone" }), n("text", { text: "٠١٠٠ ١٢٣ ٤٥٦٧", translations: { en: { text: "+20 100 123 4567" } } })]);
  const instance = section([
    phone,
    n("textLink", { text: "hello@store.com", href: "mailto:hello@store.com" }),
    n("button", { label: "Chat", href: "https://wa.me/201001234567?text=Hi%20%26%20bye" }),
    n("linkBlock", { href: "https://www.instagram.com/" }, [n("image", { src: "https://a.b/c.jpg", alt: "Look" })]),
    n("linkBlock", { href: "tel:+201001234567" }, [n("text", { text: "Call us" })], "call"),
  ]);

  it("are the store's own, by the renderer's rules, in every kind of store", () => {
    const stores: Partial<RenderContext["store"]>[] = [
      {},
      { contact: { phone: "01012345670" } },
      { contact: { email: "a@b.co" } },
      { contact: { whatsapp: "01112345670" } },
      { contact: { whatsapp: "@glow.store" } },
      { contact: { phone: "02 2345 6789", email: "a@b.co", whatsapp: "+966501234567" }, social: [{ platform: "instagram", url: "https://www.instagram.com/glow" }] },
      { social: [{ platform: "facebook", url: "https://www.facebook.com/glow" }] },
    ];
    for (const store of stores) {
      const { seen, code } = both(instance, storeWith(store));
      expect(code, JSON.stringify(store)).toEqual(seen);
    }
  });

  it("are refused when only one language has a demo value, or a list would keep the hidden line's space", () => {
    const blockers = (node: ComponentNode) => {
      const result = treeToCode(section([node]), { defaultLocale: "ar" });
      return result.ok ? [] : result.blockers;
    };
    expect(blockers(n("text", { text: "+20 100 123 4567", translations: { en: { text: "Call us" } } }))).toEqual(["storeData"]);
    expect(blockers(n("list", {}, [n("listItem", { text: "hello@store.com" })]))).toEqual(["storeData"]);
  });

  it("keep a phone or an email the seller typed", () => {
    const own = section([n("linkBlock", { href: "tel:19 123" }, [n("text", { text: "Hotline" })]), n("textLink", { text: "Jobs", href: "mailto:jobs@glow.example" })]);
    const { seen, code } = both(own, storeWith({}));
    expect(code).toEqual(seen);
    expect(code.links).toEqual(["tel:19123", "mailto:jobs@glow.example"]);
  });

  it("draws no social or payment row in a store without them, and skips a platform we have no icon for", () => {
    const rows = section([
      n("hFlex", { role: "social" }, [n("linkBlock", { href: "https://www.facebook.com/" }, [n("icon", { name: "facebook" })])]),
      n("hFlex", { role: "payments" }, [n("badge", { text: "VISA" })]),
    ]);
    const props = propsOf(treeToCode(rows, { defaultLocale: "ar" }));
    expect(props.schema.settings).toEqual([]);
    const { html } = drawCode(props, storeWith({}));
    expect(content(html)).toEqual({ text: "", links: [], images: [] });
    expect(html).not.toContain("box__payment");
  });
});

describe("questions, lists, patterns and icons", () => {
  it("says the same, and opens the same question", () => {
    const instance = section([
      n("accordion", {}, [
        n("accordionItem", { title: "Open one", open: true }, [n("paragraph", { text: "Answer one" })]),
        n("accordionItem", { title: "Shut one" }, [n("list", { ordered: true }, [n("listItem", { text: "First" }), n("listItem", { text: "Second" })])]),
      ]),
      n("pattern", { variant: "dots" }),
    ]);
    const { seen, code } = both(instance, storeWith({}));
    expect(code).toEqual(seen);
    const { source } = propsOf(treeToCode(instance, { defaultLocale: "ar" }));
    expect(source.match(/<details [^>]*>/g)!.map((tag) => / open/.test(tag))).toEqual([true, false]);
    expect(source).toContain("<ol ");
  });

  it("has every icon of the renderer, with the same drawing", () => {
    for (const name of ELEMENT_ICON_NAMES) {
      const svg = /<svg[^>]*>([\s\S]*)<\/svg>/.exec(renderToStaticMarkup(<>{renderElementTree([n("icon", { name })], storeContext("ar"))}</>))![1]!;
      const inside = svg.replace(/><\/\w+>/g, "/>");
      expect(iconShapes(name)?.replace(/ (?=[a-z0-9-]+=)/g, " "), name).toBe(inside);
    }
  });

  it("the renderer's own classes are the ones these parts were written from (changed one? change parts.ts too)", () => {
    const nodes = [
      n("accordion", {}, [n("accordionItem", { title: "x" }, [n("text", { text: "x" })])]),
      n("list", {}, [n("listItem", { text: "x" })]),
      n("pattern", { variant: "grid" }), n("pattern", { variant: "dots" }), n("pattern", { variant: "glow" }),
      n("storeLogo"), n("storeLogo", { size: "lg" }), n("storeLogo", { height: 60 }),
      n("hFlex", { collapse: "mobile" }), n("hFlex", { split: "mobile" }), n("hFlex", { group: "mobile" }), n("mobileMenu"),
      n("hFlex", { role: "social" }, [n("linkBlock", { href: "https://www.facebook.com/" }, [n("icon", { name: "facebook" })])]),
      n("hFlex", { role: "payments" }),
    ];
    const classes = nodes.map((node) => {
      const html = renderToStaticMarkup(<>{renderElementTree([node], storeContext("en"))}</>);
      return `${node.type} ${JSON.stringify(node.props)}: ${[...new Set([...html.matchAll(/class="([^"]*)"/g)].map((m) => m[1]))].join(" | ")}`;
    });
    expect(classes).toMatchSnapshot();
  });
});

describe("a section with more texts than fields", () => {
  const letters = (count: number, style: (i: number) => object = () => ({})) =>
    Array.from({ length: count }, (_, i) => ({ ...n("text", { text: `L${i}` }, [], `l${i}`), style: style(i) }) as ComponentNode);

  it("gets its longest row as blocks, with the looks the row has", () => {
    const instance = section([n("heading", { text: "Title" }), n("hFlex", { label: "Letters" }, letters(45, (i) => (i % 2 ? { opacity: 50 } : { color: "primary" })))]);
    const props = propsOf(treeToCode(instance, { defaultLocale: "ar" }));
    expect(props.blocks).toHaveLength(45);
    expect(props.schema.blocks.map((b) => [b.type, b.settings.map((s) => s.id)])).toEqual([["letters", ["text", "look"]]]);
    expect(props.blocks.slice(0, 2).map((b) => b.settings.look)).toEqual(["1", "2"]);
    expect(props.schema.settings.map((s) => s.id)).toEqual(["heading"]);
    const { seen, code } = both(instance, storeWith({}));
    expect(code).toEqual(seen);
  });

  it("is refused when the row isn't one row, or holds more than a section's blocks", () => {
    const blockers = (row: ComponentNode[]) => {
      const result = treeToCode(section([n("hFlex", {}, row)]), { defaultLocale: "ar" });
      return result.ok ? [] : result.blockers;
    };
    expect(blockers(letters(45, (i) => ({ opacity: 10 + i })))).toEqual(["tooBig"]);
    expect(blockers(letters(60))).toEqual(["tooBig"]);
  });
});
