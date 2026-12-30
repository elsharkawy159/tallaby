import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { classicFooter, classicHeader } from "../templates/classic/chrome";
import { DESIGNS, instantiateDesign } from "../designs";
import { PageStyles, SectionRenderer } from "../render/render";
import { storeSectionRegistry } from "../sections";
import { collectCatalogQueries } from "../core/registry";
import type { RenderContext } from "../core/types";
import { chromeToCode } from "../code/from-tree";
import { CODE_PART_PROP, drawChrome, mobileMenuRows, type ChromePart } from "./header";
import {
  CHROME_DESIGN_PROP,
  DEFAULT_FOOTER_DESIGN,
  DEFAULT_HEADER_DESIGN,
  readFooterDesign,
  readHeaderDesign,
  setFooterDesign,
  setHeaderDesign,
  type FooterDesign,
  type HeaderDesign,
} from "./chrome-design";
import { drawnOn, footerColumnsOf } from "./chrome-draw";
import { isWideSearch, isSearchIcon, isWishlist, type Node } from "./chrome-tree";
import type { SectionInstance } from "./schema";
import { validatePageContent } from "./validate";

const header = instantiateDesign(classicHeader, { id: "hdr" });
const footer = instantiateDesign(classicFooter, { id: "ftr" });
const withHeader = (design: Partial<HeaderDesign>, base = header) => setHeaderDesign(base, { ...DEFAULT_HEADER_DESIGN, ...design });
const withFooter = (design: Partial<FooterDesign>, base = footer) => setFooterDesign(base, { ...DEFAULT_FOOTER_DESIGN, ...design });
const opts = { translated: false, hasLogo: false };

const CATEGORIES = [
  { id: "c1", key: "c1", name: "Women", href: "/products?category=c1", image: null, parentKey: null },
  { id: "c2", key: "c2", name: "Dresses", href: "/products?category=c2", image: null, parentKey: "c1" },
  { id: "c3", key: "c3", name: "Long", href: "/products?category=c3", image: null, parentKey: "c2" },
  { id: "c4", key: "c4", name: "Men", href: "/products?category=c4", image: null, parentKey: null },
];
const BRANDS = [{ id: "b1", name: "Acme", logo: null, href: null }];

function html(instance: SectionInstance, part: ChromePart, locale: "ar" | "en" = "en", catalog: Partial<RenderContext["catalog"]> = { categories: CATEGORIES, brands: BRANDS }): string {
  const drawn = drawChrome(instance, part, { ...opts, locale })!;
  const ctx = {
    mode: "public",
    locale,
    dir: locale === "ar" ? "rtl" : "ltr",
    store: { name: "Shop", description: null, logoUrl: null, bannerUrl: null, url: "https://shop.test", contact: { phone: "01012345670", email: "hi@shop.test" }, social: [], policies: [] },
    pages: [{ name: "Home", href: "/", isHome: true }],
    catalog: { products: {}, categories: [], ...catalog },
    Link: ({ href, className, children }: { href: string; className?: string; children?: React.ReactNode }) => (
      <a href={href} className={className}>
        {children}
      </a>
    ),
    imageUrl: (src: string | null | undefined) => src ?? null,
    formatPrice: String,
  } as unknown as RenderContext;
  return renderToStaticMarkup(<SectionRenderer instance={drawn} registry={storeSectionRegistry} ctx={ctx} />);
}

/** The phone menu of a drawn header, and the header without it. */
const sheetOf = (out: string) => out.split("<dialog")[1]!.split("</dialog>")[0]!;
const barOf = (out: string) => out.replace(/<dialog[\s\S]*?<\/dialog>/g, "");

