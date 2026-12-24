import {
  PAYMOB_EGYPT_BASE_URL,
} from './paymob.lib'
import { parsePaymobIntegrationIds } from '../store-wallet/top-up.lib'
import type {
  CreateIntentionInput,
  PaymobIntentionResponse,
  PaymobTransactionObj,
} from './paymob.types'

export interface PaymobConfig {
  secretKey: string
  publicKey: string
  cardIntegrationId: number
  webhookUrl?: string
  ecommerceUrl?: string
}

export function getPaymobConfig(): PaymobConfig | null {
  const secretKey = process.env.PAYMOB_SECRET_KEY
  const publicKey = process.env.PAYMOB_PUBLIC_KEY
  const integrationId = process.env.PAYMOB_CARD_INTEGRATION_ID

  if (!secretKey || !publicKey || !integrationId) {
    return null
  }

  return {
    secretKey,
    publicKey,
    cardIntegrationId: Number.parseInt(integrationId, 10),
    webhookUrl: process.env.PAYMOB_WEBHOOK_URL,
    ecommerceUrl: process.env.ECOMMERCE_URL,
  }
}

/** Paymob for seller store-wallet top-ups (owner, 2026-12-24). Server-only: reads secrets. */
export interface PaymobTopUpConfig {
  secretKey: string
  publicKey: string
  /** Card, mobile wallet, kiosk…: the Integration IDs the hosted page offers. */
  integrationIds: number[]
  /** The backend `/api/paymob/webhook`; the callback that credits the wallet goes there. */
  webhookUrl: string
  /** Live keys (`egy_sk_live_…`) or test keys: a top-up only accepts transactions of its own mode. */
  live: boolean
  /** `PAYMOB_API_KEY`, for asking Paymob directly whether a top-up was paid (a missed callback). */
  apiKey: string | null
}

/**
 * Null until every value is set: the secret and public keys, the backend webhook URL and at
 * least one Integration ID (`PAYMOB_TOP_UP_INTEGRATION_IDS`, else `PAYMOB_CARD_INTEGRATION_ID`).
 * `PAYMOB_API_KEY` is optional: without it a missed callback is never caught up.
 */
export function getPaymobTopUpConfig(): PaymobTopUpConfig | null {
  const secretKey = process.env.PAYMOB_SECRET_KEY?.trim()
  const publicKey = process.env.PAYMOB_PUBLIC_KEY?.trim()
  const webhookUrl = process.env.PAYMOB_WEBHOOK_URL?.trim()
  const integrationIds = parsePaymobIntegrationIds(
    process.env.PAYMOB_TOP_UP_INTEGRATION_IDS,
    process.env.PAYMOB_CARD_INTEGRATION_ID
  )
  if (!secretKey || !publicKey || !webhookUrl || integrationIds.length === 0) return null
  return {
    secretKey,
    publicKey,
    integrationIds,
    webhookUrl,
    live: /_live_/i.test(secretKey),
    apiKey: process.env.PAYMOB_API_KEY?.trim() || null,
  }
}

/** Paymob auth tokens last an hour; one is kept per API key for 50 minutes. */
let cachedAuth: { apiKey: string; token: string; expiresAt: number } | null = null

async function paymobAuthToken(apiKey: string): Promise<string> {
  if (cachedAuth && cachedAuth.apiKey === apiKey && cachedAuth.expiresAt > Date.now()) return cachedAuth.token
  const response = await fetch(`${PAYMOB_EGYPT_BASE_URL}/api/auth/tokens`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ api_key: apiKey }),
    signal: AbortSignal.timeout(10_000),
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || typeof body?.token !== 'string') {
    throw new Error(`Paymob auth failed (${response.status})`)
  }
  cachedAuth = { apiKey, token: body.token, expiresAt: Date.now() + 50 * 60_000 }
  return body.token
}

/**
 * The transaction Paymob holds for this merchant reference (our `special_reference`), or null
 * when nothing was paid on it yet (Paymob answers 404). Server-to-server and authenticated, so
 * its answer is as trustworthy as a signed callback. Throws on any other failure.
 */
export async function inquirePaymobTransaction(
  apiKey: string,
  merchantOrderId: string
): Promise<PaymobTransactionObj | null> {
  const token = await paymobAuthToken(apiKey)
  const response = await fetch(`${PAYMOB_EGYPT_BASE_URL}/api/ecommerce/orders/transaction_inquiry`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ merchant_order_id: merchantOrderId }),
    signal: AbortSignal.timeout(10_000),
  })
  if (response.status === 404) return null
  const body = await response.json().catch(() => null)
  if (!response.ok || !body || typeof body.id !== 'number') {
    if (response.status === 401) cachedAuth = null
    throw new Error(`Paymob inquiry failed (${response.status})`)
  }
  return body as PaymobTransactionObj
}

export function isPaymobConfigured(): boolean {
  const config = getPaymobConfig()
  return Boolean(config && Number.isFinite(config.cardIntegrationId))
}

export async function createPaymobIntention(
  input: CreateIntentionInput
): Promise<PaymobIntentionResponse> {
  const secretKey = input.secretKey ?? process.env.PAYMOB_SECRET_KEY
  if (!secretKey) {
    throw new Error('PAYMOB_SECRET_KEY is not configured')
  }

  const response = await fetch(`${PAYMOB_EGYPT_BASE_URL}/v1/intention/`, {
    method: 'POST',
    headers: {
      Authorization: `Token ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: input.amount,
      currency: input.currency,
      payment_methods: input.paymentMethods,
      items: input.items,
      billing_data: input.billingData,
      special_reference: input.specialReference,
      notification_url: input.notificationUrl,
      redirection_url: input.redirectionUrl,
      expiration: input.expirationSeconds,
    }),
  })

  const body = await response.json().catch(() => ({}))

  if (!response.ok) {
    const detail =
      typeof body?.detail === 'string'
        ? body.detail
        : JSON.stringify(body)
    throw new Error(`Paymob intention failed (${response.status}): ${detail}`)
  }

  if (!body?.client_secret) {
    throw new Error('Paymob intention response missing client_secret')
  }

  return body as PaymobIntentionResponse
}

export function buildPaymobCheckoutUrl(publicKey: string, clientSecret: string): string {
  const params = new URLSearchParams({
    publicKey,
    clientSecret,
  })

  return `${PAYMOB_EGYPT_BASE_URL}/unifiedcheckout/?${params.toString()}`
}

export function buildPaymobPixelScriptUrl(): string {
  return `${PAYMOB_EGYPT_BASE_URL}/unifiedcheckout/static/scripts/paymob-sdk.js`
}
