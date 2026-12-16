import { describe, expect, it } from 'vitest'

import { normalizeGovernorate } from './governorate.lib'
import { FREE_DELIVERY_MIN_SUBTOTAL } from './shipping-rates'
import {
  applyShippingFeesAndRound,
  calculateCartWeightGrams,
  calculateLocationShippingCost,
  calculateRawShippingAmount,
  calculateSellerFreeDeliveryDiscount,
  cartQualifiesForProductFreeDelivery,
  getThresholdShippingDiscount,
  getWeightExtraCharge,
} from './shipping.lib'

describe('normalizeGovernorate', () => {
  it('normalizes English governorate names', () => {
    expect(normalizeGovernorate('Cairo Governorate')).toBe('CAIRO')
    expect(normalizeGovernorate('giza')).toBe('GIZA')
    expect(normalizeGovernorate('Alexandria')).toBe('ALEXANDRIA')
  })

  it('normalizes alternate spellings from the rate sheet', () => {
    expect(normalizeGovernorate('Louxor')).toBe('LUXOR')
    expect(normalizeGovernorate('Souhage')).toBe('SOHAG')
    expect(normalizeGovernorate('Nourth Sinai')).toBe('NORTH SINAI')
    expect(normalizeGovernorate('New Vallley')).toBe('NEW VALLEY')
    expect(normalizeGovernorate('Domitta')).toBe('DAMIETTA')
    expect(normalizeGovernorate('Bani Swief')).toBe('BENI SUEF')
    expect(normalizeGovernorate('Menia')).toBe('MINYA')
    expect(normalizeGovernorate('Behira')).toBe('BEHEIRA')
    expect(normalizeGovernorate('Monoufia')).toBe('MONUFIA')
  })

  it('normalizes Arabic governorate names', () => {
    expect(normalizeGovernorate('القاهرة')).toBe('CAIRO')
    expect(normalizeGovernorate('الجيزة')).toBe('GIZA')
  })

  it('normalizes geocoder-style spellings seen in live address data', () => {
    // "Al Qalyubiya" — the exact user_addresses.state value on a live order;
    // previously fell through to null and blocked Egypt Post assignment.
    expect(normalizeGovernorate('Al Qalyubiya')).toBe('QALIUBIA')
  })

  it('returns null for empty or unknown values', () => {
    expect(normalizeGovernorate('')).toBeNull()
    expect(normalizeGovernorate(undefined)).toBeNull()
  })
})

describe('applyShippingFeesAndRound', () => {
  it('applies 14% fees and rounds down to the nearest 5', () => {
    expect(applyShippingFeesAndRound(55)).toBe(60)
    expect(applyShippingFeesAndRound(110)).toBe(125)
    expect(applyShippingFeesAndRound(69)).toBe(75)
  })
})

describe('getWeightExtraCharge', () => {
  it('charges only for weight beyond the first 1 kg tier', () => {
    expect(getWeightExtraCharge(999)).toBe(0)
    expect(getWeightExtraCharge(1000)).toBe(0)
    expect(getWeightExtraCharge(1001)).toBe(7)
    expect(getWeightExtraCharge(2500)).toBe(14)
  })
})

describe('calculateCartWeightGrams', () => {
  it('defaults missing product weight to 1 kg per item', () => {
    expect(
      calculateCartWeightGrams([
        { quantity: 2, product: { productType: 'physical' } },
      ]),
    ).toBe(2000)
  })

  it('reads lb and oz weights instead of treating them as kg', () => {
    expect(
      calculateCartWeightGrams([
        { quantity: 1, product: { productType: 'physical', dimensions: { weight: 2, weightUnit: 'lb' } } },
        { quantity: 1, product: { productType: 'physical', dimensions: { weight: 16, weightUnit: 'oz' } } },
      ]),
    ).toBe(907 + 454)
  })

  it('uses dimensions.weight with kg units', () => {
    expect(
      calculateCartWeightGrams([
        {
          quantity: 1,
          product: {
            productType: 'physical',
            dimensions: { weight: 0.5, weightUnit: 'kg' },
          },
        },
      ]),
    ).toBe(500)
  })

  it('ignores digital items', () => {
    expect(
      calculateCartWeightGrams([
        { quantity: 1, product: { productType: 'digital' } },
      ]),
    ).toBe(0)
  })
})

describe('calculateRawShippingAmount', () => {
  it('combines base rate and weight surcharge', () => {
    expect(calculateRawShippingAmount('Giza', 2300)).toBe(69)
  })

  it('uses fallback base rate for unknown governorates', () => {
    expect(calculateRawShippingAmount('Unknown Place', 500)).toBe(110)
  })
})

