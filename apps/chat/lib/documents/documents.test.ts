import { strToU8, zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { pdfLines, type PdfPiece } from "./pdf-lines.lib";
import { wordText } from "./word-text.lib";

const piece = (str: string, x: number, y: number, width = str.length * 5): PdfPiece => ({ str, dir: "ltr", transform: [10, 0, 0, 10, x, y], width, height: 10 });

describe("a PDF's text", () => {
  it("reads an Arabic line from the right, with English and numbers kept whole", () => {
    expect(pdfLines([piece("iPhone", 100, 700, 30), piece("15", 133, 700, 10), piece("ضمان", 160, 700, 30), piece("سنتين", 60, 700, 35)])).toEqual(["ضمان iPhone 15 سنتين"]);
  });
  it("joins the pieces of one word, splits lines, and turns drawn letters into plain ones", () => {
    expect(pdfLines([piece("deli", 10, 700, 20), piece("very", 30, 700, 20), piece("free", 54, 700, 20), piece("ﻻ ﺗﺮﺟﻊ", 10, 680)])).toEqual(["delivery free", "لا ترجع"]);
    expect(pdfLines([piece("جنیه ھاتف يو ًما", 10, 700)])).toEqual(["جنيه هاتف يوما"]);
  });
});

describe("a Word file's text", () => {
  const word = (body: string) => zipSync({ "word/document.xml": strToU8(`<w:document><w:body>${body}</w:body></w:document>`) });
  it("gives a line for each paragraph and each row, and nothing that was deleted", () => {
    const body = '<w:p><w:r><w:t xml:space="preserve">الشحن </w:t></w:r><w:r><w:t>خلال 3 أيام &amp; مجاني</w:t><w:delText>قديم</w:delText></w:r></w:p><w:tbl><w:tr><w:tc><w:p><w:r><w:t>القاهرة</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>50</w:t></w:r></w:p></w:tc></w:tr></w:tbl><w:p/>';
    expect(wordText(word(body)).trim()).toBe("الشحن خلال 3 أيام & مجاني\nالقاهرة | 50");
  });
  it("refuses another kind of zip", () => {
    expect(() => wordText(zipSync({ "a.txt": strToU8("x") }))).toThrow();
  });
});
