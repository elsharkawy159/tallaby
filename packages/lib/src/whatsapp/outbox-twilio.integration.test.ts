import { randomInt, randomUUID } from 'node:crypto'
import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { createAuthUsers } from '../../../db/src/testing/auth-users'
import * as DB_SCHEMA from '@workspace/db/schema'
import type { IsolationWorld } from '../stores/isolation.fixtures'

/**
 * The WhatsApp outbox through Twilio against a real database (ROADMAP.md
 * F-109f): enqueue stamps Admin's provider on the row, and the dispatcher
 * sends each row through its own provider. Twilio and Graph are mocked (no
 * request leaves). Needs 0180 and 0194; runs only when TEST_DATABASE_URL is
 * set. Creates and deletes its own rows and puts whatsapp_settings, the
 * Twilio template rows it touches and the WhatsApp env back as it found them.
 */
const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL

const TWILIO_ENV = {
  TWILIO_ACCOUNT_SID: `AC${'a'.repeat(32)}`,
  TWILIO_AUTH_TOKEN: 't'.repeat(32),
  TWILIO_WHATSAPP_FROM: '+201000000001',
  TWILIO_WEBHOOK_BASE_URL: 'https://backend.example.com',
  WHATSAPP_PAYLOAD_SECRET: 'p'.repeat(40),
}
const META_ENV = {
  WHATSAPP_ACCESS_TOKEN: 'test-token',
  WHATSAPP_PHONE_NUMBER_ID: '100000000001',
  WHATSAPP_WABA_ID: '200000000002',
  WHATSAPP_APP_SECRET: 'test-app-secret',
  WHATSAPP_VERIFY_TOKEN: 'test-verify',
}
const ENV_KEYS = [
  ...Object.keys(TWILIO_ENV),
  ...Object.keys(META_ENV),
  'TWILIO_API_KEY_SID',
  'TWILIO_API_KEY_SECRET',
  'TWILIO_MESSAGING_SERVICE_SID',
  'WHATSAPP_GRAPH_VERSION',
]
const EVENTS = ['order_placed', 'order_confirmed', 'order_shipped', 'order_out_for_delivery', 'order_delivered', 'order_cancelled']
const CONTENT_SID = `HX${'c'.repeat(32)}`
const TEMPLATE = 'tallaby_order_placed'

const hex32 = () => randomUUID().replace(/-/g, '')

