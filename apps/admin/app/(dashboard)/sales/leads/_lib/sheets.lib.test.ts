import * as XLSX from "xlsx";
import { describe, expect, it } from "vitest";
import { findHeader, guessColumns, readRow } from "@workspace/lib/sales/leads";
import { readSheets, type Sheet } from "./read-sheet.lib";
import { textSheet } from "./write-sheet.lib";

const book = (sheets: Record<string, unknown[][] | XLSX.WorkSheet>, bookType: XLSX.BookType = "xlsx") => {
  const made = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(made, Array.isArray(rows) ? XLSX.utils.aoa_to_sheet(rows) : rows, name);
  return new Uint8Array(XLSX.write(made, { bookType, type: "array" }) as ArrayBuffer);
};
const read = (name: string, bytes: Uint8Array): Sheet[] => {
  const file = readSheets(name, bytes);
  if (!file.ok) throw new Error(file.error);
  return file.sheets;
};
const cellsOf = (sheet: Sheet) => sheet.rows.map((row) => row.cells);
const utf8 = (text: string) => new TextEncoder().encode(text);

describe("an Excel file", () => {
  it("gives every number with its digits, without formats", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["Name", "Phone"], ["Hoda", 201012345678], ["Mona", 1012345678], ["Ali", "01012345678"], ["Sara", 1012345678], ["Omar", 0.5]]);
    sheet.B3.z = "#,##0.00";
    sheet.B5.z = "0.00E+00";
    for (const type of ["xlsx", "xls"] as const) expect(cellsOf(read(`a.${type}`, book({ Leads: sheet }, type))[0]!).slice(1)).toEqual([["Hoda", "201012345678"], ["Mona", "1012345678"], ["Ali", "01012345678"], ["Sara", "1012345678"], ["Omar", "0.5"]]);
  });

  it("refuses a phone whose digits were lost, in Excel and in CSV", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["Name", "Phone"], ["Hoda", 1012350000], ["Mona", 1.01e9]]);
    sheet.B2.z = "0.00000E+00";
    sheet.B3.z = "0.00E+00";
    for (const rows of [cellsOf(read("a.xlsx", book({ Leads: sheet }))[0]!), cellsOf(read("a.csv", utf8("Name,Phone\nHoda,1.01235E+09\nMona,1.01E+09"))[0]!)]) {
      expect(rows.slice(1)).toEqual([["Hoda", "1.01235E+09"], ["Mona", "1.01E+09"]]);
      for (const row of rows.slice(1)) expect(readRow(row, { businessName: 0, phone: 1 })).toEqual({ wrong: [{ field: "phone", reason: "unreadable" }] });
    }
  });

  it("refuses a phone that ends in zeros where the sheet shows it with an exponent, however many digits it shows", () => {
    const cells: [number, string][] = [[1012350000, "0.00E+00"], [1012350000, "0.00000E+00"], [1012350000, "0.0000000000E+00"], [1012350000, "##0.0E+0"], [201012000000, "0.00E+00"], [201012000000, "General"], [201012340000, "General"]];
    const whole: [number, string][] = [[1012345678, "0.00E+00"], [1012345000, "0.00E+00"], [201012345678, "0.00E+00"], [201012345678, "General"], [1012350000, "General"], [1012350000, "0"]];
    const sheet = XLSX.utils.aoa_to_sheet([["Name", "Phone"], ...[...cells, ...whole].map(([value], at) => [`Shop ${at}`, value])]);
    [...cells, ...whole].forEach(([, format], at) => (sheet[`B${at + 2}`].z = format));
    for (const type of ["xlsx", "xls"] as const) {
      const rows = cellsOf(read(`a.${type}`, book({ Leads: sheet }, type))[0]!).slice(1);
      const readAll = rows.map((row) => readRow([...row, "hoda@shop.test"], { businessName: 0, phone: 1, email: 2 }));
      expect(readAll.slice(0, cells.length), type).toEqual(cells.map(() => ({ wrong: [{ field: "phone", reason: "unreadable" }] })));
      for (const [at, [value]] of whole.entries()) expect(readAll[cells.length + at], `${type} ${whole[at]}`).toMatchObject({ lead: { phone: { key: String(value).replace(/^1/, "201") } } });
    }
  });

  it("refuses a phone that Excel took for a sum", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["Name", "Phone"], ["Hoda", -1012345658], ["Mona", 0]]);
    sheet.B3 = { t: "n", v: -1012345658, f: "+20-1012345678" };
    for (const type of ["xlsx", "xls"] as const)
      for (const row of cellsOf(read(`a.${type}`, book({ Leads: sheet }, type))[0]!).slice(1)) expect(readRow(row, { businessName: 0, phone: 1 })).toEqual({ wrong: [{ field: "phone", reason: "unreadable" }] });
  });

  it("says when rows are too far down to be read", () => {
    const far = (row: number): XLSX.WorkSheet => ({ A1: { t: "s", v: "Name" }, [`A${row}`]: { t: "s", v: "late" }, "!ref": `A1:A${row}` });
    for (const type of ["xlsx", "xls"] as const) {
      const sheets = read(`a.${type}`, book({ Near: far(20_000), Far: far(20_001) }, type));
      expect(sheets.map(({ name, isCut, rows }) => [name, isCut, rows.length]), type).toEqual([["Near", false, 2], ["Far", true, 1]]);
    }
  });

  it("says it also when the file gives a wrong size, or none", () => {
    const sheet = (last: number): XLSX.WorkSheet => ({ A1: { t: "s", v: "Name" }, A2: { t: "s", v: "near" }, [`A${last}`]: { t: "s", v: "late" }, "!ref": `A1:A${last}` });
    const sized = (last: number, dimension: string) => {
      const zip = XLSX.CFB.read(book({ Leads: sheet(last) }), { type: "buffer" });
      const path = "/xl/worksheets/sheet1.xml";
      const xml = new TextDecoder().decode(Uint8Array.from(XLSX.CFB.find(zip, path)!.content as number[]));
      expect(xml).toContain("<dimension");
      XLSX.CFB.utils.cfb_add(zip, path, utf8(xml.replace(/<dimension[^>]*>/, dimension)));
      return new Uint8Array(XLSX.CFB.write(zip, { fileType: "zip", type: "buffer" }) as unknown as ArrayBuffer);
    };
    for (const dimension of ["", '<dimension ref="A1"/>', '<dimension ref="A1:A2"/>']) {
      expect(read("a.xlsx", sized(25_000, dimension))[0], dimension).toMatchObject({ isCut: true, rows: [{ row: 1 }, { row: 2 }] });
      expect(read("a.xlsx", sized(20_000, dimension))[0], dimension).toMatchObject({ isCut: false, rows: [{ row: 1 }, { row: 2 }, { row: 20_000 }] });
    }
  });

  it("refuses a phone in a cell with a date's format", () => {
    const cells: [number, string][] = [[1012345678, "yyyy-mm-dd"], [201012345678, "m/d/yy"], [-1012345658, "yyyy-mm-dd"], [45631, "yyyy-mm-dd"], [45631, "yyyymmdd"], [45631, "dd.mm.yyyy"], [45631, "yyyy mm dd"]];
    const sheet = XLSX.utils.aoa_to_sheet([["Name", "Phone"], ...cells.map(([value], at) => [`Shop ${at}`, value])]);
    cells.forEach(([, format], at) => (sheet[`B${at + 2}`].z = format));
    for (const type of ["xlsx", "xls"] as const)
      for (const [at, row] of cellsOf(read(`a.${type}`, book({ Leads: sheet }, type))[0]!).slice(1).entries())
        for (const country of ["20", "965", "216"] as const) expect(readRow([...row, "hoda@shop.test"], { businessName: 0, phone: 1, email: 2 }, country), `${type} ${cells[at]} ${row[1]}`).toEqual({ wrong: [{ field: "phone", reason: "unreadable" }] });
  });

  it("knows its hidden and filtered rows, and keeps them", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["Name"], ["Hoda"], ["Mona"], [], ["Ali"]]);
    sheet["!rows"] = [{}, {}, { hidden: true }, { hidden: true }, { hidden: true }];
    // The library writes no hidden rows into an .xls, though it reads them.
    const [made] = read("a.xlsx", book({ Leads: sheet }));
    expect([made!.rows.map(({ row }) => row), made!.hidden]).toEqual([[1, 2, 3, 5], [3, 5]]);
  });

  it("keeps the numbers of the rows past empty ones, and offers every sheet with something in it", () => {
    const sheets = read("a.xlsx", book({ Empty: [[]], Cairo: [["Shops of Cairo"], [], ["Name", "Phone"], [], ["Hoda", 1012345678]], Giza: [["x"]] }));
    expect(sheets.map(({ name }) => name)).toEqual(["Cairo", "Giza"]);
    expect(sheets[0]!.rows.map(({ row }) => row)).toEqual([1, 3, 5]);
    expect(findHeader(sheets[0]!.rows)).toBe(1);
  });

  it("is text for dates, and names an error", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["a", "b", "c"]]);
    sheet.A2 = { t: "n", v: 46000, z: "yyyy-mm-dd" };
    sheet.B2 = { t: "e", v: 0x2a };
    sheet.C2 = { t: "s", v: "x" };
    sheet["!ref"] = "A1:C2";
    expect(cellsOf(read("a.xlsx", book({ Leads: sheet }))[0]!)[1]).toEqual(["2025/12/09", "#N/A", "x"]);
  });

  it("has the same days in a workbook that counts them from 1904", () => {
    const sheet = XLSX.utils.aoa_to_sheet([["a", "b"], [0, 0]]);
    sheet.A2 = { t: "n", v: 46000 - 1462, z: "yyyy-mm-dd" };
    sheet.B2 = { t: "n", v: 46000 - 1462, z: "d mmm yyyy" };
    const made = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(made, sheet, "Leads");
    made.Workbook = { WBProps: { date1904: true } };
    for (const type of ["xlsx", "xls"] as const) {
      const bytes = new Uint8Array(XLSX.write(made, { bookType: type, type: "array" }) as ArrayBuffer);
      expect(cellsOf(read(`a.${type}`, bytes)[0]!)[1], type).toEqual(["2025/12/09", "9 Dec 2025"]);
    }
  });

  it("of 5,000 rows comes in whole; one more says so", () => {
    const rows = (count: number) => [["Title"], ["Name", "Phone"], ...Array.from({ length: count }, (_, index) => [`Shop ${index}`, 1_000_000_000 + index])];
    expect(read("a.xlsx", book({ Leads: rows(5000) }))[0]).toMatchObject({ tooMany: false, rows: { length: 5002 } });
    expect(read("a.xlsx", book({ Leads: rows(6000) }))[0]!.tooMany).toBe(true);
  });
});

