import { describe, expect, it } from "vitest";
import { INVITE_INDUSTRIES } from "../invites/invites.lib";
import {
  batchesOf, findHeader, guessColumns, IMPORT_BATCH, IMPORT_BATCH_BYTES, LEAD_FIELDS, parseCsv, pickCells, readCells, readIndustry, readRow, sheetKind, settleDuplicates, INDUSTRY_LABELS, type ImportRow,
} from "./import.lib";
import { phoneKey, shareEvenly } from "./leads.lib";

describe("which column is which field", () => {
  it("English names", () => {
    expect(guessColumns(["Store Name", "Contact person", "Mobile", "E-mail", "Industry", "City", "Website", "Instagram", "Lead source", "Score", "Notes"])).toEqual({
      businessName: 0, contactName: 1, phone: 2, email: 3, industry: 4, city: 5, website: 6, socialLinks: 7, source: 8, score: 9, note: 10,
    });
  });
  it("Arabic names, in any spelling", () => {
    expect(guessColumns(["اسم المتجر", "اسم المسئول", "رقم الموبايل", "البريد الإلكتروني", "المجال", "المدينة", "الموقع الإلكتروني", "رابط فيسبوك", "المصدر", "التقييم", "ملاحظات"])).toEqual({
      businessName: 0, contactName: 1, phone: 2, email: 3, industry: 4, city: 5, website: 6, socialLinks: 7, source: 8, score: 9, note: 10,
    });
    expect(guessColumns(["الأسم", "الهـاتف", "الايميل", "المحافظه"])).toEqual({ businessName: 0, phone: 1, email: 2, city: 3 });
  });
  it("a plain name is the contact's when the business has its own, and a column is used once", () => {
    expect(guessColumns(["Name", "Company"])).toEqual({ contactName: 0, businessName: 1 });
    expect(guessColumns(["Name", "Phone", "Phone 2"])).toEqual({ businessName: 0, phone: 1 });
    expect(guessColumns(["Company phone", "Company email", "Company name", "Business type"])).toEqual({ phone: 0, email: 1, businessName: 2, industry: 3 });
    expect(guessColumns(["", "x", "##", "Number of orders", "نوع الدفع"])).toEqual({});
  });
});

describe("the row with the names of the columns", () => {
  const rows = (...lines: string[][]) => lines.map((cells, index) => ({ row: index + 1, cells }));
  it("is found below a title line", () => {
    expect(findHeader(rows(["Shops of Cairo 2026"], ["Name", "Phone", "City"], ["Hoda", "01012345678", "Giza"]))).toBe(1);
    expect(findHeader(rows(["عملاء محتملون"], ["تاريخ", "2026"], ["اسم المحل", "تليفون"], ["هدى", "01012345678"]))).toBe(2);
  });
  it("is the first one when it has one known name, and none when the file starts with data", () => {
    expect(findHeader(rows(["Phone"], ["01012345678"]))).toBe(0);
    expect(findHeader(rows(["Hoda Shop", "01012345678"], ["Mona Store", "01112345678"]))).toBeNull();
    expect(findHeader(rows(["Phones Store", "01012345678", "a@b.test"], ["City Shop", "01112345678", ""]))).toBeNull();
    expect(findHeader([])).toBeNull();
  });
});

describe("a CSV as raw text", () => {
  it.each([
    ["commas", "name,phone\nHoda,01012345678"],
    ["semicolons", "name;phone\r\nHoda;01012345678\r\n"],
    ["tabs", "name\tphone\nHoda\t01012345678"],
    ["a mark at the start", "\uFEFFname,phone\nHoda,01012345678"],
    ["its own line for the separator", "sep=;\nname;phone\nHoda;01012345678"],
    ["Excel's way to keep a zero", 'name,phone\nHoda,="01012345678"'],
  ])("with %s", (_, text) => expect(parseCsv(text).filter((cells) => cells.some(Boolean))).toEqual([["name", "phone"], ["Hoda", "01012345678"]]));

  it("keeps quotes, line breaks and every digit as they are", () => {
    expect(parseCsv('name,note,phone\n"Hoda, ""the"" shop","two\nlines",1.01E+09\n')).toEqual([["name", "note", "phone"], ['Hoda, "the" shop', "two\nlines", "1.01E+09"]]);
    expect(parseCsv("a;b\nx,y,z,w;1\nq,r;2")).toEqual([["a", "b"], ["x,y,z,w", "1"], ["q,r", "2"]]);
    // Words that mean another format at the start of a file.
    expect(parseCsv("ID,phone\n1,2")[0]).toEqual(["ID", "phone"]);
    expect(parseCsv("<b>,x\n1,2")[0]).toEqual(["<b>", "x"]);
  });
});

