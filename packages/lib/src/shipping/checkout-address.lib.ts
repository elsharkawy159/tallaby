import { z } from 'zod'
import { normalizeCountryPhone, normalizeForeignPhone } from '../address/phone.lib'
import { childrenOf, EGYPT, getPlace, normalizePlaceText, resolveAddressPlace } from '../places'
import { GOVERNORATE_NAME_ALIASES, normalizeGovernorate } from './governorate.lib'

/**
 * The simple checkout form (ROADMAP.md F-64): one line of address, with the
 * governorate read from it. Pure; the server runs this before saving, so a
 * client can't choose a delivery price by sending a state.
 *
 * Anything unclear asks the customer, because a wrong guess bills a wrong price.
 */

export const CHECKOUT_ADDRESS_MAX = 200
export const CHECKOUT_ADDRESS_MIN = 5
const NAME_MAX = 100
const NAME_MIN_LETTERS = 4
const PHONE_RE = /^(?:\+20|20|0)?1[0125][0-9]{8}$/

export type GovernorateMatch =
  | { kind: 'one'; code: string; cityKey: string | null }
  | { kind: 'none' }
  | { kind: 'many'; codes: string[] }

/** A name right after these is a street, not where the customer lives ("شارع الجيزة"). */
const BEFORE_IS_STREET = /(?:^| )(?:شارع|ش|طريق|ميدان|كوبري|كورنيش|محور|عماره|برج|ابراج)(?: ال)? $/
/** The same in English, where the street word comes after ("Cairo Road"). */
const AFTER_IS_STREET = /^ (?:st|street|rd|road|sq|square|ave|avenue|bridge|tower|towers)(?: |$)/

type Term = { term: string; code: string }

/** Article and admin-word free forms of a name, as `normalizePlaceText` folds them. */
function termsOf(name: string): string[] {
  const folded = normalizePlaceText(name)
  const out = new Set([folded])
  const bare = folded.replace(/^(al|el|as|ash|ad) /, '').replace(/^ال(?=\S)/, '')
  if (bare.length >= 3) out.add(bare)
  return [...out].filter((t) => t.length >= 3)
}

let governorateTerms: Term[] | null = null
let cityTerms: (Term & { key: string })[] | null = null

function regionCode(key: string): string {
  return key.split('/')[1] ?? ''
}

function loadGovernorateTerms(): Term[] {
  if (governorateTerms) return governorateTerms
  const seen = new Map<string, string>()
  const add = (name: string, code: string) => {
    for (const term of termsOf(name)) if (!seen.has(term)) seen.set(term, code)
  }
  for (const region of childrenOf(EGYPT)) {
    const code = regionCode(region.key)
    add(region.nameAr, code)
    add(region.nameEn, code)
    for (const alias of region.aliases ?? []) add(alias, code)
  }
  for (const [alias, code] of Object.entries(GOVERNORATE_NAME_ALIASES)) add(alias, code)
  // Longest first, so "south sinai" is found before anything shorter inside it.
  governorateTerms = [...seen].map(([term, code]) => ({ term, code })).sort((a, b) => b.term.length - a.term.length)
  return governorateTerms
}

function loadCityTerms(): (Term & { key: string })[] {
  if (cityTerms) return cityTerms
  const out: (Term & { key: string })[] = []
  for (const region of childrenOf(EGYPT)) {
    for (const city of childrenOf(region.key)) {
      for (const name of [city.nameAr, city.nameEn, ...(city.aliases ?? [])]) {
        for (const term of termsOf(name)) out.push({ term, code: regionCode(region.key), key: city.key })
      }
    }
  }
  cityTerms = out.sort((a, b) => b.term.length - a.term.length)
  return cityTerms
}

/** Whole-word positions of `term` in ` text `, with what's before and after each. */
function findWord(padded: string, term: string): { before: string; after: string }[] {
  const needle = ` ${term} `
  const hits: { before: string; after: string }[] = []
  let at = padded.indexOf(needle)
  while (at !== -1) {
    hits.push({ before: padded.slice(0, at + 1), after: padded.slice(at + needle.length - 1) })
    at = padded.indexOf(needle, at + 1)
  }
  return hits
}

const isStreetName = (hit: { before: string; after: string }) =>
  BEFORE_IS_STREET.test(hit.before) || AFTER_IS_STREET.test(hit.after)

