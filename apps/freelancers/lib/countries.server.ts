import { allCountries, placeLabel } from "@workspace/lib/places";
import { PHONE_COUNTRIES } from "@workspace/lib/sellers/phone";

export type CountryOption = { code: string; name: string };

const offered = new Set<string>(PHONE_COUNTRIES);

/** The countries a freelancer can pick: Egypt first, then by name in the page's language. */
export function countryOptions(locale: string): CountryOption[] {
  const options = allCountries()
    .filter((place) => offered.has(place.key))
    .map((place) => ({ code: place.key, name: placeLabel(place.key, locale) }));
  const rank = (option: CountryOption) => (option.code === "EG" ? 0 : 1);
  return options.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, locale));
}
