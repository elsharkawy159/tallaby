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
 * sends each row through its own provider; Twilio's status callbacks move a
 * row forward only (also when one arrives before the send response is
 * stored), and a signed quick-reply tap through the Twilio webhook confirms
 * the order once. Twilio and Graph are mocked (no request leaves). Needs 0180 and 0194; runs only when TEST_DATABASE_URL is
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
  /** What Twilio's Content API answers about a template's review. */
  let approvalStatus = 'pending'
  /** One-shot: runs inside the next Twilio send, before its response (and SID) is returned. */
  let onTwilioSend: ((form: URLSearchParams) => Promise<string>) | null = null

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
        const sent = typeof init?.body === 'string' ? init.body : ''
        fetchCalls.push({ url: href, body: sent })
        if (href.startsWith('https://content.twilio.com/')) {
          return new Response(JSON.stringify({ whatsapp: { status: approvalStatus, category: 'UTILITY' } }), { status: 200 })
        }
        const hook = href.startsWith('https://api.twilio.com/') ? onTwilioSend : null
        if (hook) onTwilioSend = null
        const sid = hook ? await hook(new URLSearchParams(sent)) : `SM${hex32()}`
        const body = href.startsWith('https://api.twilio.com/') ? { sid } : { messages: [{ id: `wamid.out-${randomUUID()}` }] }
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
    if (orderIds.length > 0) await db.delete(s.whatsappInbound).where(inArray(s.whatsappInbound.orderId, orderIds))
    if (phones.length > 0) {
      await db.delete(s.whatsappInbound).where(inArray(s.whatsappInbound.fromPhone, phones))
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
    expect(form.get('StatusCallback')).toBe(`${TWILIO_ENV.TWILIO_WEBHOOK_BASE_URL}/api/webhooks/twilio/whatsapp/status?m=${row!.id}&a=1`)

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

  it('keeps a message queued while its template is in review, then sends it once approved', async () => {
    const where = and(eq(s.whatsappTemplates.provider, 'twilio'), eq(s.whatsappTemplates.name, TEMPLATE), eq(s.whatsappTemplates.language, 'ar'))
    await db.insert(s.whatsappTemplates).values({ provider: 'twilio', name: TEMPLATE, language: 'ar', status: 'pending', contentSid: CONTENT_SID })
    try {
      const { orderId } = await placeOrder('ar')
      expect((await wa.enqueueOrderWhatsApp(orderId, 'order_placed')).queued).toBe(true)
      const [row] = await messagesOf(orderId)

      approvalStatus = 'pending'
      expect(await wa.dispatchWhatsAppMessages({ ids: [row!.id] })).toMatchObject({ retried: 1, sent: 0 })
      expect(await messageById(row!.id)).toMatchObject({ status: 'queued', attempts: 0, errorTitle: 'template_pending' })

      approvalStatus = 'approved'
      await db.update(s.whatsappMessages).set({ nextAttemptAt: sql`now()` }).where(eq(s.whatsappMessages.id, row!.id))
      expect(await wa.dispatchWhatsAppMessages({ ids: [row!.id] })).toMatchObject({ sent: 1 })
      expect(await messageById(row!.id)).toMatchObject({ status: 'sent', attempts: 1, errorTitle: null })
      expect((await db.select().from(s.whatsappTemplates).where(where))[0]).toMatchObject({ status: 'approved' })

      // Still in review a day later: give up.
      await db.update(s.whatsappTemplates).set({ status: 'pending' }).where(where)
      approvalStatus = 'pending'
      const late = await placeOrder('ar')
      expect((await wa.enqueueOrderWhatsApp(late.orderId, 'order_placed')).queued).toBe(true)
      const [old] = await messagesOf(late.orderId)
      await db.update(s.whatsappMessages).set({ createdAt: sql`now() - interval '25 hours'` }).where(eq(s.whatsappMessages.id, old!.id))
      await wa.dispatchWhatsAppMessages({ ids: [old!.id] })
      expect(await messageById(old!.id)).toMatchObject({ status: 'failed', errorTitle: 'template_not_approved' })
    } finally {
      approvalStatus = 'pending'
      await db.delete(s.whatsappTemplates).where(where)
    }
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

  // ── Status callbacks and inbound through the Twilio webhook (Task 8) ──────

  const sidOf = () => `SM${hex32()}`
  const newPhone = () => {
    const phone = `2010${String(randomInt(10_000_000, 99_999_999))}`
    phones.push(phone)
    return phone
  }

  /** A Twilio reply row in any state, as if the dispatcher had taken it that far. */
  async function insertTwilioRow(values: Partial<typeof s.whatsappMessages.$inferInsert> = {}): Promise<string> {
    const [row] = await db
      .insert(s.whatsappMessages)
      .values({
        event: 'reply',
        dedupeKey: `test:${randomUUID()}`,
        toPhone: newPhone(),
        locale: 'en',
        kind: 'text',
        payload: { text: 'Hello' },
        provider: 'twilio',
        ...values,
      })
      .returning({ id: s.whatsappMessages.id })
    return row!.id
  }

  /** The dispatcher's success write (dispatch.server.ts sendOne), verbatim. */
  const dispatcherSuccessWrite = (id: string, sid: string) =>
    db.execute(sql`
      UPDATE whatsapp_messages
         SET wamid = CASE WHEN status = 'queued' THEN wamid ELSE ${sid} END,
             sent_at = CASE WHEN status IN ('sending', 'unknown') THEN coalesce(sent_at, now()) ELSE sent_at END,
             status = CASE WHEN status IN ('sending', 'unknown') THEN 'sent' ELSE status END,
             error_code = CASE WHEN status IN ('sending', 'unknown') THEN NULL ELSE error_code END,
             error_title = CASE WHEN status IN ('sending', 'unknown') THEN NULL ELSE error_title END,
             error_detail = CASE WHEN status IN ('sending', 'unknown') THEN NULL ELSE error_detail END
       WHERE id = ${id}::uuid
    `)

  const setPricing = (utility: number, fee: number) =>
    db
      .update(s.whatsappSettings)
      .set({ metaRateMicros: { utility, authentication: utility, marketing: 64400, service: utility }, twilioFeeMicros: fee })
      .where(eq(s.whatsappSettings.id, 1))

  /** The `m` and `a` of the StatusCallback URL the dispatcher sent. */
  const callbackHint = (form: URLSearchParams) => {
    const url = new URL(form.get('StatusCallback')!)
    return { m: url.searchParams.get('m'), a: url.searchParams.get('a') }
  }

  it('keeps a failure that arrives before the send response (Review Focus 1)', async () => {
    const id = await insertTwilioRow()
    const sid = sidOf()
    let during: string | null = null
    onTwilioSend = async (form) => {
      const { m, a } = callbackHint(form)
      expect(m).toBe(id)
      expect(a).toBe('1')
      // The row is still `sending` with no SID: matched by ?m=&a=.
      expect(await messageById(id)).toMatchObject({ status: 'sending', wamid: null })
      during = await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'failed', errorCode: 63016 }, m, a)
      expect(await messageById(id)).toMatchObject({ status: 'failed', wamid: sid, errorCode: 63016 })
      return sid
    }
    const summary = await wa.dispatchWhatsAppMessages({ ids: [id] })
    expect(summary).toMatchObject({ claimed: 1, sent: 1 })
    expect(during).toBe('failed')
    // The dispatcher's later success write keeps the callback's status and error, and sets no sent_at.
    const row = await messageById(id)
    expect(row).toMatchObject({ status: 'failed', wamid: sid, errorCode: 63016, errorTitle: 'twilio_63016', sentAt: null })
    expect(row.failedAt).not.toBeNull()
  })

  it('keeps a re-queue that arrives before the send response', async () => {
    const id = await insertTwilioRow()
    const sid = sidOf()
    onTwilioSend = async (form) => {
      const { m, a } = callbackHint(form)
      expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'undelivered', errorCode: 63018 }, m, a)).toBe('requeued')
      return sid
    }
    await wa.dispatchWhatsAppMessages({ ids: [id] })
    // The success write of the failed attempt stores neither its SID nor a sent_at.
    const row = await messageById(id)
    expect(row).toMatchObject({
      status: 'queued',
      attempts: 1,
      claimedAt: null,
      wamid: null,
      sentAt: null,
      errorCode: 63018,
      errorTitle: 'twilio_63018',
      errorDetail: `previous sid ${sid}`,
    })

    // The same SQL as the dispatcher, once more: nothing changes.
    await dispatcherSuccessWrite(id, sid)
    expect(await messageById(id)).toEqual(row)
  })

  it('a failed callback on a claimed row survives the success write with its error', async () => {
    const id = await insertTwilioRow()
    const [claimed] = await wa.claimWhatsAppMessages({ ids: [id], limit: 1 })
    expect(claimed).toMatchObject({ id, attempts: 1 })
    const sid = sidOf()
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'failed', errorCode: 63016 }, id, '1')).toBe('failed')
    expect(await messageById(id)).toMatchObject({ status: 'failed', wamid: sid, errorCode: 63016, errorTitle: 'twilio_63016' })
    await dispatcherSuccessWrite(id, sid)
    expect(await messageById(id)).toMatchObject({ status: 'failed', wamid: sid, errorCode: 63016, errorTitle: 'twilio_63016', sentAt: null })
  })

  it('a late callback for an earlier attempt matches nothing once the row is re-sent', async () => {
    const oldSid = sidOf()
    const id = await insertTwilioRow({ status: 'sent', attempts: 1, wamid: oldSid, sentAt: new Date().toISOString() })
    expect(await wa.handleTwilioStatusCallback({ messageSid: oldSid, status: 'undelivered', errorCode: 63018 }, id, '1')).toBe('requeued')
    expect(await messageById(id)).toMatchObject({ status: 'queued', wamid: null, errorDetail: `previous sid ${oldSid}` })

    // Due now, and claimed again: attempt 2, still no SID.
    await db.update(s.whatsappMessages).set({ nextAttemptAt: sql`now()` }).where(eq(s.whatsappMessages.id, id))
    const [claimed] = await wa.claimWhatsAppMessages({ ids: [id], limit: 1 })
    expect(claimed).toMatchObject({ id, attempts: 2 })
    const resending = await messageById(id)
    expect(resending).toMatchObject({ status: 'sending', wamid: null })

    // The old attempt's callbacks: not by SID (cleared), not by the hint (attempt 1 ≠ 2).
    expect(await wa.handleTwilioStatusCallback({ messageSid: oldSid, status: 'failed', errorCode: 63016 }, id, '1')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: oldSid, status: 'delivered', errorCode: null }, id, '1')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: oldSid, status: 'failed', errorCode: 63016 }, null, null)).toBe('unmatched')
    expect(await messageById(id)).toEqual(resending)

    // The current attempt's callback still matches.
    const newSid = sidOf()
    expect(await wa.handleTwilioStatusCallback({ messageSid: newSid, status: 'sent', errorCode: null }, id, '2')).toBe('applied')
    expect(await messageById(id)).toMatchObject({ status: 'sent', wamid: newSid })
  })

  it('a late sent or permanent failure for the attempt a re-queue ended leaves the queued row alone (final review)', async () => {
    const sid = sidOf()
    const id = await insertTwilioRow({ status: 'sent', attempts: 1, wamid: sid, sentAt: new Date().toISOString() })
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'undelivered', errorCode: 63018 }, id, '1')).toBe('requeued')
    const requeued = await messageById(id)
    expect(requeued).toMatchObject({ status: 'queued', attempts: 1, wamid: null })

    // Twilio's callbacks are not ordered: the old SID's `sent` and a non-retryable
    // `failed` arrive during the backoff, still carrying ?m=<id>&a=1.
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'sent', errorCode: null }, id, '1')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'delivered', errorCode: null }, id, '1')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'failed', errorCode: 63016 }, id, '1')).toBe('unmatched')
    expect(await messageById(id)).toEqual(requeued)
  })

  it('prices a Twilio template once, on its first sent status', async () => {
    await setPricing(3600, 5000)
    const id = await insertTwilioRow({ kind: 'template', templateName: TEMPLATE, templateLanguage: 'en', status: 'sending', attempts: 1 })
    const sid = sidOf()
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'sent', errorCode: null }, id, '1')).toBe('applied')
    expect(await messageById(id)).toMatchObject({ status: 'sent', wamid: sid, metaCostMicros: 3600, providerFeeMicros: 5000 })
    expect((await messageById(id)).sentAt).not.toBeNull()

    // A changed fee does not re-price a priced row; matched by SID alone now.
    await setPricing(3600, 7000)
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'delivered', errorCode: null }, null, null)).toBe('applied')
    const row = await messageById(id)
    expect(row).toMatchObject({ status: 'delivered', metaCostMicros: 3600, providerFeeMicros: 5000 })
    expect(row.deliveredAt).not.toBeNull()
    await setPricing(3600, 5000)

    // A late `sent` is a no-op.
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'sent', errorCode: null }, null, null)).toBe('none')
  })

  it('charges Meta nothing for a free-form reply', async () => {
    await setPricing(3600, 5000)
    const sid = sidOf()
    const id = await insertTwilioRow({ status: 'sent', attempts: 1, wamid: sid })
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'delivered', errorCode: null }, null, null)).toBe('applied')
    expect(await messageById(id)).toMatchObject({ status: 'delivered', metaCostMicros: 0, providerFeeMicros: 5000 })
  })

  it('re-queues a retryable async failure once; repeats and late failures do nothing (Review Focus 3)', async () => {
    const sid = sidOf()
    const id = await insertTwilioRow({ status: 'sent', attempts: 1, wamid: sid })
    const before = Date.now()
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'undelivered', errorCode: 63018 }, id, '1')).toBe('requeued')
    const requeued = await messageById(id)
    expect(requeued).toMatchObject({ status: 'queued', attempts: 1, claimedAt: null, wamid: null, errorCode: 63018, errorTitle: 'twilio_63018' })
    const due = new Date(requeued.nextAttemptAt).getTime()
    expect(due).toBeGreaterThanOrEqual(before + 50_000)
    expect(due).toBeLessThanOrEqual(Date.now() + 70_000)

    // The same callback again: the hint never matches a queued row, so nothing moves.
    expect(await wa.handleTwilioStatusCallback({ messageSid: sid, status: 'undelivered', errorCode: 63018 }, id, '1')).toBe('unmatched')
    expect(await messageById(id)).toEqual(requeued)

    // Failed after read never moves back.
    const readSid = sidOf()
    const readId = await insertTwilioRow({ status: 'read', attempts: 1, wamid: readSid })
    const readRow = await messageById(readId)
    expect(await wa.handleTwilioStatusCallback({ messageSid: readSid, status: 'failed', errorCode: 63016 }, null, null)).toBe('none')
    expect(await messageById(readId)).toEqual(readRow)

    // A retryable failure with no attempts left fails the row.
    const lastSid = sidOf()
    const lastId = await insertTwilioRow({ status: 'sent', attempts: 5, wamid: lastSid })
    expect(await wa.handleTwilioStatusCallback({ messageSid: lastSid, status: 'undelivered', errorCode: 63018 }, null, null)).toBe('failed')
    expect(await messageById(lastId)).toMatchObject({ status: 'failed', errorCode: 63018 })
  })

  it('matches only Twilio rows, and only a valid uuid + attempt hint', async () => {
    const metaId = await insertTwilioRow({ provider: 'meta', status: 'sending', attempts: 1 })
    expect(await wa.handleTwilioStatusCallback({ messageSid: sidOf(), status: 'sent', errorCode: null }, metaId, '1')).toBe('unmatched')
    expect(await messageById(metaId)).toMatchObject({ status: 'sending', wamid: null })
    const twilioId = await insertTwilioRow({ status: 'sending', attempts: 1 })
    expect(await wa.handleTwilioStatusCallback({ messageSid: sidOf(), status: 'sent', errorCode: null }, twilioId, null)).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: sidOf(), status: 'sent', errorCode: null }, twilioId, '0')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: sidOf(), status: 'sent', errorCode: null }, twilioId, '2')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: sidOf(), status: 'sent', errorCode: null }, 'not-a-uuid', '1')).toBe('unmatched')
    expect(await wa.handleTwilioStatusCallback({ messageSid: sidOf(), status: 'sent', errorCode: null }, null, null)).toBe('unmatched')
    expect(await messageById(twilioId)).toMatchObject({ status: 'sending', wamid: null })
  })

  it('confirms by a signed quick-reply tap through the Twilio webhook once', async () => {
    const config = wa.getTwilioConfig()!
    const { signQuickReplyPayload } = await import('./payload.lib')
    const { orderId, phone } = await placeOrder('en')
    expect((await wa.enqueueOrderWhatsApp(orderId, 'order_placed')).queued).toBe(true)
    const [row] = await messagesOf(orderId)
    await wa.dispatchWhatsAppMessages({ ids: [row!.id] })
    const sent = await messageById(row!.id)
    expect(sent.wamid).toMatch(/^SM[0-9a-f]{32}$/)

    const tapFields = (messageSid: string, waId: string) => ({
      AccountSid: config.accountSid,
      To: `whatsapp:${config.from}`,
      From: `whatsapp:+${waId}`,
      WaId: waId,
      MessageSid: messageSid,
      MessageType: 'button',
      ButtonText: 'Confirm order',
      ButtonPayload: signQuickReplyPayload('confirm', row!.id, config.payloadSecret),
      OriginalRepliedMessageSid: sent.wamid!,
    })

    const firstTap = sidOf()
    const first = await wa.handleTwilioInbound(tapFields(firstTap, phone), config, {})
    expect(first.handled).toBe(true)
    expect(first.replyId).not.toBeNull()
    const [order] = await db.select({ status: s.orders.status }).from(s.orders).where(eq(s.orders.id, orderId))
    expect(order!.status).toBe('confirmed')
    const [inbound] = await db.select().from(s.whatsappInbound).where(eq(s.whatsappInbound.wamid, firstTap))
    expect(inbound).toMatchObject({ provider: 'twilio', action: 'confirm', result: 'confirmed', orderId })
    const reply = await messageById(first.replyId!)
    expect(reply).toMatchObject({ provider: 'twilio', kind: 'text', event: 'reply', toPhone: phone })

    // A replay of the same MessageSid does nothing.
    expect(await wa.handleTwilioInbound(tapFields(firstTap, phone), config, {})).toEqual({ handled: true, replyId: null })
    expect(await db.select().from(s.whatsappInbound).where(eq(s.whatsappInbound.wamid, firstTap))).toHaveLength(1)
    const bells = await db
      .select()
      .from(s.sellerNotifications)
      .where(sql`${s.sellerNotifications.type} = 'whatsapp_order_confirmed' AND ${s.sellerNotifications.data} ->> 'orderId' = ${orderId}`)
    expect(bells).toHaveLength(1)

    // The same signed payload from another phone is refused.
    const otherTap = sidOf()
    const other = newPhone()
    expect(await wa.handleTwilioInbound(tapFields(otherTap, other), config, {})).toEqual({ handled: true, replyId: null })
    const [refused] = await db.select().from(s.whatsappInbound).where(eq(s.whatsappInbound.wamid, otherTap))
    expect(refused).toMatchObject({ provider: 'twilio', result: 'ignored', fromPhone: other })

    // A tap that names another message as its context is refused too.
    const wrongContext = sidOf()
    await wa.handleTwilioInbound({ ...tapFields(wrongContext, phone), OriginalRepliedMessageSid: sidOf() }, config, {})
    const [mismatch] = await db.select().from(s.whatsappInbound).where(eq(s.whatsappInbound.wamid, wrongContext))
    expect(mismatch?.result).toBe('ignored')
  })
})