describe("the stored settings", () => {
  it("stores only what differs from the theme, and nothing when nothing does", () => {
    expect(withHeader({}).props).toEqual(header.props);
    expect(withHeader({ sticky: "off" }).props[CHROME_DESIGN_PROP]).toEqual({ sticky: "off" });
    expect(withFooter({ accordion: true }).props[CHROME_DESIGN_PROP]).toEqual({ accordion: true });
    expect(setHeaderDesign(withHeader({ sticky: "off" }), DEFAULT_HEADER_DESIGN).props).toEqual(header.props);
  });

  it("drops unsafe and unknown values", () => {
    const read = readHeaderDesign({
      props: {
        chromeDesign: {
          bar: { mode: "on", messages: [{ ar: "  أهلا  " }, "x", { en: 5 }], href: "javascript:alert(1)", background: "red;}", color: "#FFFFFF" },
          menu: {
            mode: "custom",
            items: [
              { id: "a", type: "link", href: "javascript:alert(1)", label: { en: "Bad" } },
              { id: "b", type: "link", href: "/products", label: { en: "Shop" }, links: [{ id: "s", href: "//evil", label: { en: "x" } }] },
              { id: "b", type: "link", href: "/blog", label: { en: "Twice" } },
              { id: "c", type: "category", categoryId: "a b" },
              { id: "d", type: "script" },
            ],
          },
          space: 9000,
          colors: { background: "url(x)" },
          tools: { search: { desktop: "yes", mobile: false }, cart: { desktop: false } },
        },
      },
    });
    expect(read.bar).toEqual({ mode: "on", messages: [{ ar: "أهلا" }], moving: false, color: "#ffffff" });
    expect(read.menu.items).toEqual([{ id: "b", type: "link", href: "/products", label: { en: "Shop" } }]);
    expect(read.space).toBe(40);
    expect(read.colors).toEqual({});
    expect(read.tools).toEqual({ search: { mobile: false } });
    expect(readFooterDesign({ props: { chromeDesign: [] } })).toBe(DEFAULT_FOOTER_DESIGN);
  });

  it("survives the save path", () => {
    const saved = withHeader({ menu: { mode: "custom", panel: "columns", items: [{ id: "c", type: "category", categoryId: "c1", name: { en: "Women" }, open: true }] } });
    const result = validatePageContent({ sections: [saved] });
    expect(result.success && readHeaderDesign(result.data.sections[0])).toEqual(readHeaderDesign(saved));
  });
});

