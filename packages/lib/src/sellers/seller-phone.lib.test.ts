import { describe, expect, it } from "vitest";
import { PHONE_COUNTRIES, currencyForSellerPhone, detectPhoneCountry, parseSellerPhone, toPhoneCountry } from "./seller-phone.lib";
import { signupInputSchema } from "./signup.lib";

describe("parseSellerPhone", () => {
  it.each(["+967 730 102 337", "00967730102337", "967730102337", "+٩٦٧ ٧٣٠ ١٠٢ ٣٣٧"])("reads %s as Yemeni from any country", (text) => {
    expect(parseSellerPhone(text)).toMatchObject({ value: "+967730102337", country: "YE" });
    expect(parseSellerPhone(text, "SA")).toMatchObject({ value: "+967730102337", country: "YE" });
  });

  it("reads a local number in the chosen country", () => {
    expect(parseSellerPhone("730102337", "YE")?.value).toBe("+967730102337");
    expect(parseSellerPhone("0501234567", "SA")?.value).toBe("+966501234567");
    expect(parseSellerPhone("730102337", "EG")).toBeNull();
  });

  it.each(["01012345678", "1012345678", "+20 101 234 5678", "00201012345678", "201012345678", "٠١٠١٢٣٤٥٦٧٨"])(
    "keeps the stored Egyptian form for %s",
    (text) => expect(parseSellerPhone(text)).toMatchObject({ value: "01012345678", country: "EG" }),
  );

  it("reads an Egyptian mobile typed while another country is chosen", () => {
    expect(parseSellerPhone("01012345678", "YE")?.value).toBe("01012345678");
  });

  it.each(["", "0123", "01312345678", "0223456789", "+967 73", "abc", "+9677301023370000"])("refuses %j", (text) => {
    expect(parseSellerPhone(text)).toBeNull();
  });

  it("gives a value and a national form that read back the same", () => {
    for (const text of ["+967730102337", "+12025550123", "+447911123456", "01012345678", "+393123456789"]) {
      const phone = parseSellerPhone(text)!;
      expect(parseSellerPhone(phone.value)).toEqual(phone);
      expect(parseSellerPhone(phone.national, phone.country)).toEqual(phone);
      expect(signupInputSchema.parse({ subdomain: "abc", phone: phone.value }).phone).toBe(phone.value);
    }
  });
});

it("detects the country while the number is typed", () => {
  expect(detectPhoneCountry("+967")).toBe("YE");
  expect(detectPhoneCountry("00966 5")).toBe("SA");
  expect(detectPhoneCountry("0101")).toBeNull();
});

it("leaves Israel out of the list, detection and accepted numbers", () => {
  expect(PHONE_COUNTRIES).not.toContain("IL");
  expect(PHONE_COUNTRIES).toContain("PS");
  expect(toPhoneCountry("IL")).toBe("EG");
  expect(detectPhoneCountry("+972")).toBeNull();
  expect(parseSellerPhone("+972501234567")).toBeNull();
  expect(parseSellerPhone("+970599123456")?.country).toBe("PS");
});

it("falls back to Egypt for an unknown country", () => {
  expect(toPhoneCountry("YE")).toBe("YE");
  expect(toPhoneCountry("ZZ")).toBe("EG");
  expect(toPhoneCountry(null)).toBe("EG");
});

it("starts a store in its seller's currency, or dollars when stores can't use it", () => {
  expect(currencyForSellerPhone("01012345678")).toBe("EGP");
  expect(currencyForSellerPhone("+966501234567")).toBe("SAR");
  expect(currencyForSellerPhone("+393123456789")).toBe("EUR");
  expect(currencyForSellerPhone("+967730102337")).toBe("USD");
});
