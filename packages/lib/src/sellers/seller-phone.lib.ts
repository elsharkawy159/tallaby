/**
 * The seller's own mobile at signup, from any country. Pure, safe on the client.
 * Kept out of the `@workspace/lib/sellers` barrel so only signup loads the
 * libphonenumber metadata. Stored forms: `01XXXXXXXXX` for Egypt, as always,
 * and international form (`+967730102337`) for every other country.
 */
import { AsYouType, getCountries, getCountryCallingCode, isSupportedCountry, parsePhoneNumberFromString, type CountryCode, type PhoneNumber } from "libphonenumber-js/min";
import { DEFAULT_CURRENCY, type StoreCurrency } from "../utils/formatPrice";

export type PhoneCountry = CountryCode;

const EGYPT: PhoneCountry = "EG";
const EGYPT_LOCAL_MOBILE = /^01[0125]\d{8}$/;

/** Not offered, detected or accepted at signup (owner, 2026-12-03). */
const EXCLUDED_COUNTRY: PhoneCountry = "IL";

export const PHONE_COUNTRIES: readonly PhoneCountry[] = getCountries().filter((country) => country !== EXCLUDED_COUNTRY);
export const phoneCallingCode = (country: PhoneCountry) => `+${getCountryCallingCode(country)}`;

/** A country code from the request (or anything else) as a phone country; Egypt when unknown. */
export function toPhoneCountry(country: string | null | undefined): PhoneCountry {
  return country && isSupportedCountry(country) && country !== EXCLUDED_COUNTRY ? country : EGYPT;
}

const latinDigits = (text: string) => text.replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 0xf));

function accepted(phone: PhoneNumber | undefined): PhoneNumber | null {
  if (!phone?.isValid() || phone.country === EXCLUDED_COUNTRY) return null;
  // Egypt keeps its mobile-only rule: the number is used on WhatsApp.
  if (phone.countryCallingCode === "20" && !EGYPT_LOCAL_MOBILE.test(`0${phone.nationalNumber}`)) return null;
  return phone;
}

/**
 * Reads a number typed in any usual way: locally in `country`, with `+` or `00`,
 * with a bare country code (`967730…`), or an Egyptian mobile whatever the country.
 */
function readPhone(input: string, country: PhoneCountry): PhoneNumber | null {
  const text = latinDigits(input).trim();
  if (text.length > 40 || !/^[+()\d\s.-]+$/.test(text)) return null;
  const digits = text.replace(/\D/g, "");
  const international = () => accepted(parsePhoneNumberFromString(`+${digits.replace(/^00/, "")}`));
  if (text.startsWith("+") || digits.startsWith("00")) return international();
  return (
    accepted(parsePhoneNumberFromString(digits, country)) ??
    international() ??
    (EGYPT_LOCAL_MOBILE.test(digits) ? accepted(parsePhoneNumberFromString(digits, EGYPT)) : null)
  );
}

export type SellerPhone = {
  /** The stored form. */
  value: string;
  country: PhoneCountry;
  /** As people of that country write it, for the input. */
  national: string;
};

export function parseSellerPhone(input: string, country: PhoneCountry = EGYPT): SellerPhone | null {
  const phone = readPhone(input, country);
  if (!phone) return null;
  return {
    value: phone.countryCallingCode === "20" ? `0${phone.nationalNumber}` : phone.number,
    // Shared codes (+1, +44, …) can't always name one country: keep the chosen one when it fits.
    country: phone.country ?? (getCountryCallingCode(country) === phone.countryCallingCode ? country : firstCountryOf(phone)),
    national: phone.formatNational(),
  };
}

const firstCountryOf = (phone: PhoneNumber) => phone.getPossibleCountries()[0] ?? EGYPT;

/** The country of a number still being typed, once its `+` or `00` code names one; else null. */
export function detectPhoneCountry(input: string): PhoneCountry | null {
  const text = latinDigits(input).trim().replace(/^00/, "+");
  if (!text.startsWith("+")) return null;
  const typed = new AsYouType();
  typed.input(text);
  const country = typed.getCountry();
  return country && country !== EXCLUDED_COUNTRY ? country : null;
}

const COUNTRY_CURRENCY: Readonly<Partial<Record<PhoneCountry, StoreCurrency>>> = {
  EG: "EGP", SA: "SAR", AE: "AED", KW: "KWD", QA: "QAR", BH: "BHD", OM: "OMR", GB: "GBP",
  AT: "EUR", BE: "EUR", BG: "EUR", CY: "EUR", DE: "EUR", EE: "EUR", ES: "EUR", FI: "EUR", FR: "EUR", GR: "EUR", HR: "EUR",
  IE: "EUR", IT: "EUR", LT: "EUR", LU: "EUR", LV: "EUR", MT: "EUR", NL: "EUR", PT: "EUR", SI: "EUR", SK: "EUR",
};

/**
 * The currency a new seller's store starts in, from their phone's country. A
 * country whose currency stores can't use yet starts in dollars. The seller can
 * change it in Store settings › General.
 */
export function currencyForSellerPhone(phone: string): StoreCurrency {
  const parsed = parseSellerPhone(phone);
  return parsed ? (COUNTRY_CURRENCY[parsed.country] ?? "USD") : DEFAULT_CURRENCY;
}

/**
 * The country and number rules, in the shape the shared `PhoneInput`
 * (`@workspace/ui/components/phone-input`) takes. The UI package can't import
 * this module (this package already depends on it), so callers pass it in.
 */
export const PHONE_INPUT_ADAPTER = {
  countries: PHONE_COUNTRIES as readonly string[],
  callingCode: (country: string) => phoneCallingCode(country as PhoneCountry),
  detectCountry: (text: string): string | null => detectPhoneCountry(text),
  parse: (text: string, country: string) => parseSellerPhone(text, country as PhoneCountry),
};