describe("the header", () => {
  it("draws every library header and footer as before when nothing is set", () => {
    for (const design of DESIGNS.filter((d) => d.category === "headers" || d.category === "footers")) {
      const part = design.category === "headers" ? "header" : "footer";
      const plain = instantiateDesign(design, { id: "x" });
      const reset = part === "header" ? setHeaderDesign(plain, DEFAULT_HEADER_DESIGN) : setFooterDesign(plain, DEFAULT_FOOTER_DESIGN);
      expect(drawChrome(reset, part, opts), design.id).toEqual(drawChrome(plain, part, opts));
    }
  });

  const items: HeaderDesign["menu"]["items"] = [
    { id: "l", type: "link", href: "/about", label: { ar: "من نحن", en: "About" }, links: [{ id: "s1", href: "/faq", label: { en: "FAQ" } }] },
    { id: "w", type: "category", categoryId: "c1", name: { en: "Old name" }, open: true },
    { id: "gone", type: "category", categoryId: "deleted", name: { en: "Deleted" } },
    { id: "b", type: "brands" },
  ];

  it("replaces the theme's menu, with the store's own names and sub-categories", () => {
    const out = html(withHeader({ menu: { mode: "custom", panel: "list", items } }), "header");
    expect(out).toContain("About");
    expect(out).toContain("/faq");
    expect(out).toContain("Women");
    expect(out).not.toContain("Old name");
    expect(out).toContain("Dresses");
    expect(out).toContain("/products?category=c3");
    expect(out).toContain("/products?brand=b1");
    // Not in the store any more, and not the theme's links.
    expect(out).not.toContain("Deleted");
    expect(out).not.toContain("New arrivals");
  });

  it("opens in place in the phone menu, where each item can still be renamed or hidden", () => {
    const own = withHeader({ menu: { mode: "custom", panel: "list", items } });
    const rows = mobileMenuRows(own, "en");
    expect(rows.map((row) => row.label)).toEqual(["About", "Old name", "Deleted", "Brands"]);
    const hidden = { ...own, props: { ...own.props, mobileMenu: { order: [], hidden: [rows[0]!.id], labels: { [rows[1]!.id]: { en: "For her" } }, added: [] } } };
    const sheet = sheetOf(html(hidden, "header"));
    expect(sheet).not.toContain("About");
    expect(sheet).toContain("<details");
    expect(sheet).toContain("For her");
  });

  it("works on every library header", () => {
    for (const design of DESIGNS.filter((d) => d.category === "headers")) {
      const own = withHeader({ menu: { mode: "custom", panel: "columns", items } }, instantiateDesign(design, { id: "x" }));
      const bar = barOf(html(own, "header"));
      for (const text of ["About", "Women", "Brands"]) expect(bar, `${design.id}: ${text}`).toContain(text);
    }
  });

  it("adds categories and brands to the phone menu of any theme", () => {
    const sheet = sheetOf(html(withHeader({ phone: { categories: true, brands: true } }), "header"));
    expect(sheet).toContain("Categories");
    expect(sheet).toContain("Acme");
    // A store with no brands shows no empty group.
    expect(html(withHeader({ phone: { categories: false, brands: true } }), "header", "en", { brands: [] })).not.toContain("Brands");
  });

  it("asks the host for categories and brands only when a piece needs them", () => {
    const kinds = (instance: SectionInstance) => Object.values(collectCatalogQueries([drawChrome(instance, "header", opts)!], storeSectionRegistry)).map((q) => q.kind);
    expect(kinds(header)).toEqual([]);
    expect(new Set(kinds(withHeader({ menu: { mode: "custom", panel: "list", items } })))).toEqual(new Set(["categories", "brands"]));
  });

  it("swaps the theme's announcement bar for the seller's, or removes it", () => {
    const on = html(withHeader({ bar: { mode: "on", messages: [{ ar: "شحن مجاني", en: "Free delivery" }], moving: false, href: "/offers", background: "#112233" } }), "header");
    expect(on).toContain("Free delivery");
    expect(on).toContain("/offers");
    expect(on).not.toContain("Clear photos");
    expect(html(withHeader({ bar: { mode: "off", messages: [], moving: false } }), "header")).not.toContain("Clear photos");
    expect(html(withHeader({ bar: { mode: "on", messages: [{ en: "One" }], moving: true } }), "header")).toContain("data-marquee-track");
  });

  it("takes Classic's welcome strip for its announcement bar", () => {
    const strip = "storeWelcome";
    const roles = (design: Partial<HeaderDesign>) => JSON.stringify(drawChrome(withHeader(design), "header", opts));
    expect(roles({})).toContain(strip);
    expect(roles({ bar: { mode: "off", messages: [], moving: false } })).not.toContain(strip);
    expect(roles({ bar: { mode: "on", messages: [{ ar: "شحن سريع" }], moving: false } })).not.toContain(strip);
  });

  it("shows and hides icons per device", () => {
    const search = (node: Node) => isWideSearch(node) || isSearchIcon(node);
    const tree = (tools: HeaderDesign["tools"]) => drawChrome(withHeader({ tools }), "header", opts)!.componentTree!;
    expect(drawnOn(tree({}), search, "desktop")).toBe(true);
    expect(drawnOn(tree({ search: { desktop: false } }), search, "desktop")).toBe(false);
    expect(drawnOn(tree({ search: { desktop: false } }), search, "mobile")).toBe(true);
    expect(drawnOn(tree({ search: { mobile: false } }), search, "mobile")).toBe(false);
    expect(drawnOn(tree({}), isWishlist, "mobile")).toBe(false);
    expect(drawnOn(tree({ wishlist: { mobile: true } }), isWishlist, "mobile")).toBe(true);
  });

  it("adds an icon the theme doesn't have", () => {
    const plain = instantiateDesign(DESIGNS.find((d) => d.id === "header-classic")!, { id: "x" });
    expect(html(withHeader({ tools: { wishlist: { desktop: true } } }, plain), "header")).toContain("/profile/wishlist");
  });

  it("colours the header but not the announcement bar or boxes with a colour of their own", () => {
    const drawn = drawChrome(withHeader({ colors: { background: "#101010", text: "#fafafa" }, space: 24, fullWidth: true }), "header", opts)!;
    const css = renderToStaticMarkup(<PageStyles sections={[drawn]} />);
    expect(css).toContain("#101010");
    expect(css).toContain("padding-block-start:24px");
    const root = drawn.componentTree![0]!;
    expect(root.style).toMatchObject({ background: "#101010", color: "#fafafa" });
    expect(JSON.stringify(root.children[0])).not.toContain("#fafafa");
  });

  it("puts only the announcement bar over the seller's own code", () => {
    const code: SectionInstance = {
      id: "hdr",
      sectionId: "custom-section",
      version: 1,
      props: { [CODE_PART_PROP]: true },
      componentTree: [{ id: "r", type: "section", props: {}, children: [{ id: "code", type: "code", props: {}, children: [] }] }],
    };
    const own = withHeader({ bar: { mode: "on", messages: [{ en: "Hi" }], moving: false }, menu: { mode: "custom", panel: "list", items } }, code);
    expect(drawChrome(own, "header", opts)!.componentTree![0]!.children.map((child) => child.type)).toEqual(["div", "code"]);
    expect(drawChrome(code, "header", opts)).toBe(code);
  });

  it("still converts to code, with drop-downs as plain links", () => {
    const own = withHeader({ menu: { mode: "custom", panel: "list", items }, bar: { mode: "on", messages: [{ ar: "أهلا", en: "Hi" }], moving: true } });
    const result = chromeToCode("header", own, { defaultLocale: "ar", ...opts });
    expect(result.ok).toBe(true);
    expect(JSON.stringify(result)).toContain("/products?category=c1");
  });
});