/** The governorate an address names, a city or area it names, or that it's unclear. */
export function matchGovernorateInText(text: string | null | undefined): GovernorateMatch {
  const folded = normalizePlaceText(text ?? '')
  if (!folded) return { kind: 'none' }
  let padded = ` ${folded} `

  const named = new Set<string>()
  for (const { term, code } of loadGovernorateTerms()) {
    const hits = findWord(padded, term)
    if (hits.length === 0) continue
    if (hits.some((hit) => !isStreetName(hit))) named.add(code)
    // Taken, so a shorter name inside it can't match too.
    padded = padded.split(` ${term} `).join('   ')
  }

  const citiesByRegion = new Map<string, string>()
  const fullText = ` ${folded} `
  for (const { term, code, key } of loadCityTerms()) {
    if (term.length < 4) continue
    const hits = findWord(fullText, term)
    if (hits.length === 0 || hits.every(isStreetName)) continue
    if (!citiesByRegion.has(code)) citiesByRegion.set(code, key)
  }

  if (named.size > 1) return { kind: 'many', codes: [...named] }
  if (named.size === 1) {
    const code = [...named][0]!
    const cityKey = citiesByRegion.get(code) ?? null
    // A city found only in other governorates contradicts the one named here.
    if (!cityKey && citiesByRegion.size > 0) return { kind: 'many', codes: [code, ...citiesByRegion.keys()] }
    return { kind: 'one', code, cityKey }
  }
  if (citiesByRegion.size === 1) {
    const [[code, cityKey]] = [...citiesByRegion] as [[string, string]]
    return { kind: 'one', code, cityKey }
  }
  if (citiesByRegion.size > 1) return { kind: 'many', codes: [...citiesByRegion.keys()] }
  return { kind: 'none' }
}

/** A value from the picker or the location button: only a real Egyptian governorate counts. */
export function validGovernorate(value: string | null | undefined): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  if (getPlace(`${EGYPT}/${trimmed}`)) return trimmed
  // Geocoder text ("Cairo Governorate", "محافظة القاهرة"): matched whole, never partly.
  const match = matchGovernorateInText(trimmed)
  if (match.kind === 'one' && !match.cityKey) return match.code
  const normalized = normalizeGovernorate(trimmed)
  return normalized && getPlace(`${EGYPT}/${normalized}`) && match.kind !== 'many' ? normalized : null
}

export type ResolvedGovernorate = { code: string; cityKey: string | null } | null

/**
 * The address's own text wins when it's clear. Otherwise the customer's picker,
 * then the location button's state. Null means the customer must choose.
 */
export function resolveCheckoutGovernorate(input: {
  address: string
  picked?: string | null
  locationState?: string | null
}): ResolvedGovernorate {
  const match = matchGovernorateInText(input.address)
  if (match.kind === 'one') return { code: match.code, cityKey: match.cityKey }
  const code = validGovernorate(input.picked) ?? validGovernorate(input.locationState)
  return code ? { code, cityKey: null } : null
}

/**
 * The governorate and area the customer picked from the lists. Only an exact
 * governorate code counts, and only an area of that governorate. With no area
 * picked, an area the address names inside that governorate still prices it.
 * Null when no governorate was picked, so the address text decides as before.
 */
export function resolvePickedPlace(
  governorate: string | null | undefined,
  cityKey: string | null | undefined,
  address: string,
): ResolvedGovernorate {
  const code = governorate?.trim()
  if (!code || getPlace(`${EGYPT}/${code}`)?.level !== 'region') return null
  const picked = cityKey?.trim()
  if (picked && picked.startsWith(`${EGYPT}/${code}/`) && getPlace(picked)?.level === 'city') {
    return { code, cityKey: picked }
  }
  const match = matchGovernorateInText(address)
  return { code, cityKey: match.kind === 'one' && match.code === code ? match.cityKey : null }
}

export const checkoutAddressInputSchema = z.object({
  fullName: z.string(),
  phone: z.string(),
  address: z.string(),
  governorate: z.string().nullish(),
  /** ISO code, only from the country choice of a store selling abroad (F-61e). Empty means Egypt. */
  country: z.string().max(2).nullish(),
  /** Outside Egypt: the picked place keys (`SA/RIYADH`, `SA/RIYADH/riyadh`). */
  regionKey: z.string().max(120).nullish(),
  cityKey: z.string().max(160).nullish(),
  locationState: z.string().max(100).nullish(),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
})
export type CheckoutAddressInput = z.input<typeof checkoutAddressInputSchema>

