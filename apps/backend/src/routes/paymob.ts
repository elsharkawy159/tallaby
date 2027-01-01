import { Hono } from 'hono'
import { z } from 'zod'
import {
  db,
  orders,
  payments,
  eq,
  and,
  inArray,
} from '@workspace/db'
import { enqueueOutbox } from '@workspace/db/outbox'
import { chargeOrderPlacementFee } from '@workspace/db/wallet'
import {
  amountToCents,
  buildBillingData,
  buildPaymobCheckoutUrl,
  createPaymobIntention,
  getPaymobConfig,
  isPaymobConfigured,
  verifyPaymobTransactionHmac,
  paymobMerchantOrderId,
} from '@workspace/lib/paymob'
import { applyChatPayment, parseChatPaymentReference } from '@workspace/chat-agent/billing'
import { fulfillDigitalOrderItems } from '@workspace/lib/digital'
import { orderPaidJobs } from '@workspace/lib/orders/follow-ups'
import { paymobTopUpStatus, parseStoreTopUpReference } from '@workspace/lib/store-wallet'
import { applyStoreTopUpWebhook } from '@workspace/lib/store-wallet/server'
import { sendSellerLowStock, sendSellerNewOrders, sendSellerWalletTopUp } from '../lib/emails/seller-emails'
import { paidOrderWorkIsSaved } from '../lib/after-gateway-payment'
import { queueOrderWhatsApp } from '../lib/whatsapp-order'
import type { PaymobWebhookBody } from '@workspace/lib/paymob'
import {
  handleWalletTopUpWebhook,
  isWalletTopUpReference,
} from '../lib/wallet-top-up'

const intentionSchema = z.object({
  orderId: z.string().uuid(),
})

const app = new Hono()

app.post('/intention', async (c) => {
  try {
    if (!isPaymobConfigured()) {
      return c.json({ error: 'Paymob is not configured' }, 503)
    }

    const body = await c.req.json()
    const parsed = intentionSchema.safeParse(body)

    if (!parsed.success) {
      return c.json({ error: 'Invalid request', details: parsed.error.flatten() }, 400)
    }

    const config = getPaymobConfig()
    if (!config) {
      return c.json({ error: 'Paymob is not configured' }, 503)
    }

    const order = await db.query.orders.findFirst({
      where: eq(orders.id, parsed.data.orderId),
      with: {
        orderItems: true,
        userAddress_shippingAddressId: true,
        userAddress_billingAddressId: true,
        user: true,
      },
    })

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    if (order.paymentMethod !== 'online_payment') {
      return c.json({ error: 'Order is not an online payment order' }, 400)
    }

    if (!['pending', 'failed'].includes(order.paymentStatus ?? 'pending')) {
      return c.json({ error: 'Order payment is not payable' }, 400)
    }

    const address =
      order.userAddress_shippingAddressId || order.userAddress_billingAddressId
    const user = order.user

    const billingData = buildBillingData({
      fullName: address?.fullName || user?.fullName || 'Customer',
      phone: address?.phone || user?.phone || '+201000000000',
      email: user?.email || 'customer@tallaby.com',
      addressLine1: address?.addressLine1 || 'NA',
      addressLine2: address?.addressLine2,
      city: address?.city || 'Cairo',
      state: address?.state || 'Cairo',
      country: address?.country,
      postalCode: address?.postalCode,
    })

    const totalCents = amountToCents(order.totalAmount)
    const items =
      order.orderItems.length > 0
        ? order.orderItems.map((item) => ({
            name: item.productName,
            amount: amountToCents(item.total),
            description: item.productName,
            quantity: item.quantity,
          }))
        : [
            {
              name: `Order ${order.orderNumber}`,
              amount: totalCents,
              description: `Order ${order.orderNumber}`,
              quantity: 1,
            },
          ]

    const ecommerceUrl = config.ecommerceUrl || 'http://localhost:3000'
    const intention = await createPaymobIntention({
      amount: totalCents,
      currency: order.currency || 'EGP',
      paymentMethods: [config.cardIntegrationId],
      items,
      billingData,
      specialReference: order.id,
      notificationUrl: config.webhookUrl,
      redirectionUrl: `${ecommerceUrl}/orders/${order.id}`,
    })

    return c.json({
      clientSecret: intention.client_secret,
      publicKey: config.publicKey,
      checkoutUrl: buildPaymobCheckoutUrl(
        config.publicKey,
        intention.client_secret
      ),
      intentionId: intention.id,
      orderId: order.id,
    })
  } catch (error) {
    console.error('Paymob intention error:', error)
    return c.json({ error: 'Failed to create payment intention' }, 500)
  }
})

