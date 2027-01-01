import { parsePhoneNumberFromString } from "libphonenumber-js/max";
import { describe, expect, it } from "vitest";
import { emailKey, HAND_STATUSES, leadFields, LEAD_STATUSES, leadSearch, PHONE_COUNTRIES, phoneKey, phoneText, searchWords, storePhoneForms } from "./leads.lib";

describe("the key of a phone", () => {
  it("one phone in twelve writings is one key", () => {
    const writings = [
      "01012345678", "010 1234 5678", "010-1234-5678", "(010) 1234.5678", "+201012345678", "+20 10 1234 5678", "00201012345678", "201012345678",
      "٠١٠١٢٣٤٥٦٧٨", "+٢٠ ١٠ ١٢٣٤ ٥٦٧٨", "۰۱۰۱۲۳۴۵۶۷۸", "+20 (0)10 1234 5678", "+2 010 1234 5678",
      // A cell of Excel that lost its zero, as a number and as text.
      1012345678, "1012345678", 201012345678,
      // Copied with an invisible direction mark, a hard space or a long dash, or kept as text with an apostrophe.
      "\u202A+20 101 234 5678\u202C", "010\u00A01234\u00A05678", "010–1234–5678", "'01012345678", " 01012345678 ",
    ];
    for (const raw of writings) expect(phoneKey(raw), String(raw)).toBe("201012345678");
  });

  it("every Egyptian mobile company gets its zero back", () => {
    for (const start of [10, 11, 12, 15]) expect(phoneKey(Number(`${start}12345678`))).toBe(`20${start}12345678`);
  });

  it("a number that lost digits to Excel is refused, and so is anything unreadable", () => {
    for (const raw of [
      "1.01E+09", "1.01235E+09", "2.01012E+11", "1,01E+09", 101234567, "0101234567", "010123456789", 1012345678.5, -1012345678, 0, Number.NaN, Number.POSITIVE_INFINITY, 1e21,
      "", " ", "-", "+", "call me", "01012345678 / 01112345678", "01012345678 01112345678", "01012345678 ext 2", "=01012345678", "16789", "27654321",
      // Fifteen digits after a plus, a code no country has, and Egypt's with digits missing.
      "+1012345678", "+20101234567", "+0", null, undefined, {}, [], true, "0".repeat(50),
    ]) expect(phoneKey(raw), String(raw)).toBeNull();
  });

  it("a number that could be read in two ways is refused, never guessed", () => {
    for (const raw of [
      // One zero too many: nobody's number, also after 00.
      "001012345678", "001112345678", "+001012345678", "+11012345678",
      // A cell exported as a decimal: its zero isn't a digit of the phone.
      "101234567.0", "152345678.0", "1012345678.0", "101234567.00", "0101234567.0", "+20101234567.0", "101234.5670", "0.1012345678", "101234567٫0", "١٠١٢٣٤٥٦٧٫٠", "101234567,0",
      // Thousands.
      "1,012,345,678", "1٬012٬345٬678", "1'012'345'678",
      // Two numbers, or a number and the end of another.
      "0227654321 - 0227654322", "01012345678\n01112345678", "01012345678+01112345678", "0101234567-8", "0101234567 8", "010 1234567 8", "+966512345678-2", "+966512345678 12", "+96522345678 1234", "0227654321-2",
      // An extension.
      "0101234567 (8)", "+966 51 234 5678 (12)", "0227654321 x2", "0227654321#2", "+966512345678 ext. 2", "٠١٠١٢٣٤٥٦٧ داخلي ٨", "O1012345678", "01012345678a",
    ]) expect(phoneKey(raw), raw).toBeNull();
    // Written with dots, or in any groups, it is still one number.
    for (const raw of ["010.1234.5678", "010.12345678", "010 12 34 56 78", "0101234 5678", "+20101234 5678", "(+20) 10 1234 5678"]) expect(phoneKey(raw), raw).toBe("201012345678");
    for (const raw of ["+33 6 12 34 56 78", "+33 6.12.34.56.78", "+33-6-12-34-56-78"]) expect(phoneKey(raw), raw).toBe("33612345678");
  });

  it("the zero of calls inside a country is dropped after its code, but not where it belongs to the number", () => {
    for (const raw of ["+9660512345678", "+966 (0)512345678", "+966 05 1234 5678", "00966 0512345678", "+966 5 1234 5678", "+٩٦٦ ٠٥ ١٢٣٤ ٥٦٧٨"]) expect(phoneKey(raw), raw).toBe("966512345678");
    expect(phoneKey("+971 050 123 4567")).toBe("971501234567");
    expect(phoneKey("+218 091 234 5678")).toBe("218912345678");
    expect(phoneKey("+44 (0)20 7946 0958")).toBe("442079460958");
    expect(phoneKey("+39 06 6982 1234")).toBe("390669821234");
    expect(phoneKey("+225 07 12 34 56 78")).toBe("2250712345678");
  });

  it("a number of a country on the list has the length of that country's mobiles and landlines", () => {
    // A mobile and a landline of each. The library the seller's own phone is read with knows them too.
    for (const key of [
      "966512345678", "966112345678", "971501234567", "97142345678", "96550012345", "96522345678", "97433123456", "97444123456", "97336001234", "97317001234",
      "96892123456", "96823123456", "962790123456", "96262001234", "9647912345678", "96412345678", "96424123456", "9613123456", "9611123456", "9617212345", "970599123456", "97022234567",
      "963944567890", "963112345678", "96315234567", "967712345678", "96717123456", "9671234567", "218912345678", "218212345678", "249911231234", "249153123456", "21620123456", "21630010123",
      "213551234567", "21312345678", "212650123456", "212520123456", "905012345678", "902123456789", "447400123456", "442079460958", "4915123456789", "493012345678", "33612345678", "33123456789",
      "393123456789", "390212345678", "34612345678", "34912345678", "31612345678", "31101234567", "61412345678", "61212345678", "12125550100",
    ]) {
      expect(phoneKey(`+${key}`), key).toBe(key);
      // (The number for examples in America is nobody's.)
      if (key !== "12125550100") expect(parsePhoneNumberFromString(`+${key}`)?.isValid(), key).toBe(true);
      // Germany's and Italy's own numbers differ in length.
      if (/^(49|39)/.test(key)) continue;
      const code = /^(1|20|33|34|31|44|61|90|\d{3})/.exec(key)![0];
      const local = key.slice(code.length);
      for (const end of ["12", "101"]) for (const raw of [`+${key}${end}`, `+${code} ${local} - ${end}`, `+${code}-${local.slice(0, 2)}-${local.slice(2, 5)}-${local.slice(5)}-${end}`, `+${code} ${local.slice(0, 2)} ${local.slice(2, 5)} ${local.slice(5)} ${end}`])
        expect(phoneKey(raw), raw).toBeNull();
      // One digit more.
      expect([phoneKey(`+${key}-1`), phoneKey(`+${code} ${local.slice(0, 2)} ${local.slice(2)} - 1`)], key).toEqual([null, null]);
    }
    for (const raw of [
      "+966 11 234 5678 - 12", "+971 4 123 4567 - 101", "+971-4-123-4567-101", "+965 2234 5678 - 79", "+966 51 234 5678 12", "+971 4 234 5678 1", "+964 24 123456 7", "+49 30 1234567 - 12", "+49 30 1234 5678 12",
      "+96651234567", "+9665123456789", "+966 0051234567", "+96170 12345",
    ]) expect(phoneKey(raw), raw).toBeNull();
    // Another country keeps 8 to 15 digits.
    expect([phoneKey("+22790123456"), phoneKey("+35312345678"), phoneKey("+3531234")]).toEqual(["22790123456", "35312345678", null]);
  });

  it("one number in unusual groups is read, and so is a + that went to the end in right-to-left text", () => {
    for (const raw of ["201012345678+", "(20+) 1012345678", "20+ 1012345678", "20 10 1234 5678 +", "٢٠١٠١٢٣٤٥٦٧٨+", "01012345 678", "010 1234-5678", "010 1234 56-78"]) expect(phoneKey(raw), raw).toBe("201012345678");
    for (const raw of ["966512345678+", "(966+) 51 234 5678", "966+ 0512345678", "+9665123456 78"]) expect(phoneKey(raw), raw).toBe("966512345678");
    expect(phoneKey("0100 1234-567")).toBe("201001234567");
    expect(phoneKey("+961 70 123-456")).toBe("96170123456");
    expect(phoneKey("+216 71 123.456")).toBe("21671123456");
    expect(phoneKey("+90 532 123 45-67")).toBe("905321234567");
    expect(phoneKey("040 330 12-34")).toBe("20403301234");
    // Not a number with its code: what the + belongs to isn't sure.
    for (const raw of ["201012345678+2", "1012345678+", "227654321+", "966+512345678+", "+966+512345678", "01012345678+01112345678", "2+01012345678", "1.012.345.678"]) expect(phoneKey(raw), raw).toBeNull();
  });

  it("an Egyptian landline with one zero too many isn't another country's number", () => {
    for (const raw of ["00227654321", "0034876543", "00 2 27654321", "00403301234"]) expect(phoneKey(raw), raw).toBeNull();
    expect(phoneKey("0034912345678")).toBe("34912345678");
    expect(phoneKey("0022790123456")).toBe("22790123456");
  });

  it("a shop's landline is a phone, written with its area code", () => {
    for (const raw of ["0227654321", "02 2765 4321", "+20 2 27654321", "0020227654321", "+20 (02) 27654321", "٠٢٢٧٦٥٤٣٢١"]) expect(phoneKey(raw), raw).toBe("20227654321");
    expect(phoneKey("03 4876543")).toBe("2034876543");
    expect(phoneKey("+20 3 4876543")).toBe("2034876543");
    expect(phoneKey("040 3301234")).toBe("20403301234");
    // Without a zero it could be a number of another country, or one inside a city.
    for (const raw of [227654321, "227654321", 34876543, 403301234, 501234567, "02276543", "022765432100", "0101234567", "0151234567"]) expect(phoneKey(raw), String(raw)).toBeNull();
  });

  it("another country only with + or 00", () => {
    expect(phoneKey("+966 51 234 5678")).toBe("966512345678");
    expect(phoneKey("00966512345678")).toBe("966512345678");
    expect(phoneKey("+1 212 555 0100")).toBe("12125550100");
    for (const raw of ["966512345678", 966512345678, "0512345678"]) expect(phoneKey(raw), String(raw)).toBeNull();
  });

  it("has one list of the forms a store may keep it in", () => {
    expect(storePhoneForms("201012345678")).toEqual(["01012345678", "+201012345678", "201012345678"]);
    expect(storePhoneForms("966512345678")).toEqual(["+966512345678", "966512345678"]);
  });

  it("is written back as people of that country write it", () => {
    expect(["201012345678", "20227654321", "966512345678"].map(phoneText)).toEqual(["01012345678", "0227654321", "+966512345678"]);
    for (const key of ["201012345678", "20227654321", "2034876543", "966512345678"]) expect(phoneKey(phoneText(key))).toBe(key);
  });

  it("a short number and a second group that starts with 0 is refused", () => {
    for (const raw of ["1234567 - 040", "1234567 040", "20345678 02", "123 4567 - 040", "1234567 (040)"]) expect(phoneKey(raw), raw).toBeNull();
    // A whole number in groups may have one that starts with 0.
    for (const raw of ["010 1234 0567", "20 10 1234 0567", "10 1234 0567", "+20 10 1234 0567"]) expect(phoneKey(raw), raw).toBe("201012340567");
    expect(phoneKey("010 12 34 50 02")).toBe("201012345002");
    // Also without its first zero.
    for (const raw of ["100 1234 056", "10 0123 4056", "100-1234-056"]) expect(phoneKey(raw), raw).toBe("201001234056");
    expect(phoneKey("10 123 45 067")).toBe("201012345067");
    expect(phoneKey("501 234 056", "971")).toBe("971501234056");
    expect(phoneKey("6 12 34 56 07", "33")).toBe("33612345607");
    // But a number inside a city that starts with 20 isn't Egypt's code.
    for (const raw of ["2034 5678 02", "2034-5678-02", "20 345 678 02", "203 4567 040", "203-4567-040", "203 45 67 050", "(2034) 5678 02", "(203) 4567 040"]) expect(phoneKey(raw), raw).toBeNull();
    for (const [raw, key] of [["(02) 2765 4321", "20227654321"], ["(20) 10 1234 0567", "201012340567"], ["(100) 1234 056", "201001234056"]] as const) expect(phoneKey(raw), raw).toBe(key);
    expect(phoneKey("+20 3 4567 040")).toBe("2034567040");
  });

  it("a minus before the number is a sum or a mistake, never a phone", () => {
    for (const raw of [-1012345658, "-1012345658", "-01012345658", "-201012345658", " - 1012345658", "(-1012345658)", "( -01012345658", "+-201012345658", "-+201012345658", "\u200e-1012345658", "\u202b\u2013 01012345658", "\u22121012345658", "'-1012345658"])
      for (const country of ["20", "966"] as const) expect(phoneKey(raw, country), String(raw)).toBeNull();
    expect(phoneKey("-512345678", "966")).toBeNull();
    for (const raw of ["010-1234-5678", "+20-1012345678", "(+20)-1012345678"]) expect(phoneKey(raw), raw).toBe("201012345678");
  });

  it("a slash after the area code and one comma at the end are read; two numbers never are", () => {
    for (const raw of ["02/27654321", "02 / 27654321", "٠٢/٢٧٦٥٤٣٢١"]) expect(phoneKey(raw), raw).toBe("20227654321");
    for (const raw of ["01012345678,", "01012345678،", "1012345678 ,", "010/12345678"]) expect(phoneKey(raw), raw).toBe("201012345678");
    for (const raw of ["01012345678/01112345678", "01012345678,,", "01012345678,2", "02/27654321/22", "02/27654321-2", "101234567,", "27654321/02", "02/0227654321"]) expect(phoneKey(raw), raw).toBeNull();
  });

  it("Kuwait's business lines have seven digits", () => {
    for (const raw of ["+965 1 888 888", "+9651888888", "00965 1888888"]) expect(phoneKey(raw), raw).toBe("9651888888");
    for (const raw of ["+965 1888888 1", "+965 1 888 888 - 1", "+965 2234567"]) expect(phoneKey(raw), raw).toBeNull();
  });
});