/**
 * Templates through the active provider (Task 9): the Twilio path creates each
 * code template x language once, asks for its approval, mirrors the approval
 * state, and never touches Meta's rows. Twilio is mocked.
 */
describe.skipIf(!TEST_DATABASE_URL)('WhatsApp templates on Twilio (integration)', { timeout: 60_000 }, () => {
  const client = postgres(TEST_DATABASE_URL ?? 'postgres://unused', { prepare: false, max: 2 })
  const db = drizzle(client, { schema: DB_SCHEMA })
  const s = DB_SCHEMA
  const savedEnv: Record<string, string | undefined> = {}
  let savedSettings: typeof s.whatsappSettings.$inferSelect | undefined
  let savedTwilio: (typeof s.whatsappTemplates.$inferSelect)[] = []
  let savedMeta: (typeof s.whatsappTemplates.$inferSelect)[] = []
  let wa: typeof import('./server')
  let list: typeof import('./templates.lib')
  let locales: readonly string[]
  let approvalStatus = 'approved'
  const calls: { method: string; url: string }[] = []

  const META_ROW = { provider: 'meta', name: 'tallaby_order_placed', language: 'en', status: 'approved', metaTemplateId: 'meta-template-1' } as const
  const metaKey = () => and(eq(s.whatsappTemplates.provider, 'meta'), eq(s.whatsappTemplates.name, META_ROW.name), eq(s.whatsappTemplates.language, META_ROW.language))
  const total = () => list.WHATSAPP_TEMPLATE_LIST.length * locales.length
  const count = (method: string, re: RegExp) => calls.filter((c) => c.method === method && re.test(c.url)).length
  const twilioRows = () => db.select().from(s.whatsappTemplates).where(eq(s.whatsappTemplates.provider, 'twilio'))

  beforeAll(async () => {
    process.env.DATABASE_URL = TEST_DATABASE_URL
    for (const key of ENV_KEYS) savedEnv[key] = process.env[key]
    for (const key of ENV_KEYS) delete process.env[key]
    Object.assign(process.env, TWILIO_ENV)
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string | URL, init?: RequestInit) => {
        const href = String(url)
        const method = init?.method ?? 'GET'
        calls.push({ method, url: href })
        if (method === 'POST' && href === 'https://content.twilio.com/v1/Content') {
          return new Response(JSON.stringify({ sid: `HX${hex32()}` }), { status: 201 })
        }
        if (method === 'POST' && href.endsWith('/ApprovalRequests/whatsapp')) {
          return new Response(JSON.stringify({ status: 'received' }), { status: 201 })
        }
        if (method === 'GET' && href.endsWith('/ApprovalRequests')) {
          return new Response(JSON.stringify({ whatsapp: { status: approvalStatus, category: 'UTILITY' } }), { status: 200 })
        }
        return new Response('{}', { status: 404 })
      })
    )
    wa = await import('./server')
    list = await import('./templates.lib')
    locales = (await import('./events.lib')).WHATSAPP_LOCALES

    ;[savedSettings] = await db.select().from(s.whatsappSettings).where(eq(s.whatsappSettings.id, 1))
    await db
      .insert(s.whatsappSettings)
      .values({ id: 1, provider: 'twilio' })
      .onConflictDoUpdate({ target: s.whatsappSettings.id, set: { provider: 'twilio' } })
    savedTwilio = await twilioRows()
    savedMeta = await db.select().from(s.whatsappTemplates).where(metaKey())
    await db.delete(s.whatsappTemplates).where(eq(s.whatsappTemplates.provider, 'twilio'))
    await db.delete(s.whatsappTemplates).where(metaKey())
    await db.insert(s.whatsappTemplates).values(META_ROW)
  }, 60_000)

  afterAll(async () => {
    vi.unstubAllGlobals()
    for (const key of ENV_KEYS) {
      if (savedEnv[key] === undefined) delete process.env[key]
      else process.env[key] = savedEnv[key]
    }
    await db.delete(s.whatsappTemplates).where(eq(s.whatsappTemplates.provider, 'twilio'))
    await db.delete(s.whatsappTemplates).where(metaKey())
    if (savedTwilio.length > 0) await db.insert(s.whatsappTemplates).values(savedTwilio)
    if (savedMeta.length > 0) await db.insert(s.whatsappTemplates).values(savedMeta)
    if (savedSettings) await db.update(s.whatsappSettings).set(savedSettings).where(eq(s.whatsappSettings.id, 1))
    else await db.delete(s.whatsappSettings).where(eq(s.whatsappSettings.id, 1))
    await client.end()
  })

  it('creates every template x language once and asks for its approval', async () => {
    const result = await wa.submitWhatsAppTemplates()
    expect(result).toEqual({ ok: true, provider: 'twilio', submitted: total(), skipped: 0, failed: [] })
    expect(count('POST', /\/v1\/Content$/)).toBe(total())
    expect(count('POST', /\/ApprovalRequests\/whatsapp$/)).toBe(total())
    const rows = await twilioRows()
    expect(rows).toHaveLength(total())
    for (const row of rows) {
      expect(row.contentSid).toMatch(/^HX[0-9a-f]{32}$/)
      expect(row.status).toBe('pending')
    }
  })

  it('a second submit creates and requests nothing', async () => {
    const before = calls.length
    const result = await wa.submitWhatsAppTemplates()
    expect(result).toEqual({ ok: true, provider: 'twilio', submitted: 0, skipped: total(), failed: [] })
    expect(calls.length).toBe(before)
  })

  it('sync maps the approval state onto every row', async () => {
    approvalStatus = 'approved'
    const result = await wa.syncWhatsAppTemplates()
    expect(result).toEqual({ ok: true, provider: 'twilio', updated: total(), skipped: 0, total: total() })
    const rows = await twilioRows()
    expect(rows.every((r) => r.status === 'approved' && r.category === 'UTILITY' && r.contentSid !== null)).toBe(true)
  })

  it('retries only the approval request when it failed after the content was created', async () => {
    const one = and(eq(s.whatsappTemplates.provider, 'twilio'), eq(s.whatsappTemplates.name, META_ROW.name), eq(s.whatsappTemplates.language, 'en'))
    await db.update(s.whatsappTemplates).set({ status: 'not_submitted' }).where(one)
    const before = calls.length
    const result = await wa.submitWhatsAppTemplates()
    expect(result).toEqual({ ok: true, provider: 'twilio', submitted: 1, skipped: total() - 1, failed: [] })
    expect(calls.slice(before).map((c) => `${c.method} ${c.url.replace(/HX[0-9a-f]{32}/, 'HX')}`)).toEqual([
      'POST https://content.twilio.com/v1/Content/HX/ApprovalRequests/whatsapp',
    ])
  })

  it("never touches Meta's rows", async () => {
    const [row] = await db.select().from(s.whatsappTemplates).where(metaKey())
    expect(row).toMatchObject({ status: 'approved', metaTemplateId: 'meta-template-1', contentSid: null })
  })

  it('reports not_configured when Twilio env is missing', async () => {
    for (const key of ENV_KEYS) delete process.env[key]
    try {
      expect(await wa.submitWhatsAppTemplates()).toEqual({ ok: false, error: 'not_configured' })
      expect(await wa.syncWhatsAppTemplates()).toEqual({ ok: false, error: 'not_configured' })
    } finally {
      Object.assign(process.env, TWILIO_ENV)
    }
  })
})