describe('calculateLocationShippingCost', () => {
  const physicalItem = {
    quantity: 1,
    price: 250,
    product: {
      productType: 'physical' as const,
      freeDelivery: false,
      dimensions: { weight: 1, weightUnit: 'kg' },
    },
  }

  it('returns 0 for digital-only carts', () => {
    expect(
      calculateLocationShippingCost({
        items: [{ quantity: 1, product: { productType: 'digital' } }],
        destinationState: 'Cairo',
      }),
    ).toBe(0)
  })

  it('always calculates shipping even when product freeDelivery is true', () => {
    expect(
      calculateLocationShippingCost({
        items: [
          {
            quantity: 1,
            price: 250,
            product: {
              productType: 'physical',
              freeDelivery: true,
              dimensions: { weight: 1, weightUnit: 'kg' },
            },
          },
        ],
        destinationState: 'Giza',
        cartSubtotal: 250,
      }),
    ).toBe(60)
  })

  it('calculates shipping below the 200 EGP threshold', () => {
    expect(
      calculateLocationShippingCost({
        items: [
          {
            quantity: 1,
            price: 100,
            product: {
              productType: 'physical',
              freeDelivery: true,
              dimensions: { weight: 1, weightUnit: 'kg' },
            },
          },
        ],
        destinationState: 'Giza',
        cartSubtotal: 100,
      }),
    ).toBe(60)
  })

  it('still calculates shipping when seller free_delivery is true (discount applied at checkout)', () => {
    const freeSellerItem = {
      quantity: 1,
      price: 200,
      sellerId: 'seller-free',
      product: {
        productType: 'physical' as const,
        freeDelivery: false,
        dimensions: { weight: 1, weightUnit: 'kg' },
        sellerId: 'seller-free',
        seller: { freeDelivery: true },
      },
    }

    expect(
      calculateLocationShippingCost({
        items: [freeSellerItem],
        destinationState: 'Giza',
        cartSubtotal: 200,
      }),
    ).toBe(60)
  })

  it('calculates location-based shipping for Cairo to Giza', () => {
    expect(
      calculateLocationShippingCost({
        items: [physicalItem],
        destinationState: 'Giza',
      }),
    ).toBe(60)
  })

  it('includes weight surcharge in the final amount', () => {
    expect(
      calculateLocationShippingCost({
        items: [
          {
            quantity: 1,
            product: {
              productType: 'physical',
              freeDelivery: false,
              dimensions: { weight: 2.3, weightUnit: 'kg' },
            },
          },
        ],
        destinationState: 'Giza',
      }),
    ).toBe(75)
  })

  it('returns null when destination address is not set yet', () => {
    expect(
      calculateLocationShippingCost({
        items: [physicalItem],
        destinationState: null,
      }),
    ).toBeNull()

    expect(
      calculateLocationShippingCost({
        items: [physicalItem],
        destinationState: undefined,
      }),
    ).toBeNull()

    expect(
      calculateLocationShippingCost({
        items: [physicalItem],
        destinationState: '   ',
      }),
    ).toBeNull()
  })

  it('sums per-seller shipping for multi-seller carts', () => {
    const sellerA = {
      quantity: 1,
      price: 150,
      sellerId: 'seller-a',
      product: {
        productType: 'physical' as const,
        freeDelivery: false,
        dimensions: { weight: 1, weightUnit: 'kg' },
        sellerId: 'seller-a',
        seller: { freeDelivery: false },
      },
    }
    const sellerB = {
      quantity: 1,
      price: 150,
      sellerId: 'seller-b',
      product: {
        productType: 'physical' as const,
        freeDelivery: false,
        dimensions: { weight: 1, weightUnit: 'kg' },
        sellerId: 'seller-b',
        seller: { freeDelivery: false },
      },
    }

    expect(
      calculateLocationShippingCost({
        items: [sellerA, sellerB],
        destinationState: 'Giza',
        cartSubtotal: 300,
      }),
    ).toBe(120)
  })
})