describe("the key of a phone in a file of another country", () => {
  it("reads one without a code as that country's, in every writing, also without its zero", () => {
    for (const raw of ["0512345678", "512345678", 512345678, "05 1234 5678", "٠٥١٢٣٤٥٦٧٨", "966512345678", 966512345678, "051/2345678"]) expect(phoneKey(raw, "966"), String(raw)).toBe("966512345678");
    expect(phoneKey("011 234 5678", "966")).toBe("966112345678");
    expect(phoneKey("050 123 4567", "971")).toBe("971501234567");
    expect(phoneKey("04 234 5678", "971")).toBe("97142345678");
    expect(phoneKey("50012345", "965")).toBe("96550012345");
    expect(phoneKey("1888888", "965")).toBe("9651888888");
    expect(phoneKey("(212) 555-0100", "1")).toBe("12125550100");
    expect(phoneKey("06 6982 1234", "39")).toBe("390669821234");
    expect(phoneKey("0532 123 45 67", "90")).toBe("905321234567");
  });

  it("changes nothing for one with + or 00", () => {
    for (const country of ["20", "966", "90", "1"] as const) {
      expect(phoneKey("+201012345678", country)).toBe("201012345678");
      expect(phoneKey("0020 10 1234 5678", country)).toBe("201012345678");
      expect(phoneKey("+971 50 123 4567", country)).toBe("971501234567");
      expect(phoneKey("+97150123456", country)).toBeNull();
    }
  });

  it("refuses what isn't sure, and Egypt's numbers among them", () => {
    for (const raw of ["01012345678", 1012345678, "201012345678", "0227654321", "051234567", "05123456789", "5.12E+08", "512345678.0", "0512345678 2", "0512345678 - 12", "0512345678/0551234567", "00512345678", "5123456 07", "971501234567", "16789"])
      expect(phoneKey(raw, "966"), String(raw)).toBeNull();
    expect(phoneKey("01012345678", "90")).toBeNull();
    expect(phoneKey("01012345678", "44")).toBeNull();
    // Germany's lengths differ: with its code but no +, or without its zero, it could be another number.
    expect([phoneKey("491512345678", "49"), phoneKey("30123456", "49"), phoneKey("030 123456", "49")]).toEqual([null, null, "4930123456"]);
  });

  it("Egypt is the default", () => {
    for (const raw of ["01012345678", "0227654321", 1012345678, "0512345678", "+966512345678"]) expect(phoneKey(raw, "20"), String(raw)).toBe(phoneKey(raw));
  });

  it("every country of the list can be chosen", () => {
    expect(PHONE_COUNTRIES[0]).toBe("20");
    expect(new Set(PHONE_COUNTRIES).size).toBe(27);
  });
});

