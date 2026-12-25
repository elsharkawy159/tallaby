import { formatPricePlain } from '@workspace/lib'
import { resolveGovernorateSelectValue } from '@workspace/lib/address'
import type { InvoiceData } from './invoice.types'

/** Arabic display names keyed by the canonical governorate value. */
const GOVERNORATE_AR: Record<string, string> = {
  CAIRO: 'القاهرة',
  GIZA: 'الجيزة',
  QALIUBIA: 'القليوبية',
  'KAFR EL SHEIKH': 'كفر الشيخ',
  SHARKIA: 'الشرقية',
  ALEXANDRIA: 'الإسكندرية',
  BEHEIRA: 'البحيرة',
  GHARBIA: 'الغربية',
  MONUFIA: 'المنوفية',
  DAMIETTA: 'دمياط',
  DAKAHLIA: 'الدقهلية',
  ISMAILIA: 'الإسماعيلية',
  SUEZ: 'السويس',
  'PORT SAID': 'بورسعيد',
  FAYOUM: 'الفيوم',
  'BENI SUEF': 'بني سويف',
  MINYA: 'المنيا',
  ASSIUT: 'أسيوط',
  SOHAG: 'سوهاج',
  QENA: 'قنا',
  ASWAN: 'أسوان',
  LUXOR: 'الأقصر',
  'RED SEA': 'البحر الأحمر',
  'MARSA MATROUH': 'مطروح',
  'NEW VALLEY': 'الوادي الجديد',
  'NORTH SINAI': 'شمال سيناء',
  'SOUTH SINAI': 'جنوب سيناء',
}

const ORDER_STATUS_AR: Record<string, string> = {
  pending: 'قيد الانتظار',
  payment_processing: 'قيد معالجة الدفع',
  confirmed: 'مؤكد',
  shipping_soon: 'جاري التجهيز للشحن',
  shipped: 'تم الشحن',
  out_for_delivery: 'قيد التوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
  refund_requested: 'طلب استرجاع',
  refunded: 'تم الاسترجاع',
  returned: 'مرتجع',
}

const PAYMENT_STATUS_AR: Record<string, string> = {
  pending: 'قيد الانتظار',
  authorized: 'مصرّح',
  paid: 'مدفوع',
  failed: 'فشل الدفع',
  refunded: 'تم الاسترجاع',
  partially_refunded: 'استرجاع جزئي',
  collected: 'تم التحصيل',
}

export function translateOrderStatus(status: string): string {
  return ORDER_STATUS_AR[status] ?? status
}

export function translatePaymentStatus(status: string): string {
  return PAYMENT_STATUS_AR[status] ?? status
}

export function getOrderStatusTone(status: string): string {
  switch (status) {
    case 'pending':
    case 'payment_processing':
      return 'bg-amber-50 text-amber-800 ring-amber-200'
    case 'confirmed':
    case 'shipping_soon':
      return 'bg-sky-50 text-sky-800 ring-sky-200'
    case 'shipped':
    case 'out_for_delivery':
      return 'bg-violet-50 text-violet-800 ring-violet-200'
    case 'delivered':
      return 'bg-emerald-50 text-emerald-800 ring-emerald-200'
    case 'cancelled':
    case 'failed':
      return 'bg-red-50 text-red-800 ring-red-200'
    case 'refund_requested':
    case 'refunded':
    case 'returned':
      return 'bg-slate-50 text-slate-700 ring-slate-200'
    default:
      return 'bg-slate-50 text-slate-700 ring-slate-200'
  }
}

function toLatinDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
}

