import { describe, expect, it } from "vitest";
import { TALENT_BELLS, talentBellHref, talentFileName, talentFileProblem, talentFileTypeOf, talentMessageSchema } from "./chat.lib";
import { checkTalentText } from "./text-check.lib";

const id = "f9de6575-0000-4000-8000-000000000001";

describe("files", () => {
  it("takes pictures and PDFs up to 10 MB", () => {
    expect(talentFileProblem({ type: "application/pdf", size: 10 * 1024 * 1024 })).toBeNull();
    expect(talentFileProblem({ type: "application/pdf", size: 10 * 1024 * 1024 + 1 })).toBe("size");
    expect(talentFileProblem({ type: "image/png", size: 0 })).toBe("size");
    for (const type of ["image/svg+xml", "text/html", "application/zip", ""]) expect(talentFileProblem({ type, size: 5 })).toBe("type");
  });

  it("knows a file by its first bytes", () => {
    const text = (value: string) => new TextEncoder().encode(value);
    expect(talentFileTypeOf(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(talentFileTypeOf(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("image/png");
    expect(talentFileTypeOf(text("RIFF1234WEBPVP8 "))).toBe("image/webp");
    expect(talentFileTypeOf(text("%PDF-1.7"))).toBe("application/pdf");
    for (const other of ["<html>", "RIFF1234WAVE", "MZ", ""]) expect(talentFileTypeOf(text(other))).toBeNull();
  });

  it("keeps an everyday name and gives it the true ending", () => {
    expect(talentFileName("عرض السعر.pdf", "application/pdf")).toBe("عرض السعر.pdf");
    expect(talentFileName("IMG_20261229_142210.JPEG", "image/jpeg")).toBe("IMG_20261229_142210.jpg");
    expect(talentFileName("WhatsApp Image 2026-12-29 at 14.22.10.jpeg", "image/jpeg")).toBe("WhatsApp Image 2026-12-29 at 14.22.10.jpg");
    expect(talentFileName("invoice.exe", "application/pdf")).toBe("invoice.pdf");
  });

  it("hides contact details in a name, and what a path or header can't hold", () => {
    for (const name of ["01012345678.pdf", "call_me_0101 234 5678.pdf", "mona@gmail.com.pdf", "wa.me-201012345678.pdf", ".pdf", ""]) expect(talentFileName(name, "application/pdf")).toBe("file.pdf");
    expect(talentFileName('../../a"b\r\nc.pdf', "application/pdf")).not.toMatch(/["\r\n/\\]/);
    expect(talentFileName("x".repeat(400), "image/webp").length).toBeLessThanOrEqual(120);
  });
});

describe("a message", () => {
  const input = { id, conversationId: id, about: null, body: " hello ", fileIds: [] };
  it("needs text or a file, and somewhere to go", () => {
    expect(talentMessageSchema.parse(input).body).toBe("hello");
    expect(talentMessageSchema.safeParse({ ...input, body: "  " }).success).toBe(false);
    expect(talentMessageSchema.safeParse({ ...input, body: "", fileIds: [id] }).success).toBe(true);
    expect(talentMessageSchema.safeParse({ ...input, conversationId: null }).success).toBe(false);
    expect(talentMessageSchema.safeParse({ ...input, body: "x".repeat(3001) }).success).toBe(false);
    expect(talentMessageSchema.parse({ ...input, fileIds: [id, id] }).fileIds).toEqual([id]);
  });

  it("may hold contact details after a deal, never bad words", () => {
    expect(checkTalentText("InstaPay: 01012345678", [], "words")).toBeNull();
    expect(checkTalentText("fuck, 01012345678", [], "words")).toMatchObject({ kind: "word" });
    expect(checkTalentText("fuck, 01012345678", [], "contact")).toMatchObject({ kind: "phone" });
  });

  it("isn't mistaken for a number when prices and dates follow each other", () => {
    for (const lines of [["1500", "2000", "3000"], ["10 products", "250 each", "2500 total"], ["2026", "12", "29"], ["size 1080", "1920 high", "15 pictures"], ["الساعة 5", "100 جنيه", "200 جنيه"]]) {
      expect(checkTalentText(lines.join("\n"), [], "contact"), lines.join(" / ")).toBeNull();
    }
    expect(checkTalentText(["0101", "234", "5678"].join("\n"), [], "contact")).toMatchObject({ kind: "phone" });
  });
});

it("every bell opens a page of ours", () => {
  for (const type of TALENT_BELLS) for (const ref of [id, undefined]) expect(talentBellHref(type, ref)).toMatch(/^\/(dashboard|jobs)/);
});