describe("the key of an email", () => {
  it("is the address in lower case, without what nobody sees", () => {
    for (const raw of ["Hoda@Shop.test", " hoda@shop.test ", "\u200Fhoda@shop.test", "mailto:hoda@shop.test"]) expect(emailKey(raw), raw).toBe("hoda@shop.test");
    for (const raw of ["", "hoda", "hoda@", "a@b.test, c@d.test", "Hoda <hoda@shop.test>", 5, null, undefined, `${"a".repeat(250)}@b.test`]) expect(emailKey(raw), String(raw)).toBeNull();
  });
});

describe("the words of a search", () => {
  it("fold what people write in several ways", () => {
    expect(searchWords("مكتبة الأُمَل", "Café O'Hara")).toBe("مكتبه الامل cafe o hara");
    expect(searchWords(null, null)).toBe("");
  });
  it("become the start of words, of a phone or of an email", () => {
    expect(leadSearch("  Hoda  Sh ")).toEqual({ words: "'hoda':* & 'sh':*", phone: null, email: null });
    expect(leadSearch("hoda@sh")).toEqual({ words: "'hoda':* & 'sh':*", phone: null, email: "hoda@sh" });
    // One of three digits or more, however it starts.
    for (const typed of ["0101", "+20 101", "+20 0101", "0020101", "20101", "101", "٠١٠١"]) expect(leadSearch(typed)?.phone, typed).toBe("20101");
    expect(leadSearch("01012345678")?.phone).toBe("201012345678");
    for (const typed of ["+9665", "+96605", "0096605"]) expect(leadSearch(typed)?.phone, typed).toBe("9665");
    expect(leadSearch("201012345678+")?.phone).toBe("201012345678");
    expect(leadSearch("02276")?.phone).toBe("202276");
    expect(leadSearch("01")?.phone).toBeNull();
    for (const nothing of ["", "  ", "!!", undefined, null]) expect(leadSearch(nothing)).toBeNull();
    // Nothing typed is ever part of the query's own language.
    expect(leadSearch("a' | b:* & !c")?.words).toBe("'a':* & 'b':* & 'c':*");
  });
});

