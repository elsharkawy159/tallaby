import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { souqArabicAnd, souqBidiSegments, souqCategoryIntro, souqIsolate } from "@/lib/souq/souq-page.lib";
import { souqCategorySeoText } from "@/lib/souq/souq-meta.lib";
import { SouqBidiText } from "./souq-bidi-text";

const MARKS = /[⁦-⁩]/;

describe("souqBidiSegments", () => {
  it("splits at the isolates and drops the marks", () => {
    expect(souqBidiSegments(`من ${souqIsolate("SOVIA")} و${souqIsolate("Hossam.voltix")}.`)).toEqual([
      { text: "من ", isolate: false },
      { text: "SOVIA", isolate: true },
      { text: " و", isolate: false },
      { text: "Hossam.voltix", isolate: true },
      { text: ".", isolate: false },
    ]);
  });

  it("plain text is one segment; empty and unclosed isolates are safe", () => {
    expect(souqBidiSegments("نص")).toEqual([{ text: "نص", isolate: false }]);
    expect(souqBidiSegments("")).toEqual([]);
    expect(souqBidiSegments(`a ${souqIsolate("")} b`)).toEqual([
      { text: "a ", isolate: false },
      { text: " b", isolate: false },
    ]);
    expect(souqBidiSegments("a ⁨Faster")).toEqual([
      { text: "a ", isolate: false },
      { text: "Faster", isolate: true },
    ]);
  });
});

describe("SouqBidiText (P9)", () => {
  it("puts each Latin store name of an Arabic intro in its own <bdi>", () => {
    const intro = souqCategoryIntro({ name: "الإلكترونيات", count: 573, topStores: ["Faster", "Hossam.voltix", "SOVIA"] }, "ar");
    const html = renderToStaticMarkup(<SouqBidiText text={intro} />);
    expect(html).toBe(
      "تسوّق 573 منتج في <bdi>الإلكترونيات</bdi> من متاجر مثل <bdi>Faster</bdi>، <bdi>Hossam.voltix</bdi> و <bdi>SOVIA</bdi>.",
    );
    expect(html).not.toMatch(MARKS);
  });

  it("«و» joins an Arabic name but is spaced from a Latin one (else «وSOVIA» reads «SOVIAg»)", () => {
    expect(souqArabicAnd(souqIsolate("نور"))).toBe(`و${souqIsolate("نور")}`);
    expect(souqArabicAnd(souqIsolate("SOVIA"))).toBe(`و ${souqIsolate("SOVIA")}`);
    expect(souqArabicAnd("3M")).toBe("و 3M");
    const html = renderToStaticMarkup(
      <SouqBidiText text={souqCategoryIntro({ name: "أحذية", count: 5, topStores: ["Ward", "نور"] }, "ar")} />,
    );
    expect(html).toContain("<bdi>Ward</bdi> و<bdi>نور</bdi>.");
  });

  it("isolates an Arabic name inside an English sentence too", () => {
    const html = renderToStaticMarkup(
      <SouqBidiText text={souqCategoryIntro({ name: "Shoes", count: 2, topStores: ["متجر نور"] }, "en")} />,
    );
    expect(html).toContain("from stores like <bdi>متجر نور</bdi>.");
  });

  it("renders the SEO text names isolated", () => {
    const seo = souqCategorySeoText({ name: "الإلكترونيات", count: 573, topStores: ["Faster"], subcategories: ["أجهزة صوت"] }, "ar");
    const html = renderToStaticMarkup(<SouqBidiText text={seo.paragraphs[0]!} />);
    expect(html).toContain("<bdi>Faster</bdi>");
    expect(html).toContain("<bdi>أجهزة صوت</bdi>");
    expect(html).not.toMatch(MARKS);
  });

  it("escapes seller text", () => {
    expect(renderToStaticMarkup(<SouqBidiText text={souqIsolate("<b>x</b>")} />)).toBe("<bdi>&lt;b&gt;x&lt;/b&gt;</bdi>");
  });
});
