import { COUNTRIES } from '../places/data/countries'
import type { StoreAddress } from './store-address.lib'

/** The store address with its country's name. Server code: it holds every country's name. */

const isArabic = (locale: string) => locale.startsWith('ar')

/** Every country for a select, in the page's language, Egypt first. */
export function countryOptions(locale: string): { code: string; name: string }[] {
  return COUNTRIES.map(([code, nameAr, nameEn]) => ({ code, name: isArabic(locale) ? nameAr : nameEn }))
}

/**
 * One line for shoppers, in the page's language. Null without a street or a
 * city: a country alone is not an address.
 */
export function formatStoreAddress(address: StoreAddress | null | undefined, locale: string): string | null {
  if (!address || (!address.line && !address.city)) return null
  const country = address.country ? COUNTRIES.find(([code]) => code === address.country) : undefined
  const parts = [
    address.line,
    address.apartment,
    address.city,
    [address.state, address.postalCode].filter(Boolean).join(' '),
    country && (isArabic(locale) ? country[1] : country[2]),
  ]
  return parts.filter(Boolean).join(isArabic(locale) ? '، ' : ', ')
}