describe("what is typed of a lead", () => {
  it("empties, tidies and refuses, naming the field and never the value", () => {
    const read = leadFields.parse({ businessName: " Hoda \n Shop ", contactName: "", email: "Hoda@Shop.test", phone: 1012345678, industry: "", city: null, website: "shop.test", socialLinks: ["instagram.com/hoda", ""], score: 90 });
    expect(read).toMatchObject({ businessName: "Hoda Shop", contactName: null, email: { text: "Hoda@Shop.test", key: "hoda@shop.test" }, phone: { text: "01012345678", key: "201012345678" }, industry: null, city: null, website: "https://shop.test/", socialLinks: ["https://instagram.com/hoda"], score: 90, note: null, nextFollowUp: null });
    for (const [field, value] of Object.entries({ email: "secret-hoda", phone: "1.01E+09", industry: "guns", website: "javascript:alert(1)", socialLinks: Array(6).fill("a.test"), score: 101, nextFollowUp: "2027-02-30", businessName: "x".repeat(101), owner: "x" })) {
      const answer = leadFields.safeParse({ [field]: value });
      expect(answer.success, field).toBe(false);
      expect(JSON.stringify(answer.error?.issues), field).not.toContain("secret-hoda");
    }
  });
});

it("invited, registered and paid are not among the statuses set by hand", () => {
  expect(LEAD_STATUSES.filter((status) => !HAND_STATUSES.includes(status))).toEqual(["invited", "registered", "paid"]);
});
