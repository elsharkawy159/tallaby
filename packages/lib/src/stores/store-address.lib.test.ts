import { describe, expect, it } from 'vitest'
import { cleanStoreAddress, readStoreAddress, storeAddressSchema } from './store-address.lib'
import { countryOptions, formatStoreAddress } from './store-address-text.lib'

describe('store address', () => {
  const address = { line: '12 Tahrir St', apartment: 'Floor 3', city: 'Dokki', state: 'Giza', postalCode: '12611', country: 'EG' }

  it('reads as one line in the page language', () => {
    expect(formatStoreAddress(address, 'en')).toBe('12 Tahrir St, Floor 3, Dokki, Giza 12611, Egypt')
    expect(formatStoreAddress({ city: 'الدقي', country: 'EG' }, 'ar')).toBe('الدقي، مصر')
  })

  it('shows nothing without a street or a city', () => {
    expect(formatStoreAddress({ country: 'EG' }, 'en')).toBeNull()
    expect(formatStoreAddress({ state: 'Giza', postalCode: '1' }, 'en')).toBeNull()
    expect(formatStoreAddress(null, 'en')).toBeNull()
  })

  it('refuses a country name and unknown keys', () => {
    expect(storeAddressSchema.safeParse({ country: 'Egypt' }).success).toBe(false)
    expect(storeAddressSchema.safeParse({ country: 'EG/CAIRO' }).success).toBe(false)
    expect(storeAddressSchema.safeParse({ line: 'x', note: 'y' }).success).toBe(false)
  })

  it('lists countries in the page language, Egypt first', () => {
    expect(countryOptions('ar')[0]).toEqual({ code: 'EG', name: 'مصر' })
    expect(countryOptions('en')[0]).toEqual({ code: 'EG', name: 'Egypt' })
  })

  it('reads a saved contact safely', () => {
    expect(readStoreAddress({ phone: '01', address })).toEqual(address)
    expect(readStoreAddress({ address: { line: '', city: 'Dokki' } })).toEqual({ city: 'Dokki' })
    expect(readStoreAddress({ address: 'text' })).toBeNull()
    expect(readStoreAddress(null)).toBeNull()
    expect(cleanStoreAddress({ line: '', country: undefined })).toBeNull()
  })
})
