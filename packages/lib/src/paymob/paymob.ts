import {
  PAYMOB_EGYPT_BASE_URL,
} from './paymob.lib'
import { parsePaymobIntegrationIds } from '../store-wallet/top-up.lib'
import type {
  CreateIntentionInput,
  PaymobIntentionResponse,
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
  /** The backend `/api/paymob/webhook`; the wallet is credited only there. */
  webhookUrl: string
}

/**
 * Null until every value is set: the secret and public keys, the backend webhook URL and at
 * least one Integration ID (`PAYMOB_TOP_UP_INTEGRATION_IDS`, else `PAYMOB_CARD_INTEGRATION_ID`).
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
  return { secretKey, publicKey, integrationIds, webhookUrl }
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