export type CheckoutAddressField = 'fullName' | 'phone' | 'address' | 'governorate' | 'region' | 'area'

/** What the store's checkout form asks for (F-194). The defaults are the form as it was. */
export type CheckoutAddressRules = {
  /** The governorate is hidden: an address that names none is saved without one. */
  governorateHidden?: boolean
  /** An area (a city abroad) must be picked, where the places have any. */
  areaRequired?: boolean
  /** A phone from any country, not only the address's. */
  anyPhone?: boolean
}

export type ParsedCheckoutAddress =
  | {
      ok: true
      value: {
        fullName: string
        phone: string
        addressLine1: string
        state: string
        city: string
        /** "Egypt", or the country's English name, which `resolveAddressPlace` reads back. */
        country: string
        /** The priced place: `EG/CAIRO/nasr-city`, `EG/CAIRO`, or the picked region or city abroad. */
        placeKey: string
        latitude: number | null
        longitude: number | null
      }
    }
  | { ok: false; errors: CheckoutAddressField[]; needsGovernorate: boolean }

/** The place's own name, which `resolveAddressPlace` can read back. */
function placeName(key: string, locale: string): string {
  const place = getPlace(key)
  if (!place) return ''
  return locale === 'ar' ? place.nameAr : place.nameEn
}

/**
 * The address of a store selling abroad (F-61e): the customer picks the region
 * and city from the places data. The names saved are the place's own, so
 * `resolveAddressPlace` finds the same place when the order is priced.
 */
function parseForeignAddress(
  input: z.output<typeof checkoutAddressInputSchema>,
  countryCode: string,
  locale: string,
  rules: CheckoutAddressRules,
): ParsedCheckoutAddress {
  const errors: CheckoutAddressField[] = []
  const country = getPlace(countryCode)
  const fullName = cleanName(input.fullName)
  if (!fullName) errors.push('fullName')

  const phone = normalizeCountryPhone(countryCode, input.phone) ?? (rules.anyPhone ? parseAnyPhone(input.phone) : null)
  if (!phone) errors.push('phone')

  const addressLine1 = input.address.trim().replace(/\s+/g, ' ')
  if (addressLine1.length < CHECKOUT_ADDRESS_MIN || addressLine1.length > CHECKOUT_ADDRESS_MAX) errors.push('address')

  // A country with no regions in the data has only its address line.
  const regions = childrenOf(countryCode)
  const region = regions.find((r) => r.key === input.regionKey) ?? null
  const city = region ? (childrenOf(region.key).find((c) => c.key === input.cityKey) ?? null) : null
  if (!country || country.level !== 'country') errors.push('address')
  if (regions.length > 0 && !region) errors.push('region')
  if (rules.areaRequired && region && !city && childrenOf(region.key).length > 0) errors.push('area')
  if (errors.length > 0 || !phone || !fullName) return { ok: false, errors, needsGovernorate: false }

  const name = (key: string | undefined) => (key ? placeName(key, locale) : '')
  const state = name(region?.key) || name(countryCode)
  return {
    ok: true,
    value: {
      fullName,
      phone,
      addressLine1,
      state,
      city: name(city?.key) || state,
      country: country!.nameEn,
      placeKey: city?.key ?? region?.key ?? countryCode,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
    },
  }
}

/** The name with its spaces tidied, or null when it isn't a real name. */
function cleanName(input: string): string | null {
  const name = input.trim().replace(/\s+/g, ' ')
  return name.length <= NAME_MAX && (name.match(/\p{L}/gu) ?? []).length >= NAME_MIN_LETTERS ? name : null
}

/** An Egyptian mobile as typed (spaces and Arabic digits removed), or null. */
function parseEgyptianPhone(input: string): string | null {
  const phone = input.replace(/[\s-]/g, '').replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
  return PHONE_RE.test(phone) ? phone : null
}

const parseAnyPhone = (input: string) => parseEgyptianPhone(input) ?? normalizeForeignPhone(input)