describe("a CSV", () => {
  it("in UTF-8, Windows-1256 and Excel's Unicode text is the same", () => {
    const text = "الاسم\tالهاتف\nهدى\t01012345678";
    const arabic = Uint8Array.from([0xc7, 0xe1, 0xc7, 0xd3, 0xe3, 9, 0xc7, 0xe1, 0xe5, 0xc7, 0xca, 0xdd, 10, 0xe5, 0xcf, 0xec, 9, ...utf8("01012345678")]);
    const wide = new Uint8Array([0xff, 0xfe, ...new Uint8Array(Uint16Array.from([...text].map((char) => char.charCodeAt(0))).buffer)]);
    for (const bytes of [utf8(text), utf8(`\uFEFF${text}`), arabic, wide]) {
      const rows = cellsOf(read("a.csv", bytes)[0]!);
      expect(rows).toEqual([["الاسم", "الهاتف"], ["هدى", "01012345678"]]);
      expect(guessColumns(rows[0]!)).toEqual({ businessName: 0, phone: 1 });
    }
  });
});

describe("a file that can't be read", () => {
  it("says why", () => {
    const error = (name: string, bytes: Uint8Array) => {
      const file = readSheets(name, bytes);
      return file.ok ? null : file.error;
    };
    const xlsx = book({ Leads: [["a"]] });
    expect(error("a.csv", xlsx)).toBe("not_its_name");
    expect(error("a.xlsx", utf8("name,phone"))).toBe("not_its_name");
    expect(error("a.pdf", xlsx)).toBe("unsupported");
    expect(error("a.xlsx", xlsx.slice(0, 200))).toBe("unreadable");
    expect(error("a.xlsx", new Uint8Array([0x50, 0x4b, 3, 4, 1, 2, 3]))).toBe("unreadable");
    expect(error("a.csv", utf8("\n,,\n"))).toBe("empty");
    expect(error("a.csv", new Uint8Array())).toBe("empty");
    expect(error("a.csv", new Uint8Array(5 * 1024 * 1024 + 1))).toBe("too_big");
  });
});

describe("a file we write", () => {
  it("holds every cell as text, never as a formula", () => {
    const cells = ["=1+1", "+201012345678", "-5", "@SUM(A1)", "\tx", "\rx", "=HYPERLINK(\"http://x.test\")", "01012345678", "هدى", ""];
    const bytes = new Uint8Array(textSheet(cells.map((_, at) => `=C${at}`), [cells]));
    const sheet = XLSX.read(bytes, { cellFormula: true, cellNF: true }).Sheets.Leads!;
    const all = Object.entries(sheet).filter(([address]) => !address.startsWith("!")).map(([, cell]) => cell as XLSX.CellObject);
    for (const cell of all) expect([cell.t, cell.f]).toEqual(["s", undefined]);
    // And it can be imported again.
    expect(cellsOf(read("a.xlsx", bytes)[0]!)[1]!.slice(0, 4)).toEqual(cells.slice(0, 4));
  });
});
