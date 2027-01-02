import { describe, expect, it } from 'vitest'
import { describeAdminNotification } from './notification-bell.lib'

describe('describeAdminNotification (0173)', () => {
  it('describes an old top-up (USD period) paid online with the EGP paid and the USD credit', () => {
    const text = describeAdminNotification({
      type: 'top_up_paid',
      data: { amount: '539.01', currency: 'EGP', creditAmount: '10.00', creditCurrency: 'USD', method: 'kashier', sellerName: 'Mona' },
    })
    expect(text.title).toBe('Top-up paid online')
    expect(text.body).toBe('Mona · EGP 539.01 ($10.00) via Kashier')
  })

  it('leaves out a credit in the same currency and missing fields', () => {
    expect(
      describeAdminNotification({ type: 'top_up_paid', data: { amount: '100.00', currency: 'EGP', creditAmount: '100.00', creditCurrency: 'EGP' } }).body
    ).toBe('EGP 100.00')
    expect(describeAdminNotification({ type: 'top_up_paid', data: {} }).body).toBe('A seller topped up their wallet online.')
  })

  it('describes a referral signup', () => {
    expect(
      describeAdminNotification({ type: 'referral_signup', data: { sellerName: 'Ali', referrerName: 'Omar' } })
    ).toEqual({ title: 'New seller from a referral', body: 'Ali · referred by Omar' })
    expect(describeAdminNotification({ type: 'referral_signup', data: {} }).body).toBe(
      'A seller signed up through a referral link.'
    )
  })

  it('names the partner, who may have no store', () => {
    expect(
      describeAdminNotification({ type: 'referral_payout_requested', data: { amount: '600.00', partnerName: 'Mona', storeName: null } })
    ).toEqual({ title: 'Partner withdrawal requested', body: 'Mona · EGP 600.00' })
    expect(describeAdminNotification({ type: 'referral_payout_requested', data: { amount: '600.00', storeName: 'Nour Shop' } }).body).toBe(
      'Nour Shop · EGP 600.00'
    )
    expect(describeAdminNotification({ type: 'partner_identity_submitted', data: { partnerName: 'Mona' } })).toEqual({
      title: 'Partner ID to check',
      body: 'Mona',
    })
    expect(describeAdminNotification({ type: 'partner_identity_submitted', data: {} }).body).toBe('A partner sent an ID to check.')
    expect(describeAdminNotification({ type: 'talent_identity_submitted', data: {} }).title).toBe('Freelancer ID to check')
  })

  it('shows an unknown type as a plain notification', () => {
    expect(describeAdminNotification({ type: 'something_new', data: {} })).toEqual({ title: 'Notification', body: '' })
  })
})

describe('describeAdminNotification (0176, Tallaby Pay)', () => {
  it('describes a withdrawal request', () => {
    expect(
      describeAdminNotification({
        type: 'tallaby_pay_payout_requested',
        data: { amount: '750.00', sellerName: 'Mona', storeName: 'Mona Shop' },
      })
    ).toEqual({ title: 'Tallaby Pay withdrawal requested', body: 'Mona · Mona Shop · EGP 750.00' })
    expect(describeAdminNotification({ type: 'tallaby_pay_payout_requested', data: {} }).body).toBe(
      'A store asked to withdraw its earnings.'
    )
  })

  it('describes an identity to verify, naming the legal name only when it differs', () => {
    expect(
      describeAdminNotification({ type: 'tallaby_pay_kyc_submitted', data: { sellerName: 'Mona', legalName: 'Mona Ali Hassan' } }).body
    ).toBe('Mona as Mona Ali Hassan')
    expect(describeAdminNotification({ type: 'tallaby_pay_kyc_submitted', data: { sellerName: 'Mona', legalName: 'Mona' } }).body).toBe(
      'Mona'
    )
  })

  it('names each refund source', () => {
    const data = { storeName: 'Nour', orderNumber: '1042', amount: '320.00' }
    expect(describeAdminNotification({ type: 'tallaby_pay_refund_requested', data: { ...data, source: 'seller' } })).toEqual({
      title: 'Tallaby Pay refund requested',
      body: 'Nour · #1042 · EGP 320.00',
    })
    expect(describeAdminNotification({ type: 'tallaby_pay_refund_requested', data: { source: 'paid_twice' } }).title).toBe(
      'Paid twice: refund in EasyKash'
    )
    expect(describeAdminNotification({ type: 'tallaby_pay_refund_requested', data: { source: 'paid_after_cancel' } }).title).toBe(
      'Paid after cancel: refund in EasyKash'
    )
  })

  it('keeps the old plain-notification fallback', () => {
    expect(describeAdminNotification({ type: 'something_new', data: {} })).toEqual({ title: 'Notification', body: '' })
  })
})

describe('describeAdminNotification (0229, jobs and proposals)', () => {
  it('describes a review request and a sending pause', () => {
    expect(describeAdminNotification({ type: 'talent_review_requested', data: { name: 'Mona', about: 'proposal' } })).toEqual({
      title: 'Refused proposal to look at',
      body: 'Mona says the automatic check was wrong.',
    })
    expect(describeAdminNotification({ type: 'talent_review_requested', data: {} }).title).toBe('Refused job to look at')
    expect(describeAdminNotification({ type: 'talent_chat_reported', data: { name: 'Mona' } }).body).toBe('Mona reported a conversation on Tallaby Talent.')
    expect(describeAdminNotification({ type: 'talent_review_reported', data: { name: 'Mona' } }).body).toBe('Mona reported a review on Tallaby Talent.')
    expect(describeAdminNotification({ type: 'talent_sending_paused', data: { name: 'Nour' } }).body).toBe('Nour had too many refused texts today.')
  })
})

describe('describeAdminNotification (0223, freelancers)', () => {
  it('describes a new service and an edit of a live one', () => {
    const data = { freelancerName: 'Mona', title: 'Meta ads' }
    expect(describeAdminNotification({ type: 'freelancer_service_submitted', data: { ...data, edit: false } })).toEqual({
      title: 'Freelancer service to review',
      body: 'Meta ads by Mona',
    })
    expect(describeAdminNotification({ type: 'freelancer_service_submitted', data: { ...data, edit: true } }).title).toBe('Freelancer service edited')
    expect(describeAdminNotification({ type: 'freelancer_service_submitted', data: {} }).body).toBe('A freelancer sent a service to review.')
  })

  it('describes a report with the freelancer and the seller', () => {
    expect(describeAdminNotification({ type: 'freelancer_reported', data: { freelancerName: 'Mona', sellerName: 'Nour' } })).toEqual({
      title: 'Freelancer reported',
      body: 'Mona by Nour',
    })
    expect(describeAdminNotification({ type: 'freelancer_reported', data: {} }).body).toBe('A seller reported a freelancer.')
  })

  it('keeps an Arabic store name from mixing up the order number and amount', () => {
    const data = { storeName: 'متجر الياسمين', orderNumber: '7', amount: '150.00', currency: 'EGP' }
    expect(describeAdminNotification({ type: 'order_created', data }).body).toBe('\u2068متجر الياسمين\u2069 · #7 · EGP 150.00')
  })
})