describe("a file that isn't what its name says", () => {
  const zip = new Uint8Array([0x50, 0x4b, 3, 4, 0]);
  const old = new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
  const text = new TextEncoder().encode("name,phone\nhoda,010");
  it("is refused by its first bytes", () => {
    expect([sheetKind("a.xlsx", zip), sheetKind("A.XLSX", zip), sheetKind("a.xls", old), sheetKind("a.csv", text)]).toEqual(["excel", "excel", "excel", "csv"]);
    for (const [name, bytes] of [["a.xlsx", text], ["a.xlsx", old], ["a.xls", text], ["a.csv", zip], ["a.csv", old], ["a.csv", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0])]] as const) expect(sheetKind(name, bytes), name).toBe("not_its_name");
    expect([sheetKind("a.pdf", text), sheetKind("csv", text)]).toEqual(["unsupported", "unsupported"]);
  });
});

describe("one row of the file", () => {
  const mapping = { businessName: 0, phone: 1, email: 2, industry: 3, website: 4, score: 5, note: 6, socialLinks: 7 };
  const row = (...cells: unknown[]) => readRow(cells, mapping);

  it("is a lead", () => {
    const read = row(" Hoda  Shop ", "٠١٠ ١٢٣٤ ٥٦٧٨", "Hoda@Shop.test", "ملابس", "shop.test", "90", "Calls\nback", "instagram.com/hoda, facebook.com/hoda");
    expect(read).toEqual({
      lead: {
        businessName: "Hoda Shop", contactName: null, phone: { text: "01012345678", key: "201012345678" }, email: { text: "Hoda@Shop.test", key: "hoda@shop.test" }, industry: "fashion", city: null,
        website: "https://shop.test/", socialLinks: ["https://instagram.com/hoda", "https://facebook.com/hoda"], source: null, score: 90, note: "Calls\nback", nextFollowUp: null,
      },
      left: [],
    });
  });
  it("one shop in every way Excel writes its phone is one phone", () => {
    for (const phone of ["01012345678", "1012345678", 1012345678, "٠١٠١٢٣٤٥٦٧٨", "010 1234 5678", "+201012345678", "00201012345678", "201012345678", "01012345678,"]) expect(row("Hoda", phone), String(phone)).toMatchObject({ lead: { phone: { key: "201012345678" } } });
  });
  it("is refused with the field and the reason, never with a guess", () => {
    for (const phone of ["1.01E+09", "1.01235E+09", "16789", "01012345678/01112345678", "call me"]) expect(row("Hoda", phone, "hoda@shop.test"), phone).toEqual({ wrong: [{ field: "phone", reason: "unreadable" }] });
    expect(row("", "", "")).toEqual({ wrong: [{ field: "businessName", reason: "missing" }, { field: "phone", reason: "missing" }] });
    expect(row("Hoda", "", "hoda@")).toEqual({ wrong: [{ field: "email", reason: "unreadable" }] });
    expect(row("x".repeat(101), "01012345678", "", "", "", "", "n".repeat(2001))).toEqual({ wrong: [{ field: "businessName", reason: "too_long" }, { field: "note", reason: "too_long" }] });
    expect(row("x".repeat(3000), "01012345678")).toEqual({ wrong: [{ field: "businessName", reason: "too_long" }] });
  });
  it("comes in without an extra it can't read, and says which", () => {
    expect(row("Hoda", "01012345678", "", "guns", "no site", "4.5", "", "@hoda")).toMatchObject({ lead: { industry: null, website: null, score: null, socialLinks: [] }, left: ["industry", "website", "socialLinks", "score"] });
  });
  it("Excel's own error refuses a phone or an email, and leaves out anything else", () => {
    for (const error of ["#N/A", "#NAME?", "#VALUE!", "#DIV/0!"]) {
      expect(row("Hoda", error, "hoda@shop.test"), error).toEqual({ wrong: [{ field: "phone", reason: "unreadable" }] });
      expect(row("Hoda", "01012345678", error), error).toEqual({ wrong: [{ field: "email", reason: "unreadable" }] });
      expect(row("Hoda", "01012345678", "", error, error, error, error, error), error).toMatchObject({ lead: { industry: null, website: null, score: null, note: null, socialLinks: [] }, left: expect.arrayContaining(["industry", "website", "score", "note", "socialLinks"]) });
      expect(row(error, "01012345678"), error).toEqual({ wrong: [{ field: "businessName", reason: "missing" }] });
    }
    expect(readCells({ businessName: "#N/A", contactName: "Hoda", phone: "01012345678", city: "#REF!" })).toMatchObject({ lead: { businessName: null, contactName: "Hoda", city: null }, left: ["businessName", "city"] });
    // What Excel shows for a number that can't be a date.
    expect(row("Hoda", "########", "hoda@shop.test")).toEqual({ wrong: [{ field: "phone", reason: "unreadable" }] });
    expect(row("########", "01012345678")).toEqual({ wrong: [{ field: "businessName", reason: "missing" }] });
    expect(row("#Hoda", "01012345678")).toMatchObject({ lead: { businessName: "#Hoda" }, left: [] });
  });
  it("a column that wasn't chosen isn't read", () => {
    expect(pickCells(["Hoda", "secret"], { businessName: 0 })).toEqual({ businessName: "Hoda" });
    expect(readRow(["Hoda", "01012345678"], { businessName: 0, phone: 9 })).toEqual({ wrong: [{ field: "phone", reason: "missing" }] });
  });
  it("the file's country changes only phones without a code", () => {
    expect(readRow(["Hoda", "0512345678"], mapping, "966")).toMatchObject({ lead: { phone: { text: "+966512345678", key: "966512345678" } } });
    expect(readRow(["Hoda", "+201012345678"], mapping, "966")).toMatchObject({ lead: { phone: { key: "201012345678" } } });
    for (const phone of ["+96550012345", "1888888"]) expect(phoneKey((readCells({ businessName: "x", phone }, "965") as { lead: { phone: { text: string } } }).lead.phone.text)).toMatch(/^965/);
  });
  it("an industry by its name in both languages", () => {
    for (const id of INVITE_INDUSTRIES) expect([readIndustry(id), readIndustry(INDUSTRY_LABELS[id].en), readIndustry(INDUSTRY_LABELS[id].ar)]).toEqual([id, id, id]);
    expect([readIndustry("Clothes"), readIndustry("مطعم"), readIndustry("موبايلات"), readIndustry("toString"), readIndustry("")]).toEqual(["fashion", "food", "mobile-accessories", null, null]);
  });
});