describe("the footer", () => {
  const columns: FooterDesign["columns"] = {
    mode: "custom",
    items: [
      { id: "a", type: "links", title: { en: "Help" }, links: [{ id: "x", href: "/returns", label: { en: "Returns" } }] },
      { id: "b", type: "categories", title: { en: "Shop by category" }, limit: 1 },
      { id: "c", type: "brands", title: { en: "Our brands" } },
      { id: "d", type: "contact", title: { en: "Talk to us" } },
    ],
  };

  it("replaces the theme's columns with the seller's on every library footer", () => {
    // A sign-up footer draws nothing until its form exists.
    const plain = DESIGNS.filter((d) => d.category === "footers" && !JSON.stringify(instantiateDesign(d, { id: "x" })).includes("storeForm"));
    expect(plain.length).toBeGreaterThan(8);
    for (const design of [classicFooter, ...plain]) {
      const out = html(withFooter({ columns, accordion: true }, instantiateDesign(design, { id: "x" })), "footer");
      for (const text of ["Returns", "Women", "Acme", "hi@shop.test"]) expect(out, `${design.id}: ${text}`).toContain(text);
      expect(out, design.id).not.toContain("Men<");
    }
  });

  it("hides a column with nothing in it", () => {
    expect(html(withFooter({ columns }), "footer", "en", { brands: [], categories: CATEGORIES })).not.toContain("Our brands");
  });

  it("starts the seller's columns from the theme's, contact details included", () => {
    const theme = instantiateDesign(DESIGNS.find((d) => d.id === "footer-classic")!, { id: "x" });
    const own = footerColumnsOf(theme, "ar");
    expect(own.map((column) => column.type)).toEqual(["links", "links", "contact"]);
    expect(own[0]!.links!.length).toBeGreaterThan(2);
    const out = html(withFooter({ columns: { mode: "custom", items: own } }, theme), "footer");
    // Once, from the store: not the theme's sample address beside it.
    expect(out.match(/Contact us<|Contact</g)?.length).toBe(1);
    expect(out).toContain("hi@shop.test");
  });

  it("turns the theme's own columns into an accordion on phones", () => {
    expect(html(footer, "footer")).not.toContain("checkbox");
    expect(html(withFooter({ accordion: true }), "footer").match(/type="checkbox"/g)).toHaveLength(3);
  });

  it("changes the about text and the copyright, and hides social links and payments", () => {
    const out = html(withFooter({ about: { show: true, text: { ar: "قصتنا", en: "Our story" } }, copyright: { en: "© {year} Shop" }, social: false, payments: false }), "footer");
    expect(out).toContain("Our story");
    expect(out).toContain(`© ${new Date().getFullYear()} Shop`);
    expect(out).not.toContain("Everyday essentials");
    expect(html(withFooter({ about: { show: false } }), "footer")).not.toContain("Everyday essentials");
    const roles = JSON.stringify(drawChrome(withFooter({ social: false, payments: false }), "footer", opts));
    expect(roles).not.toContain('"role":"social"');
    expect(roles).not.toContain('"role":"payments"');
  });
});