describe('calculateSellerFreeDeliveryDiscount', () => {
  const flaggedSeller = {
    quantity: 1,
    price: 100,
    sellerId: 'seller-free',
    product: {
      productType: 'physical' as const,
      freeDelivery: false,
      dimensions: { weight: 1, weightUnit: 'kg' },
      sellerId: 'seller-free',
      seller: { freeDelivery: true },
    },
  }
  const payingSeller = {
    quantity: 1,
    price: 100,
    sellerId: 'seller-paid',
    product: {
      productType: 'physical' as const,
      freeDelivery: false,
      dimensions: { weight: 1, weightUnit: 'kg' },
      sellerId: 'seller-paid',
      seller: { freeDelivery: false },
    },
  }

  it('waives the whole shipment when the only seller has free delivery', () => {
    const options = {
      items: [flaggedSeller],
      destinationState: 'Giza',
      cartSubtotal: 100,
    }

    expect(calculateLocationShippingCost(options)).toBe(60)
    expect(calculateSellerFreeDeliveryDiscount(options)).toBe(60)
  })

  it('waives only the flagged seller in a mixed cart', () => {
    const options = {
      items: [flaggedSeller, payingSeller],
      destinationState: 'Giza',
      cartSubtotal: 200,
    }

    expect(calculateLocationShippingCost(options)).toBe(120)
    expect(calculateSellerFreeDeliveryDiscount(options)).toBe(60)
  })

  it('covers the seller weight surcharge, not just the base rate', () => {
    expect(
      calculateSellerFreeDeliveryDiscount({
        items: [
          {
            ...flaggedSeller,
            product: {
              ...flaggedSeller.product,
              dimensions: { weight: 2.3, weightUnit: 'kg' },
            },
          },
        ],
        destinationState: 'Giza',
        cartSubtotal: 100,
      }),
    ).toBe(75)
  })

  it('returns 0 when no seller is flagged', () => {
    expect(
      calculateSellerFreeDeliveryDiscount({
        items: [payingSeller],
        destinationState: 'Giza',
        cartSubtotal: 100,
      }),
    ).toBe(0)
  })

  const freeProduct = {
    ...payingSeller,
    product: { ...payingSeller.product, freeDelivery: true },
  }

  it('waives the shipment when every item has product-level freeDelivery', () => {
    const options = {
      items: [freeProduct, { ...freeProduct, price: 50 }],
      destinationState: 'Giza',
      cartSubtotal: 150,
    }
    const cost = calculateLocationShippingCost(options)

    expect(cost).toBeGreaterThan(0)
    expect(calculateSellerFreeDeliveryDiscount(options)).toBe(cost)
  })

  it('returns 0 when only some of one seller\'s items have freeDelivery', () => {
    expect(
      calculateSellerFreeDeliveryDiscount({
        items: [freeProduct, payingSeller],
        destinationState: 'Giza',
        cartSubtotal: 200,
      }),
    ).toBe(0)
  })

  it('ignores digital items next to a free-delivery product', () => {
    expect(
      calculateSellerFreeDeliveryDiscount({
        items: [
          freeProduct,
          {
            ...payingSeller,
            product: { ...payingSeller.product, productType: 'digital' },
          },
        ],
        destinationState: 'Giza',
        cartSubtotal: 200,
      }),
    ).toBe(60)
  })

  it('still waives a flagged seller whose products are not flagged', () => {
    const options = {
      items: [flaggedSeller, { ...flaggedSeller, price: 50 }],
      destinationState: 'Giza',
      cartSubtotal: 150,
    }
    const cost = calculateLocationShippingCost(options)

    expect(cost).toBeGreaterThan(0)
    expect(calculateSellerFreeDeliveryDiscount(options)).toBe(cost)
  })

  it('returns 0 when the destination is unknown or the cart is digital-only', () => {
    expect(
      calculateSellerFreeDeliveryDiscount({
        items: [flaggedSeller],
        destinationState: null,
      }),
    ).toBe(0)

    expect(
      calculateSellerFreeDeliveryDiscount({
        items: [
          {
            ...flaggedSeller,
            product: { ...flaggedSeller.product, productType: 'digital' },
          },
        ],
        destinationState: 'Giza',
      }),
    ).toBe(0)
  })
})

describe('getThresholdShippingDiscount', () => {
  it('returns 0 while the free-delivery threshold is disabled', () => {
    expect(getThresholdShippingDiscount(199, 65)).toBe(0)
    expect(getThresholdShippingDiscount(FREE_DELIVERY_MIN_SUBTOTAL, 65)).toBe(0)
    expect(getThresholdShippingDiscount(FREE_DELIVERY_MIN_SUBTOTAL + 100, 130)).toBe(0)
  })

  it('returns 0 when shipping is unknown or zero', () => {
    expect(getThresholdShippingDiscount(FREE_DELIVERY_MIN_SUBTOTAL + 50, null)).toBe(0)
    expect(getThresholdShippingDiscount(FREE_DELIVERY_MIN_SUBTOTAL + 50, 0)).toBe(0)
  })
})

describe('cartQualifiesForProductFreeDelivery', () => {
  it('is false while the free-delivery threshold is disabled', () => {
    expect(
      cartQualifiesForProductFreeDelivery(
        [
          {
            quantity: 1,
            sellerId: 'seller-paid',
            product: {
              productType: 'physical',
              freeDelivery: false,
              sellerId: 'seller-paid',
              seller: { freeDelivery: false },
            },
          },
        ],
        FREE_DELIVERY_MIN_SUBTOTAL + 100,
      ),
    ).toBe(false)
  })

  it('is false below the threshold even when sellers offer free delivery', () => {
    expect(
      cartQualifiesForProductFreeDelivery(
        [
          {
            quantity: 1,
            sellerId: 'seller-a',
            product: {
              productType: 'physical',
              sellerId: 'seller-a',
              seller: { freeDelivery: true },
            },
          },
        ],
        100,
      ),
    ).toBe(false)
  })

  it('is false for digital-only carts', () => {
    expect(
      cartQualifiesForProductFreeDelivery(
        [{ quantity: 1, product: { productType: 'digital' } }],
        FREE_DELIVERY_MIN_SUBTOTAL,
      ),
    ).toBe(false)
  })
})