describe.skipIf(!TEST_DATABASE_URL)('WhatsApp outbox through Twilio (integration)', { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? 'postgres://unused', { prepare: false, max: 4 })
  const db = drizzle(client, { schema: DB_SCHEMA })
  const s = DB_SCHEMA
  const savedEnv: Record<string, string | undefined> = {}
  const buyers: string[] = []
  const phones: string[] = []
  const orderIds: string[] = []
  let w: IsolationWorld
  let productId = ''
  let savedSettings: typeof s.whatsappSettings.$inferSelect | undefined
  let savedTemplates: (typeof s.whatsappTemplates.$inferSelect)[] = []
  let wa: typeof import('./server')
  const fetchCalls: { url: string; body: string }[] = []

  /** Places a pending COD order for a new buyer with its own phone, opted in, in `locale`. */
  async function placeOrder(locale: 'ar' | 'en'): Promise<{ orderId: string; phone: string }> {
    const { placeOrderFromCart } = await import('../orders/place-order')
    const buyer = randomUUID()
    const localPhone = `010${String(randomInt(10_000_000, 99_999_999))}`
    const phone = `20${localPhone.slice(1)}`
    buyers.push(buyer)
    phones.push(phone)
    await createAuthUsers(buyer)
    await db.insert(s.users).values({ id: buyer, isGuest: false, role: 'customer' })
    const [address] = await db
      .insert(s.userAddresses)
      .values({ userId: buyer, fullName: 'WA Twilio', phone: localPhone, addressLine1: '1 Test St', city: 'Nasr City', state: 'Cairo', postalCode: '11765' })
      .returning({ id: s.userAddresses.id })
    const [cart] = await db
      .insert(s.carts)
      .values({ userId: buyer, currency: 'EGP', storeId: w.a.a1, storeSellerId: w.a.sellerId })
      .returning({ id: s.carts.id })
    await db.insert(s.cartItems).values({ cartId: cart!.id, productId, sellerId: w.a.sellerId, price: '250.00', quantity: 1 })
    const placed = await placeOrderFromCart({
      userId: buyer,
      cartId: cart!.id,
      shippingAddressId: address!.id,
      paymentMethod: 'cash_on_delivery',
      orderSource: 'storefront',
      sendConfirmationEmail: false,
      storefrontPayments: { methods: ['cash_on_delivery'], gateway: null, currency: 'EGP', codMaxOrder: null, codNote: null, transfers: {}, deposit: null },
    })
    if (!placed.success) throw new Error(`placeOrderFromCart failed: ${placed.error}`)
    const orderId = placed.data.order.id
    orderIds.push(orderId)
    await db
      .update(s.orders)
      .set({ metadata: sql`coalesce(${s.orders.metadata}, '{}'::jsonb) || ${JSON.stringify({ whatsapp: { optIn: true, locale, at: new Date().toISOString() } })}::jsonb` })
      .where(eq(s.orders.id, orderId))
    return { orderId, phone }
  }

  /** A queued free-form row stamped with `provider`, as if enqueued earlier. */
  async function insertQueuedText(provider: 'meta' | 'twilio', orderId: string, phone: string): Promise<string> {
    const [row] = await db
      .insert(s.whatsappMessages)
      .values({
        sellerId: w.a.sellerId,
        storeId: w.a.a1,
        orderId,
        event: 'reply',
        dedupeKey: `test:${randomUUID()}`,
        toPhone: phone,
        locale: 'en',
        kind: 'text',
        payload: { text: 'Hello' },
        provider,
      })
      .returning({ id: s.whatsappMessages.id })
    return row!.id
  }

  const setEnv = (values: Record<string, string>) => {
    for (const key of ENV_KEYS) delete process.env[key]
    Object.assign(process.env, values)
  }

  const messagesOf = (orderId: string) => db.select().from(s.whatsappMessages).where(eq(s.whatsappMessages.orderId, orderId))
  const messageById = async (id: string) => (await db.select().from(s.whatsappMessages).where(eq(s.whatsappMessages.id, id)))[0]!

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL
    for (const key of ENV_KEYS) savedEnv[key] = process.env[key]
    setEnv(TWILIO_ENV)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        const href = String(url)
        fetchCalls.push({ url: href, body: typeof init?.body === 'string' ? init.body : '' })
        const body = href.startsWith('https://api.twilio.com/') ? { sid: `SM${hex32()}` } : { messages: [{ id: `wamid.out-${randomUUID()}` }] }
        return new Response(JSON.stringify(body), { status: href.startsWith('https://api.twilio.com/') ? 201 : 200 })
      })
    )
    wa = await import('./server')
    const { createIsolationWorld } = await import('../stores/isolation.fixtures')
    w = await createIsolationWorld(db)

    ;[savedSettings] = await db.select().from(s.whatsappSettings).where(eq(s.whatsappSettings.id, 1))
    await db
      .insert(s.whatsappSettings)
      .values({ id: 1, enabled: true, provider: 'twilio', eventsEnabled: EVENTS })
      .onConflictDoUpdate({ target: s.whatsappSettings.id, set: { enabled: true, provider: 'twilio', eventsEnabled: EVENTS } })
    await db.insert(s.storeWhatsappSettings).values({ storeId: w.a.a1, sellerId: w.a.sellerId, enabled: true })

    // Only the English content of the placed template is approved on Twilio.
    const twilioPlaced = and(eq(s.whatsappTemplates.provider, 'twilio'), eq(s.whatsappTemplates.name, TEMPLATE))
    savedTemplates = await db.select().from(s.whatsappTemplates).where(twilioPlaced)
    await db.delete(s.whatsappTemplates).where(twilioPlaced)
    await db.insert(s.whatsappTemplates).values({ provider: 'twilio', name: TEMPLATE, language: 'en', status: 'approved', contentSid: CONTENT_SID })

    const [category] = await db.select({ id: s.categories.id }).from(s.categories).limit(1)
    const [product] = await db
      .insert(s.products)
      .values({ sellerId: w.a.sellerId, storeId: w.a.a1, categoryId: category!.id, status: 'active', quantity: '100', sku: `wat-${randomUUID().slice(0, 8)}` })
      .returning({ id: s.products.id })
    productId = product!.id
  }, 120_000)

  afterAll(async () => {
    vi.unstubAllGlobals()
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedEnv[key]
    }
    if (orderIds.length > 0) {
      await db.delete(s.whatsappMessages).where(inArray(s.whatsappMessages.orderId, orderIds))
      await db.delete(s.sellerNotifications).where(sql`${s.sellerNotifications.data} ->> 'orderId' IN (${sql.join(orderIds.map((id) => sql`${id}`), sql`, `)})`)
      await db.delete(s.orderItems).where(inArray(s.orderItems.orderId, orderIds))
      await db.delete(s.orders).where(inArray(s.orders.id, orderIds))
    }
    if (phones.length > 0) {
      await db.delete(s.whatsappMessages).where(inArray(s.whatsappMessages.toPhone, phones))
      await db.delete(s.whatsappContacts).where(inArray(s.whatsappContacts.phone, phones))
    }
    const twilioPlaced = and(eq(s.whatsappTemplates.provider, 'twilio'), eq(s.whatsappTemplates.name, TEMPLATE))
    await db.delete(s.whatsappTemplates).where(twilioPlaced)
    if (savedTemplates.length > 0) await db.insert(s.whatsappTemplates).values(savedTemplates)
    if (w) await db.delete(s.storeWhatsappSettings).where(eq(s.storeWhatsappSettings.storeId, w.a.a1))
    if (savedSettings) await db.update(s.whatsappSettings).set(savedSettings).where(eq(s.whatsappSettings.id, 1))
    else await db.delete(s.whatsappSettings).where(eq(s.whatsappSettings.id, 1))
    if (buyers.length > 0) await db.delete(s.carts).where(inArray(s.carts.userId, buyers))
    if (productId) await db.delete(s.products).where(eq(s.products.id, productId))
    if (buyers.length > 0) {
      await db.delete(s.userAddresses).where(inArray(s.userAddresses.userId, buyers))
      await db.delete(s.users).where(inArray(s.users.id, buyers))
    }
    await w?.cleanup()
    await client.end()
  })

  it('stamps Twilio on the row and sends the approved content through Twilio', async () => {
    const { orderId } = await placeOrder('en')
    const queued = await wa.enqueueOrderWhatsApp(orderId, 'order_placed')
    expect(queued.queued).toBe(true)
    const [row] = await messagesOf(orderId)
    expect(row).toMatchObject({ provider: 'twilio', templateName: TEMPLATE, templateLanguage: 'en', status: 'queued' })

    const before = fetchCalls.length
    const summary = await wa.dispatchWhatsAppMessages({ ids: [row!.id] })
    expect(summary).toMatchObject({ idle: false, claimed: 1, sent: 1 })
    const calls = fetchCalls.slice(before)
    expect(calls).toHaveLength(1)
    expect(calls[0]!.url).toBe(`https://api.twilio.com/2010-04-01/Accounts/${TWILIO_ENV.TWILIO_ACCOUNT_SID}/Messages.json`)
    const form = new URLSearchParams(calls[0]!.body)
    expect(form.get('ContentSid')).toBe(CONTENT_SID)
    expect(form.get('From')).toBe(`whatsapp:${TWILIO_ENV.TWILIO_WHATSAPP_FROM}`)
    expect(form.get('StatusCallback')).toBe(`${TWILIO_ENV.TWILIO_WEBHOOK_BASE_URL}/api/webhooks/twilio/whatsapp/status?m=${row!.id}`)

    const sent = await messageById(row!.id)
    expect(sent.status).toBe('sent')
    expect(sent.wamid).toMatch(/^SM[0-9a-f]{32}$/)
    expect(sent.sentAt).not.toBeNull()
  })

  it('fails a Twilio template with no approved content in its language', async () => {
    const { orderId } = await placeOrder('ar')
    const queued = await wa.enqueueOrderWhatsApp(orderId, 'order_placed')
    expect(queued.queued).toBe(true)
    const [row] = await messagesOf(orderId)
    expect(row).toMatchObject({ provider: 'twilio', templateLanguage: 'ar' })

    const before = fetchCalls.length
    await wa.dispatchWhatsAppMessages({ ids: [row!.id] })
    expect(fetchCalls.length).toBe(before)
    expect(await messageById(row!.id)).toMatchObject({ status: 'failed', errorTitle: 'template_not_approved' })
  })

  it('skips the confirm template once the order has moved on', async () => {
    const { orderId } = await placeOrder('en')
    expect((await wa.enqueueOrderWhatsApp(orderId, 'order_placed')).queued).toBe(true)
    const [row] = await messagesOf(orderId)
    await db.update(s.orders).set({ status: 'confirmed' }).where(eq(s.orders.id, orderId))

    const before = fetchCalls.length
    await wa.dispatchWhatsAppMessages({ ids: [row!.id] })
    expect(fetchCalls.length).toBe(before)
    expect(await messageById(row!.id)).toMatchObject({ status: 'skipped', errorTitle: 'order_moved_on' })
  })

  it('skips a Meta row while the Meta env is missing', async () => {
    const { orderId, phone } = await placeOrder('en')
    const id = await insertQueuedText('meta', orderId, phone)

    const before = fetchCalls.length
    await wa.dispatchWhatsAppMessages({ ids: [id] })
    expect(fetchCalls.length).toBe(before)
    expect(await messageById(id)).toMatchObject({ status: 'skipped', errorTitle: 'provider_not_configured' })
  })

  it('queues nothing for Twilio on a Meta-only env, and still sends queued Meta rows', async () => {
    const { orderId, phone } = await placeOrder('en')
    const metaRow = await insertQueuedText('meta', orderId, phone)
    setEnv({ ...META_ENV, WHATSAPP_PAYLOAD_SECRET: TWILIO_ENV.WHATSAPP_PAYLOAD_SECRET })
    try {
      expect(await wa.enqueueOrderWhatsApp(orderId, 'order_placed')).toEqual({ queued: false, reason: 'not_configured' })
      const rows = await messagesOf(orderId)
      expect(rows.map((r) => r.id)).toEqual([metaRow])

      const before = fetchCalls.length
      const summary = await wa.dispatchWhatsAppMessages({ ids: [metaRow] })
      expect(summary).toMatchObject({ idle: false, sent: 1 })
      const calls = fetchCalls.slice(before)
      expect(calls).toHaveLength(1)
      expect(calls[0]!.url).toContain(`graph.facebook.com/`)
      expect(calls[0]!.url).toContain(`/${META_ENV.WHATSAPP_PHONE_NUMBER_ID}/messages`)
      const sent = await messageById(metaRow)
      expect(sent.status).toBe('sent')
      expect(sent.wamid).toMatch(/^wamid\.out-/)
    } finally {
      setEnv(TWILIO_ENV)
    }
  })
})
