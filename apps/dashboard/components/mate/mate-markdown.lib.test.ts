import { describe, expect, it } from "vitest";
import { countMateWords, MATE_MARKDOWN_MAX, parseMateInline, parseMateMarkdown, sliceMateBlocks } from "./mate-markdown.lib";

const texts = (source: string) => JSON.stringify(parseMateMarkdown(source));

describe("parseMateMarkdown", () => {
  it("reads paragraphs, numbered steps, bullets and bold", () => {
    expect(parseMateMarkdown("Coupons are in **Marketing tools**.\n\n1. Open it.\n2. Press **Create coupon**.\n\n- One\n- Two")).toEqual([
      { kind: "p", lines: [[{ text: "Coupons are in ", bold: false }, { text: "Marketing tools", bold: true }, { text: ".", bold: false }]] },
      {
        kind: "ol",
        start: 1,
        items: [[{ text: "Open it.", bold: false }], [{ text: "Press ", bold: false }, { text: "Create coupon", bold: true }, { text: ".", bold: false }]],
      },
      { kind: "ul", items: [[{ text: "One", bold: false }], [{ text: "Two", bold: false }]] },
    ]);
  });

  it("keeps a list's start number and joins paragraph lines", () => {
    expect(parseMateMarkdown("3) Third\n4) Fourth")[0]).toMatchObject({ kind: "ol", start: 3 });
    expect(parseMateMarkdown("a\nb")).toEqual([{ kind: "p", lines: [[{ text: "a", bold: false }], [{ text: "b", bold: false }]] }]);
  });

  it("turns a heading into a bold line", () => {
    expect(parseMateMarkdown("## Steps")).toEqual([{ kind: "p", lines: [[{ text: "Steps", bold: true }]] }]);
  });

  it("leaves HTML, scripts and links as plain text", () => {
    const html = parseMateMarkdown('<script>alert(1)</script> <img src=x onerror="alert(1)">');
    expect(html).toEqual([{ kind: "p", lines: [[{ text: '<script>alert(1)</script> <img src=x onerror="alert(1)">', bold: false }]] }]);
    expect(parseMateMarkdown("[click](javascript:alert(1))")).toEqual([
      { kind: "p", lines: [[{ text: "[click](javascript:alert(1))", bold: false }]] },
    ]);
    // Nothing but text and bold flags ever comes out.
    const parts = parseMateMarkdown("**<b>x</b>** [a](https://evil.example) ![i](x.png)").flatMap((block) =>
      block.kind === "p" ? block.lines.flat() : block.items.flat(),
    );
    for (const part of parts) expect(Object.keys(part).sort()).toEqual(["bold", "text"]);
    expect(texts("**<b>x</b>**")).toContain('"text":"<b>x</b>","bold":true');
  });

  it("keeps an unclosed or empty ** as text", () => {
    expect(parseMateInline("a **b")).toEqual([{ text: "a **b", bold: false }]);
    expect(parseMateInline("a **** b")).toEqual([{ text: "a **** b", bold: false }]);
  });

  it("cuts very long text and survives empty input", () => {
    const blocks = parseMateMarkdown("x".repeat(MATE_MARKDOWN_MAX + 500));
    expect(blocks[0]!.kind === "p" && blocks[0]!.lines[0]![0]!.text.length).toBe(MATE_MARKDOWN_MAX);
    expect(parseMateMarkdown("")).toEqual([]);
    expect(parseMateMarkdown("\n\n  \n")).toEqual([]);
  });
});

describe("sliceMateBlocks", () => {
  const blocks = parseMateMarkdown("Coupons are in **Marketing tools**.\n\n1. Open **Coupons**.\n2. Press **Create coupon** now.");

  it("counts the words of every block", () => {
    // A stop right after bold text is its own run, so it counts as one step.
    expect(countMateWords(blocks)).toBe(13);
    expect(countMateWords([])).toBe(0);
  });

  it("cuts inside bold text without breaking the formatting", () => {
    expect(sliceMateBlocks(blocks, 4)).toEqual([
      { kind: "p", lines: [[{ text: "Coupons are in ", bold: false }, { text: "Marketing", bold: true }]] },
    ]);
  });

  it("shows a list as soon as its first word is due, with its start number", () => {
    expect(sliceMateBlocks(blocks, 7)).toEqual([
      blocks[0],
      { kind: "ol", start: 1, items: [[{ text: "Open ", bold: false }]] },
    ]);
  });

  it("returns everything for the full count or more, and nothing for 0", () => {
    expect(sliceMateBlocks(blocks, 13)).toEqual(blocks);
    expect(sliceMateBlocks(blocks, 99)).toEqual(blocks);
    expect(sliceMateBlocks(blocks, 0)).toEqual([]);
  });

  it("reveals Arabic word by word too", () => {
    const ar = parseMateMarkdown("افتح **الكوبونات** ثم اضغط **إنشاء كوبون**.");
    expect(countMateWords(ar)).toBe(7);
    expect(sliceMateBlocks(ar, 2)).toEqual([{ kind: "p", lines: [[{ text: "افتح ", bold: false }, { text: "الكوبونات", bold: true }]] }]);
  });
});