app.post('/webhook', async (c) => {
  try {
    const hmacSecret = process.env.PAYMOB_HMAC_SECRET
    if (!hmacSecret) {
      return c.json({ error: 'HMAC secret not configured' }, 500)
    }

    const hmac = c.req.query('hmac')
    if (!hmac) {
      return c.json({ error: 'Missing HMAC' }, 400)
    }

    const body = (await c.req.json()) as PaymobWebhookBody
    const transaction = body?.obj

    if (!transaction?.id) {
      return c.json({ error: 'Invalid webhook payload' }, 400)
    }

    if (!verifyPaymobTransactionHmac(transaction, hmac, hmacSecret)) {
      console.error('Paymob webhook HMAC verification failed', {
        transactionId: transaction.id,
      })
      return c.json({ error: 'Invalid HMAC' }, 400)
    }

    const reference = paymobMerchantOrderId(transaction)
    if (!reference) {
      console.error('Paymob webhook without a merchant order reference', { transactionId: transaction.id })
      return c.json({ error: 'Missing merchant order reference' }, 400)
    }

    // Seller store-wallet top-ups through Paymob (owner, 2026-12-24): "stopup_<id>",
    // the same reference Kashier top-ups use. Credited only here, after the HMAC.
    // Paymob retries on anything but 200, so every outcome (duplicates too) answers 200.
    const storeTopUpId = parseStoreTopUpReference(reference)
    if (storeTopUpId) {
      if (body.type && body.type !== 'TRANSACTION') {
        return c.json({ received: true, outcome: 'ignored' })
      }
      const status = paymobTopUpStatus(transaction)
      if (!status) return c.json({ received: true, outcome: 'ignored' })
      const outcome = await applyStoreTopUpWebhook({
        topUpId: storeTopUpId,
        status,
        amount: transaction.amount_cents / 100,
        currency: transaction.currency,
        transactionId: String(transaction.id),
        provider: 'paymob',
        live: typeof transaction.is_live === 'boolean' ? transaction.is_live : null,
      })
      if (outcome === 'credited') {
        await sendSellerWalletTopUp(storeTopUpId).catch((error) =>
          console.error('Paymob: store top-up email failed:', error)
        )
      }
      return c.json({ received: true, outcome })
    }

    // Plans and packs of Tallaby Chat for outside websites (F-206f): "chatpay_<id>".
    // Before the order branch, which would take the reference for an order's id.
    const chatPaymentId = parseChatPaymentReference(reference)
    if (chatPaymentId) {
      const isTransaction = !body.type || body.type === 'TRANSACTION'
      return c.json({ received: true, outcome: isTransaction ? await applyChatPayment(chatPaymentId, transaction) : 'ignored' })
    }

    // Paymob gives us a single reference field, so wallet top-ups namespace
    // theirs with a prefix (see parseTopUpReference in @workspace/db/wallet).
    // Everything below this branch is order payment handling, unchanged.
    if (isWalletTopUpReference(reference)) {
      const result = await handleWalletTopUpWebhook(transaction, body)

      if (result.outcome === 'not_found') {
        return c.json({ error: 'Top up not found' }, 404)
      }

      return c.json({ received: true, outcome: result.outcome })
    }

    const orderId = reference

    const transactionId = String(transaction.id)
    const now = new Date().toISOString()

    const existingPayment = await db.query.payments.findFirst({
      where: eq(payments.transactionId, transactionId),
    })

    if (existingPayment) {
      return c.json({ received: true, duplicate: true })
    }

    const order = await db.query.orders.findFirst({
      where: eq(orders.id, orderId),
    })

    if (!order) {
      return c.json({ error: 'Order not found' }, 404)
    }

    if (transaction.success) {
      await db.transaction(async (tx) => {
        const duplicate = await tx.query.payments.findFirst({
          where: eq(payments.transactionId, transactionId),
        })

        if (duplicate) {
          return
        }

        const currentOrder = await tx.query.orders.findFirst({
          where: eq(orders.id, orderId),
        })

        if (!currentOrder) {
          return
        }

        if (currentOrder.paymentStatus === 'paid') {
          return
        }

        await tx
          .update(orders)
          .set({
            paymentStatus: 'paid',
            status: 'confirmed',
            paidAt: now,
            processedAt: now,
            updatedAt: now,
          })
          .where(
            and(
              eq(orders.id, orderId),
              inArray(orders.paymentStatus, ['pending', 'failed'])
            )
          )

        await tx.insert(payments).values({
          orderId,
          amount: (transaction.amount_cents / 100).toFixed(2),
          method: 'online_payment',
          currency: transaction.currency || order.currency || 'EGP',
          status: 'paid',
          transactionId,
          paymentData: body,
          capturedAt: now,
        })

        // The order is real now: the EGP 5 fee (PLAN.md §13.3; held sellers wait for delivery).
        await chargeOrderPlacementFee(tx, orderId)
        // Saved with the payment (0219), so a crash right after it can't lose the download links or messages.
        await enqueueOutbox(tx, orderPaidJobs({ orderId, storeId: currentOrder.storeId ?? null }))
      })

      if (await paidOrderWorkIsSaved(orderId)) return c.json({ received: true })

      await fulfillDigitalOrderItems(orderId).catch((error) => {
        console.error('Digital fulfillment after Paymob payment failed:', error)
      })
      // The order left payment_processing: now the sellers hear about it
      // (once per order and seller, so a redelivered webhook sends nothing).
      await sendSellerNewOrders(orderId)
        .then(() => sendSellerLowStock(orderId))
        .catch((error) => console.error('Seller emails after Paymob payment failed:', error))
      // The shopper's WhatsApp receipt (F-109); a no-op while WhatsApp is off, never throws.
      await queueOrderWhatsApp(orderId, 'order_placed')
    } else {
      const duplicateFailed = await db.query.payments.findFirst({
        where: eq(payments.transactionId, transactionId),
      })

      if (!duplicateFailed) {
        await db
          .update(orders)
          .set({
            paymentStatus: 'failed',
            updatedAt: now,
          })
          .where(
            and(
              eq(orders.id, orderId),
              inArray(orders.paymentStatus, ['pending'])
            )
          )

        await db.insert(payments).values({
          orderId,
          amount: (transaction.amount_cents / 100).toFixed(2),
          method: 'online_payment',
          currency: transaction.currency || order.currency || 'EGP',
          status: 'failed',
          transactionId,
          paymentData: body,
          errorMessage: transaction.error_occured ? 'Payment failed' : 'Payment declined',
        })
      }
    }

    return c.json({ received: true })
  } catch (error) {
    console.error('Paymob webhook error:', error)
    return c.json({ error: 'Webhook processing failed' }, 500)
  }
})

export default app