/** Checks the form and works out the columns `user_addresses` needs. */
export function parseCheckoutAddress(raw: unknown, locale: string, rules: CheckoutAddressRules = {}): ParsedCheckoutAddress {
  const parsed = checkoutAddressInputSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, errors: ['fullName', 'phone', 'address'], needsGovernorate: false }
  const input = parsed.data
  const countryCode = input.country?.toUpperCase() || EGYPT
  if (countryCode !== EGYPT) return parseForeignAddress(input, countryCode, locale, rules)

  const errors: CheckoutAddressField[] = []
  const fullName = cleanName(input.fullName)
  if (!fullName) errors.push('fullName')

  const phone = rules.anyPhone ? parseAnyPhone(input.phone) : parseEgyptianPhone(input.phone)
  if (!phone) errors.push('phone')

  const addressLine1 = input.address.trim().replace(/\s+/g, ' ')
  const addressOk = addressLine1.length >= CHECKOUT_ADDRESS_MIN && addressLine1.length <= CHECKOUT_ADDRESS_MAX
  if (!addressOk) errors.push('address')

  // Only an address worth saving asks for a governorate.
  const resolved = addressOk
    ? (resolvePickedPlace(input.governorate, input.cityKey, addressLine1) ??
      resolveCheckoutGovernorate({ address: addressLine1, picked: input.governorate, locationState: input.locationState }))
    : null
  const needsGovernorate = addressOk && !resolved && !rules.governorateHidden
  if (needsGovernorate) errors.push('governorate')
  if (rules.areaRequired && resolved && !resolved.cityKey && childrenOf(`${EGYPT}/${resolved.code}`).length > 0) errors.push('area')
  if (errors.length > 0 || !phone || !fullName) return { ok: false, errors, needsGovernorate }

  const placeKey = resolved ? (resolved.cityKey ?? `${EGYPT}/${resolved.code}`) : EGYPT
  return {
    ok: true,
    value: {
      fullName,
      phone,
      addressLine1,
      state: resolved?.code ?? '',
      city: resolved ? placeName(placeKey, locale) : '',
      country: 'Egypt',
      placeKey,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
    },
  }
}

/**
 * What a saved address lacks for this store's form (F-194), or null. The same
 * customer's addresses are shared between stores, so one saved where the
 * governorate was hidden, or with a foreign phone, may not do here.
 */
export function savedAddressProblem(
  address: { state?: string | null; city?: string | null; country?: string | null; addressLine1?: string | null; phone?: string | null },
  rules: CheckoutAddressRules,
): 'governorate' | 'area' | 'phone' | null {
  const place = resolveAddressPlace(address)
  if (place?.split('/')[0] === EGYPT) {
    if (!rules.governorateHidden && !address.state?.trim()) return 'governorate'
    if (!rules.anyPhone && normalizeForeignPhone(address.phone)?.startsWith('+')) return 'phone'
  }
  const region = place?.split('/').slice(0, 2).join('/')
  if (rules.areaRequired && place && region === place && place.includes('/') && childrenOf(place).length > 0) return 'area'
  return null
}

/** The customer of a pickup order, or of one with only digital products (F-108f): only a name and a phone, by the same rules. */
export function parseCheckoutContact(
  input: { fullName: unknown; phone: unknown },
  rules: Pick<CheckoutAddressRules, 'anyPhone'>,
  country: string = EGYPT,
): { ok: true; value: { fullName: string; phone: string } } | { ok: false; errors: ('fullName' | 'phone')[] } {
  const fullName = typeof input.fullName === 'string' ? cleanName(input.fullName) : null
  const typed = typeof input.phone === 'string' ? input.phone.slice(0, 40) : ''
  const phone =
    (country === EGYPT ? parseEgyptianPhone(typed) : normalizeCountryPhone(country, typed)) ?? (rules.anyPhone ? parseAnyPhone(typed) : null)
  if (fullName && phone) return { ok: true, value: { fullName, phone } }
  return { ok: false, errors: [...(fullName ? [] : ['fullName' as const]), ...(phone ? [] : ['phone' as const])] }
}

/** The one line the form shows for a saved address, from whichever columns it has. */
export function savedAddressLine(address: {
  addressLine1?: string | null
  addressLine2?: string | null
  city?: string | null
}): string {
  const line = [address.addressLine1, address.addressLine2]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join('، ')
  const city = address.city?.trim()
  if (!city) return line
  return normalizePlaceText(line).includes(normalizePlaceText(city)) ? line : `${line}، ${city}`
}