/** Normalizes any Egyptian mobile spelling to `01XXXXXXXXX`, or null. */
function normalizeMobile(raw: string): string | null {
  let digits = toLatinDigits(raw).replace(/\D/g, '')
  if (digits.startsWith('0020')) digits = digits.slice(4)
  else if (digits.startsWith('20') && digits.length === 12) digits = digits.slice(2)
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`
  return /^01[0125]\d{8}$/.test(digits) ? digits : null
}

/** `01024715570` → `201024715570`, the form wa.me expects; null if invalid. */
export function toWhatsAppNumber(phone: string | null | undefined): string | null {
  const mobile = phone ? normalizeMobile(phone) : null
  return mobile ? `2${mobile}` : null
}

/** Order confirmation in the team's usual Egyptian-Arabic wording. */
export function buildWhatsAppOrderMessage(data: InvoiceData): string {
  const { order, orderItems, address } = data
  const price = (value: string | number | null) =>
    formatPricePlain(Number(value ?? 0), 'ar')

  const items = orderItems.map((item) => {
    const variant = item.variantName ? ` (${item.variantName})` : ''
    return `• ${item.quantity} ${item.productName}${variant} — ${price(item.subtotal)}`
  })

  const shipping = Number(order.shippingCost ?? 0)
  const discount = Number(order.discountAmount ?? 0)
  const isPaid =
    order.paymentStatus === 'paid' || order.paymentMethod === 'cash'

  const totals = [
    `المنتجات: ${price(order.subtotal)}`,
    `الشحن: ${shipping > 0 ? price(shipping) : 'مجاني'}`,
    discount > 0 ? `الخصم: -${price(discount)}` : '',
    `*الإجمالي: ${price(order.totalAmount)}*${isPaid ? ' (مدفوع)' : ' (الدفع عند الاستلام)'}`,
  ].filter(Boolean)

  const addressText = address
    ? [
        address.addressLine1,
        address.addressLine2,
        address.city,
        GOVERNORATE_AR[resolveGovernorateSelectValue(address.state)] ??
          address.state,
      ]
        .filter(Boolean)
        .join('، ')
    : ''

  return [
    'شكراً على طلبك من tallaby.com 🌟',
    `بأكد مع حضرتك الطلب رقم ${order.orderNumber}:`,
    '',
    ...items,
    '',
    ...totals,
    ...(addressText ? ['', `📍 العنوان: ${addressText}`] : []),
    ...(data.customer.phone ? [`📞 رقم التواصل: ${data.customer.phone}`] : []),
    '',
    'برجاء تأكيد البيانات، وشكراً لثقتك في طلبي 🙏',
  ].join('\n')
}

const INVOICE_EXPORT_WIDTH = 900

function waitForImages(root: HTMLElement): Promise<void> {
  const images = Array.from(root.querySelectorAll('img'))
  if (images.length === 0) return Promise.resolve()

  return Promise.all(
    images.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) {
            resolve()
            return
          }
          img.onload = () => resolve()
          img.onerror = () => resolve()
        }),
    ),
  ).then(() => undefined)
}

function prepareCloneForExport(element: HTMLElement): {
  wrapper: HTMLDivElement
  clone: HTMLElement
} {
  const wrapper = document.createElement('div')
  wrapper.setAttribute('aria-hidden', 'true')
  wrapper.style.cssText = [
    'position: fixed',
    'left: -12000px',
    'top: 0',
    `width: ${INVOICE_EXPORT_WIDTH}px`,
    'z-index: -1',
    'background: #ffffff',
    'overflow: visible',
  ].join(';')

  const clone = element.cloneNode(true) as HTMLElement
  const sourceFont = window.getComputedStyle(element).fontFamily
  clone.style.cssText = [
    `width: ${INVOICE_EXPORT_WIDTH}px`,
    `max-width: ${INVOICE_EXPORT_WIDTH}px`,
    `min-width: ${INVOICE_EXPORT_WIDTH}px`,
    'margin: 0',
    'overflow: visible',
    'box-shadow: none',
    'transform: none',
    'position: relative',
    'left: 0',
    'top: 0',
    `font-family: ${sourceFont}`,
  ].join(';')

  clone.querySelectorAll<HTMLElement>('table').forEach((table) => {
    table.style.width = '100%'
    table.style.tableLayout = 'auto'
  })

  clone.querySelectorAll<HTMLElement>('*').forEach((node) => {
    const computed = window.getComputedStyle(node)
    if (
      computed.overflow === 'hidden' ||
      computed.overflowX === 'hidden' ||
      computed.overflowY === 'hidden'
    ) {
      node.style.overflow = 'visible'
    }
  })

  wrapper.appendChild(clone)
  document.body.appendChild(wrapper)

  return { wrapper, clone }
}

/** Renders the invoice off-screen at a fixed width for a clean full capture. */
export async function captureInvoiceImage(element: HTMLElement): Promise<Blob> {
  const { toPng } = await import('html-to-image')
  const { wrapper, clone } = prepareCloneForExport(element)

  try {
    await waitForImages(clone)
    if (document.fonts?.ready) {
      await document.fonts.ready
    }
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    })

    const height = Math.ceil(clone.scrollHeight)

    const dataUrl = await toPng(clone, {
      width: INVOICE_EXPORT_WIDTH,
      height,
      pixelRatio: 2,
      backgroundColor: '#ffffff',
      cacheBust: true,
      style: {
        width: `${INVOICE_EXPORT_WIDTH}px`,
        maxWidth: `${INVOICE_EXPORT_WIDTH}px`,
        margin: '0',
        overflow: 'visible',
        transform: 'none',
      },
    })

    const response = await fetch(dataUrl)
    return await response.blob()
  } finally {
    document.body.removeChild(wrapper)
  }
}
