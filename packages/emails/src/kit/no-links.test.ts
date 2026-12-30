import { describe, expect, it } from "vitest";
import { withoutContacts } from "./no-links.js";

describe("text other people wrote, in an email", () => {
  it.each([
    ["a domain", "evil.com"],
    ["a domain in a name", "Dr.Ahmed evil.shop"],
    ["a title's own domain", "dr.com"],
    ["a subdomain of a title", "dr.evil.com"],
    ["an address", "https://evil.test/a"],
    ["www", "www.shop"],
    ["an email", "me@example.com"],
    ["an Arabic domain", "متجر.مصر"],
    ["an Arabic domain with a vowel sign", "متجر.مَصر"],
    ["U+200C before the dot", "evil\u200C.com"],
    ["U+200C in a title", "Dr\u200C.Com"],
    ["U+FE0F before the dot", "evil\uFE0F.com"],
    ["U+200B in the ending", "evil.c\u200Bom"],
    ["U+3164 before the dot", "evil\u3164.com"],
    ["an ideographic dot", "evil。com"],
    ["a half-width ideographic dot", "evil｡com"],
    ["a full-width dot", "evil．com"],
    ["full-width letters", "ｅｖｉｌ．ｃｏｍ"],
    ["a full-width @", "me＠example"],
    ["a phone", "Call 01012345678"],
    ["a phone with spaces", "010 1234 5678"],
    ["a phone with slashes", "010/1234/5678"],
    ["a phone with underscores", "010_1234_5678"],
    ["a phone with commas", "010,1234,5678"],
    ["a phone with brackets", "+20 (10) 1234-5678"],
    ["a phone with brackets and dashes", "(010) - (1234) - (5678)"],
    ["a phone split by U+200C", "010\u200C1234\u200C5678"],
    ["a phone in Arabic digits", "٠١٠١٢٣٤٥٦٧٨"],
    ["a phone in Arabic digits, split", "٠١٠/١٢٣٤_٥٦٧٨"],
    ["a phone in Persian digits", "۰۱۰۱۲۳۴۵۶۷۸"],
    ["a phone in full-width digits", "０１０１２３４５６７８"],
    ["an ID number over two lines", "2980101\n1234567"],
  ])("refuses %s", (_, text) => {
    expect(withoutContacts(text)).toBeNull();
  });

  it.each([
    ["Lotus Store", "Lotus Store"],
    ["متجر لوتس 2026", "متجر لوتس 2026"],
    ["Shop 24/7", "Shop 24/7"],
    ["Offers from 99.50 to 199", "Offers from 99.50 to 199"],
    ["Kids 2 - 14", "Kids 2 - 14"],
    ["Beds 120 x 200, from EGP 4500", "Beds 120 x 200, from EGP 4500"],
    ["مقاسات 38 – 44", "مقاسات 38 – 44"],
    ["خصم 50% على 1200 جنيه", "خصم 50% على 1200 جنيه"],
    ["B.B.Q", "B.B.Q"],
    ["Noor & Co.", "Noor & Co."],
    ["Lotus. For you", "Lotus. For you"],
    // A space after a title's dot: easy to read, and no mail app makes a link of it.
    ["Dr.Ahmed Store", "Dr. Ahmed Store"],
    ["No.One Shop", "No. One Shop"],
    ["عيادة د.أحمد", "عيادة د. أحمد"],
    ["می\u200Cخواهم", "می\u200Cخواهم"],
    ["Lotus\u202E Store", "Lotus Store"],
    ["Line one\nLine two", "Line one\nLine two"],
  ])("lets %j through", (text, shown) => {
    expect(withoutContacts(text)).toBe(shown);
  });
});