describe("duplicates inside the file", () => {
  const keys = (phoneKey: string | null, emailKey: string | null = null) => ({ phoneKey, emailKey });
  it("the first good row stays, by phone or by email", () => {
    const rows = [
      { row: 2, result: "new" as const, keys: keys("1", "a") },
      { row: 3, result: "new" as const, keys: keys("1") },
      { row: 4, result: "new" as const, keys: keys("2", "a") },
      // A refused one takes nothing: the next row with its phone comes in.
      { row: 5, result: "is_merchant" as const, keys: keys("3", "b") },
      { row: 6, result: "new" as const, keys: keys("3") },
      // Joined to row 4, which didn't come in.
      { row: 7, result: "new" as const, keys: keys("2") },
      { row: 8, result: "wrong" as const, keys: null },
    ];
    expect(settleDuplicates(rows).map(({ row, result, sameAs }) => [row, result, sameAs])).toEqual([
      [2, "new", undefined], [3, "duplicate_in_file", 2], [4, "duplicate_in_file", 2], [5, "is_merchant", undefined], [6, "new", undefined], [7, "new", undefined], [8, "wrong", undefined],
    ]);
  });
});

describe("batches", () => {
  const rows = (count: number, note = ""): ImportRow[] => Array.from({ length: count }, (_, index) => ({ row: index + 2, cells: { businessName: `Shop ${index}`, phone: "01012345678", ...(note && { note }) } }));
  it("hold 200 rows, and fit a request however long the texts are", () => {
    expect(batchesOf(rows(5000)).map((batch) => batch.length)).toEqual(Array(25).fill(IMPORT_BATCH));
    const long = batchesOf(rows(400, "ملاحظة".repeat(400)));
    expect(long.flat()).toHaveLength(400);
    for (const batch of long) expect(new TextEncoder().encode(JSON.stringify(batch)).length).toBeLessThanOrEqual(IMPORT_BATCH_BYTES + 20_000);
    expect(batchesOf([])).toEqual([]);
  });
});

describe("even sharing", () => {
  const counts = (given: string[]) => Object.values(given.reduce<Record<string, number>>((sum, id) => ({ ...sum, [id]: (sum[id] ?? 0) + 1 }), {})).sort((a, b) => a - b);
  it("differs by at most one, and doesn't depend on who was clicked first", () => {
    for (const [leads, people] of [[10, 3], [200, 7], [2, 3], [1, 1], [9, 3]] as const) {
      const ids = Array.from({ length: people }, (_, index) => `m${index}`);
      const given = shareEvenly(Array(leads).fill(null), ids);
      const sizes = ids.map((id) => given.filter((to) => to === id).length);
      expect(Math.max(...sizes) - Math.min(...sizes), `${leads}/${people}`).toBeLessThanOrEqual(1);
      expect(shareEvenly(Array(leads).fill(null), [...ids].reverse())).toEqual(given);
    }
  });
  it("goes on over the batches of a file", () => {
    const ids = ["c", "a", "b"];
    const all: string[] = [];
    for (const size of [4, 1, 0, 5, 7, 200]) all.push(...shareEvenly(Array(size).fill(null), ids, all.length));
    expect(counts(all)).toEqual([72, 72, 73]);
  });
  it("leaves a lead with a chosen person who has it", () => {
    expect(shareEvenly(["b", null, "x", "a", "b", "b"], ["a", "b"])).toEqual(["b", "a", "a", "a", "b", "b"]);
  });
});

it("a follow-up day is no column: it would keep the lead for ever", () => expect(LEAD_FIELDS).not.toContain("nextFollowUp"));
