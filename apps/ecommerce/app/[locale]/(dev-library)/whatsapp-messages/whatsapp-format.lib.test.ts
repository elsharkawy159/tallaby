import { describe, expect, it } from "vitest";
import { parseWhatsAppText } from "./whatsapp-format.lib";

describe("parseWhatsAppText", () => {
  it("keeps plain text as one text node", () => {
    expect(parseWhatsAppText("Hello Mona")).toEqual([{ kind: "text", text: "Hello Mona" }]);
  });

  it("reads bold, italic and strikethrough", () => {
    expect(parseWhatsAppText("a *b* _c_ ~d~")).toEqual([
      { kind: "text", text: "a " },
      { kind: "bold", children: [{ kind: "text", text: "b" }] },
      { kind: "text", text: " " },
      { kind: "italic", children: [{ kind: "text", text: "c" }] },
      { kind: "text", text: " " },
      { kind: "strike", children: [{ kind: "text", text: "d" }] },
    ]);
  });

  it("reads Arabic bold and nested markers", () => {
    expect(parseWhatsAppText("الإجمالي: *450 جنيه*")).toEqual([
      { kind: "text", text: "الإجمالي: " },
      { kind: "bold", children: [{ kind: "text", text: "450 جنيه" }] },
    ]);
    expect(parseWhatsAppText("*_x_*")).toEqual([{ kind: "bold", children: [{ kind: "italic", children: [{ kind: "text", text: "x" }] }] }]);
  });

  it("leaves markers that don't open or close a word as text", () => {
    expect(parseWhatsAppText("2*3*4")).toEqual([{ kind: "text", text: "2*3*4" }]);
    expect(parseWhatsAppText("* not bold *")).toEqual([{ kind: "text", text: "* not bold *" }]);
    expect(parseWhatsAppText("*open only")).toEqual([{ kind: "text", text: "*open only" }]);
    expect(parseWhatsAppText("snake_case_name")).toEqual([{ kind: "text", text: "snake_case_name" }]);
  });

  it("keeps line breaks and never lets a marker cross a line", () => {
    expect(parseWhatsAppText("*a\nb*")).toEqual([{ kind: "text", text: "*a" }, { kind: "break" }, { kind: "text", text: "b*" }]);
    expect(parseWhatsAppText("a\n\nb")).toEqual([{ kind: "text", text: "a" }, { kind: "break" }, { kind: "break" }, { kind: "text", text: "b" }]);
  });

  it("turns links into link nodes, underscores and trailing punctuation included right", () => {
    expect(parseWhatsAppText("Go: https://x.com/a_b_c?ref=1.")).toEqual([
      { kind: "text", text: "Go: " },
      { kind: "link", href: "https://x.com/a_b_c?ref=1", text: "https://x.com/a_b_c?ref=1" },
      { kind: "text", text: "." },
    ]);
  });

  it("keeps HTML as text (rendered escaped)", () => {
    expect(parseWhatsAppText("<script>alert(1)</script>")).toEqual([{ kind: "text", text: "<script>alert(1)</script>" }]);
  });
});
