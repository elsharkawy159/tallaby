import { z } from 'zod'

/**
 * The store's own address (Store settings › General), kept in
 * `stores.contact.address` next to the phone, WhatsApp and email. Public: the
 * storefront shows it on policy pages and in the contact parts of the website.
 * No country names here: browser code imports this file (they are in
 * store-address-text.lib.ts).
 */
const part = (max: number) => z.string().trim().max(max).optional()

export const STORE_ADDRESS_MAX = { line: 200, apartment: 80, city: 80, state: 80, postalCode: 20 } as const

export const storeAddressSchema = z
  .object({
    /** Street and building. */
    line: part(STORE_ADDRESS_MAX.line),
    apartment: part(STORE_ADDRESS_MAX.apartment),
    city: part(STORE_ADDRESS_MAX.city),
    state: part(STORE_ADDRESS_MAX.state),
    postalCode: part(STORE_ADDRESS_MAX.postalCode),
    /** ISO 3166-1 alpha-2. */
    country: z
      .string()
      .regex(/^[A-Z]{2}$/)
      .optional(),
  })
  .strict()

export type StoreAddress = z.infer<typeof storeAddressSchema>

/** The address of a store's `contact` column, or null when there is none or it isn't valid. */
export function readStoreAddress(contact: unknown): StoreAddress | null {
  const value = contact && typeof contact === 'object' ? (contact as { address?: unknown }).address : null
  const parsed = storeAddressSchema.safeParse(value)
  return parsed.success ? cleanStoreAddress(parsed.data) : null
}

/** The filled parts only; null when nothing is filled. */
export function cleanStoreAddress(address: StoreAddress): StoreAddress | null {
  const filled = Object.entries(address).filter(([, value]) => value)
  return filled.length ? (Object.fromEntries(filled) as StoreAddress) : null
}
