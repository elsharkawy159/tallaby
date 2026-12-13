import { describe, expect, it } from "vitest";
import { announcementBar, drawFooterDesign, menuItemLabel } from "./chrome-draw";
import { DEFAULT_FOOTER_DESIGN, type ChromeMenuItem } from "./chrome-design";

/** Header and footer words in a store language (F-144a): the language, then the store's default, English, Arabic. */
const texts = (node: unknown): string[] => {
  const out: string[] = [];
  const walk = (n: { props?: Record<string, unknown>; children?: unknown[] }) => {
    if (typeof n.props?.text === "string") out.push(n.props.text);
    for (const child of n.children ?? []) walk(child as typeof n);
  };
  walk(node as Parameters<typeof walk>[0]);
  return out;
};

describe("chrome words in a store language", () => {
  const link: ChromeMenuItem = { id: "l", type: "link", href: "/sale", label: { ar: "تخفيضات", en: "Sale" } };

  it("a missing French label falls back to the store's default, then English", () => {
    expect(menuItemLabel(link, "fr", "ar")).toBe("تخفيضات");
    expect(menuItemLabel(link, "fr", "en")).toBe("Sale");
    expect(menuItemLabel(link, "fr")).toBe("Sale");
    expect(menuItemLabel({ ...link, label: { ar: "تخفيضات", en: "Sale", fr: "Soldes" } }, "fr", "ar")).toBe("Soldes");
  });

  it("Arabic and English read as before, whatever the default", () => {
    expect(menuItemLabel(link, "ar", "en")).toBe("تخفيضات");
    expect(menuItemLabel(link, "en", "ar")).toBe("Sale");
    expect(menuItemLabel({ ...link, label: { ar: "تخفيضات" } }, "en", "ar")).toBe("تخفيضات");
  });

  it("the announcement bar and the footer copyright follow the same chain", () => {
    const bar = { mode: "on" as const, moving: false, messages: [{ ar: "شحن مجاني", en: "Free shipping" }] };
    expect(texts(announcementBar("h", bar, "fr", "ar"))).toEqual(["شحن مجاني"]);
    expect(texts(announcementBar("h", bar, "fr", "en"))).toEqual(["Free shipping"]);
    const footer = drawFooterDesign(
      [{ id: "f", type: "section", props: {}, children: [] }],
      "f",
      { ...DEFAULT_FOOTER_DESIGN, copyright: { ar: "© {year} متجري", en: "© {year} My store" } },
      "fr",
      2026,
      "ar",
    );
    expect(texts(footer[0])).toContain("© 2026 متجري");
  });
});
