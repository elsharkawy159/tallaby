import type { AddressData } from '@workspace/lib/address'

/** What the Arabic invoice shows. Also typed by the WhatsApp message catalog (packages/lib/scripts). */
export interface InvoiceData {
  order: {
    id: string
    orderNumber: string
    status: string
    paymentStatus: string
    paymentMethod: string
    subtotal: string | number
    shippingCost: string | number | null
    discountAmount: string | number | null
    totalAmount: string | number
    createdAt: string | null
    notes: string | null
  }
  orderItems: Array<{
    id: string
    productName: string
    variantName: string | null
    quantity: number
    price: string | number
    subtotal: string | number
  }>
  customer: {
    fullName: string
    phone: string | null
  }
  address: AddressData | null
}
