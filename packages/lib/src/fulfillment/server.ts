import {
  db,
  and,
  asc,
  desc,
  eq,
  inArray,
  fulfillmentPlans,
  sellerFulfillmentAgreements,
  sellerFulfillmentProfiles,
  sellerFulfillmentServices,
  sellers,
} from '@workspace/db'
import {
  BASELINE_DELIVERY_PLAN_CODE,
  FULFILLMENT_SERVICE_TYPES,
  SELLER_TERMS_VERSION,
  type FulfillmentAgreementStatus,
  type FulfillmentReviewStatus,
  type FulfillmentServiceStatus,
  type FulfillmentServiceType,
} from './constants'
import { normalizeServiceChoices } from './choices'
import { plansForService, toFulfillmentPlanView } from './plan-view'
import { nextReviewStatus, planServiceRequests } from './request'
import { baselineService, buildInitialServiceRows } from './resolve'
import type {
  AgreementRate,
  FulfillmentPlanView,
  PlanPricing,
  LocalizedText,
  SellerServiceRow,
  ServiceConfig,
} from './types'
import { collectCatalogIssues, fulfillmentRequestSchema, type FulfillmentRequest } from './validate'

/**
 * Server-only fulfillment persistence. Kept out of the `./index` barrel so
 * client components importing constants/validation never pull in the DB.
 * Import from `@workspace/lib/fulfillment/server`.
 */

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0]
type Queryable = Tx | typeof db

export class FulfillmentError extends Error {
  constructor(
    message: string,
    readonly code:
      | 'baseline_plan_missing'
      | 'service_not_found'
      | 'invalid_transition'
      | 'plan_not_found',
  ) {
    super(message)
    this.name = 'FulfillmentError'
  }
}

/**
 * The constraint name of a Postgres unique violation (SQLSTATE 23505), or null.
 * drizzle-orm wraps driver errors in DrizzleQueryError whose message is just
 * "Failed query: ..."; the postgres error lives on `.cause`.
 */
export function uniqueViolationConstraint(error: unknown): string | null {
  for (let e: unknown = error, depth = 0; e && depth < 4; e = (e as { cause?: unknown }).cause, depth++) {
    const pg = e as { code?: string; constraint_name?: string; constraint?: string }
    if (pg.code === '23505') return pg.constraint_name ?? pg.constraint ?? ''
  }
  return null
}

// ---------------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------------

export async function listFulfillmentPlans(
  options: { activeOnly?: boolean } = {},
  q: Queryable = db,
): Promise<FulfillmentPlanView[]> {
  const rows = await q
    .select()
    .from(fulfillmentPlans)
    .where(options.activeOnly ? eq(fulfillmentPlans.isActive, true) : undefined)
    .orderBy(asc(fulfillmentPlans.serviceType), asc(fulfillmentPlans.sortOrder), asc(fulfillmentPlans.code))
  return rows.map(toFulfillmentPlanView)
}

/** The baseline delivery plan id. Looked up regardless of `is_active`: it describes existing behavior. */
export async function getBaselineDeliveryPlanId(q: Queryable = db): Promise<string> {
  const [plan] = await q
    .select({ id: fulfillmentPlans.id })
    .from(fulfillmentPlans)
    .where(eq(fulfillmentPlans.code, BASELINE_DELIVERY_PLAN_CODE))
    .limit(1)
  if (!plan) {
    throw new FulfillmentError(
      `Baseline delivery plan "${BASELINE_DELIVERY_PLAN_CODE}" is missing. Apply migration 0040.`,
      'baseline_plan_missing',
    )
  }
  return plan.id
}

export interface FulfillmentPlanInput {
  code: string
  serviceType: FulfillmentServiceType
  nameEn: string
  nameAr: string
  descriptionEn: string | null
  descriptionAr: string | null
  features: LocalizedText[]
  limits: Record<string, unknown> | null
  pricing: PlanPricing | null
  shippingSpeed: 'standard' | 'expedited' | 'priority' | 'one_day' | 'same_day' | null
  availability: { governorates?: string[] } | null
  isActive: boolean
  sortOrder: number
}

export async function createFulfillmentPlan(input: FulfillmentPlanInput, database: typeof db = db) {
  const [row] = await database.insert(fulfillmentPlans).values(input).returning({ id: fulfillmentPlans.id })
  return row!
}

/** `code` and `serviceType` are immutable after creation: seller rows reference the pair. */
export async function updateFulfillmentPlan(
  planId: string,
  input: Omit<FulfillmentPlanInput, 'code' | 'serviceType'>,
  database: typeof db = db,
) {
  const [row] = await database
    .update(fulfillmentPlans)
    .set({ ...input, updatedAt: new Date().toISOString() })
    .where(eq(fulfillmentPlans.id, planId))
    .returning({ id: fulfillmentPlans.id })
  if (!row) throw new FulfillmentError('Plan not found', 'plan_not_found')
  return row
}

export async function setFulfillmentPlanActive(planId: string, isActive: boolean, database: typeof db = db) {
  const [row] = await database
    .update(fulfillmentPlans)
    .set({ isActive, updatedAt: new Date().toISOString() })
    .where(eq(fulfillmentPlans.id, planId))
    .returning({ id: fulfillmentPlans.id })
  if (!row) throw new FulfillmentError('Plan not found', 'plan_not_found')
  return row
}

// ---------------------------------------------------------------------------
// Seller setup (onboarding)
// ---------------------------------------------------------------------------

/**
 * Writes the seller's fulfillment profile and five service rows inside the
 * caller's transaction (the same one that creates the seller). Active columns
 * are today's baseline; requested columns hold the seller's choices.
 */
export async function createSellerFulfillmentSetup(
  tx: Tx,
  input: { sellerId: string; request: FulfillmentRequest; termsAcceptedAt: string },
) {
  const baselineDeliveryPlanId = await getBaselineDeliveryPlanId(tx)
  const now = new Date().toISOString()
  const rows = buildInitialServiceRows(input.request.services, baselineDeliveryPlanId)
  const needsContact = rows.some((row) => row.status === 'requested')

  await tx.insert(sellerFulfillmentProfiles).values({
    sellerId: input.sellerId,
    model: input.request.model,
    operationalDetails: input.request.details,
    pickupAddress: input.request.pickupAddress ?? null,
    submittedAt: now,
    termsAcceptedAt: input.termsAcceptedAt,
    termsVersion: SELLER_TERMS_VERSION,
    reviewStatus: needsContact ? 'pending_contact' : 'configured',
  })

  await tx.insert(sellerFulfillmentServices).values(
    rows.map((row) => ({
      sellerId: input.sellerId,
      serviceType: row.serviceType,
      requestedProvider: row.requestedProvider,
      requestedPlanId: row.requestedPlanId,
      requestedConfig: row.requestedConfig,
      requestedAt: now,
      activeProvider: row.activeProvider,
      activePlanId: row.activePlanId,
      activeConfig: row.activeConfig,
      activatedAt: row.status === 'active' ? now : null,
      status: row.status,
    })),
  )

  return { needsContact }
}

// ---------------------------------------------------------------------------
// Seller requests (dashboard, P8-01)
// ---------------------------------------------------------------------------

export type FulfillmentRequestResult =
  | { success: true; changed: boolean; needsContact: boolean }
  | { success: false; error: 'invalid_input'; errors: Record<string, string> }
  | { success: false; error: 'service_paused'; serviceTypes: FulfillmentServiceType[] }
  | { success: false; error: 'seller_not_found' }

/** Key-order-independent JSON, so jsonb read back compares equal to the parsed input. */
function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

/**
 * Validates a seller's request against the schema and the live catalog.
 * Error values are the same stable codes the onboarding wizard uses.
 */
export async function validateFulfillmentRequest(
  raw: unknown,
  q: Queryable = db,
): Promise<{ success: true; request: FulfillmentRequest } | { success: false; errors: Record<string, string> }> {
  const errors: Record<string, string> = {}
  const add = (issues: { path: PropertyKey[]; message: string }[]) => {
    for (const issue of issues) errors[issue.path.map(String).join('.')] ??= issue.message
  }

  const parsed = fulfillmentRequestSchema.safeParse(raw)
  if (!parsed.success) {
    add(parsed.error.issues)
    return { success: false, errors }
  }

  const catalog = await listFulfillmentPlans({ activeOnly: true }, q)
  add(collectCatalogIssues(parsed.data.services, catalog))
  // "Tallaby handles it" must be backed by a plan in every service.
  if (parsed.data.model === 'tallaby_fulfillment') {
    for (const type of FULFILLMENT_SERVICE_TYPES) {
      if (plansForService(catalog, type).length === 0) errors[`services.${type}.planId`] ??= 'plan_unavailable'
    }
  }
  if (Object.keys(errors).length) return { success: false, errors }
  return { success: true, request: { ...parsed.data, services: normalizeServiceChoices(parsed.data.services) } }
}

/**
 * A seller asks Tallaby for services, with or without existing fulfillment
 * rows (signup no longer creates them). Writes the profile (answers + pickup
 * address) and `requested_*` only; `active_*` is never written except as the
 * baseline on a brand-new row, which is what the resolver already uses for a
 * missing row. Idempotent: re-submitting the same request writes nothing.
 *
 * `sellerId` must come from the session (the dashboard's requireSeller); it is
 * the only scope, and every statement filters by it.
 */
export async function upsertSellerFulfillmentRequest(
  input: { sellerId: string; request: unknown },
  database: typeof db = db,
): Promise<FulfillmentRequestResult> {
  const validated = await validateFulfillmentRequest(input.request, database)
  if (!validated.success) return { success: false, error: 'invalid_input', errors: validated.errors }
  const request = validated.request

  return database.transaction(async (tx): Promise<FulfillmentRequestResult> => {
    // Serializes concurrent requests from the same seller (double submits).
    const [seller] = await tx
      .select({ id: sellers.id })
      .from(sellers)
      .where(eq(sellers.id, input.sellerId))
      .for('update')
      .limit(1)
    if (!seller) return { success: false, error: 'seller_not_found' }

    const baselineDeliveryPlanId = await getBaselineDeliveryPlanId(tx)
    const [profile] = await tx
      .select()
      .from(sellerFulfillmentProfiles)
      .where(eq(sellerFulfillmentProfiles.sellerId, input.sellerId))
      .limit(1)
    const existing = await tx
      .select()
      .from(sellerFulfillmentServices)
      .where(eq(sellerFulfillmentServices.sellerId, input.sellerId))

    const plan = planServiceRequests(existing.map(toSellerServiceRow), request.services, baselineDeliveryPlanId)
    const blocked = plan.filter((p) => p.kind === 'blocked').map((p) => p.serviceType)
    if (blocked.length) return { success: false, error: 'service_paused', serviceTypes: blocked }

    const now = new Date().toISOString()
    const pickupAddress = request.pickupAddress ?? null
    const profileChanged =
      !profile ||
      profile.model !== request.model ||
      stableJson(profile.operationalDetails) !== stableJson(request.details) ||
      stableJson(profile.pickupAddress) !== stableJson(pickupAddress)
    const servicesChanged = plan.some((p) => p.kind !== 'unchanged')
    if (!profileChanged && !servicesChanged) {
      return { success: true, changed: false, needsContact: profile?.reviewStatus !== 'configured' }
    }

    for (const step of plan) {
      if (step.kind === 'insert') {
        const baseline = baselineService(step.serviceType, baselineDeliveryPlanId)
        await tx
          .insert(sellerFulfillmentServices)
          .values({
            sellerId: input.sellerId,
            serviceType: step.serviceType,
            requestedProvider: step.requested.provider,
            requestedPlanId: step.requested.planId,
            requestedConfig: step.requested.config,
            requestedAt: now,
            activeProvider: baseline.provider,
            activePlanId: baseline.planId,
            activeConfig: baseline.config,
            activatedAt: step.status === 'active' ? now : null,
            status: step.status,
          })
          // The seller row lock makes a race impossible; never overwrite a live row anyway.
          .onConflictDoNothing({ target: [sellerFulfillmentServices.sellerId, sellerFulfillmentServices.serviceType] })
      } else if (step.kind === 'update') {
        await tx
          .update(sellerFulfillmentServices)
          .set({
            requestedProvider: step.requested.provider,
            requestedPlanId: step.requested.planId,
            requestedConfig: step.requested.config,
            requestedAt: now,
            status: step.status,
            updatedBy: input.sellerId,
            updatedAt: now,
          })
          .where(
            and(
              eq(sellerFulfillmentServices.sellerId, input.sellerId),
              eq(sellerFulfillmentServices.serviceType, step.serviceType),
            ),
          )
      }
    }

    const statuses = await tx
      .select({ status: sellerFulfillmentServices.status })
      .from(sellerFulfillmentServices)
      .where(eq(sellerFulfillmentServices.sellerId, input.sellerId))
    const reviewStatus = nextReviewStatus(
      profile?.reviewStatus ?? null,
      statuses.map((row) => row.status),
    )

    if (profile) {
      await tx
        .update(sellerFulfillmentProfiles)
        .set({
          model: request.model,
          operationalDetails: request.details,
          pickupAddress,
          submittedAt: now,
          reviewStatus,
          updatedAt: now,
        })
        .where(eq(sellerFulfillmentProfiles.sellerId, input.sellerId))
    } else {
      await tx.insert(sellerFulfillmentProfiles).values({
        sellerId: input.sellerId,
        model: request.model,
        operationalDetails: request.details,
        pickupAddress,
        submittedAt: now,
        reviewStatus,
      })
    }

    return { success: true, changed: true, needsContact: reviewStatus !== 'configured' }
  })
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

export type SellerFulfillmentProfileRow = typeof sellerFulfillmentProfiles.$inferSelect
export type SellerFulfillmentServiceRow = typeof sellerFulfillmentServices.$inferSelect
export type SellerFulfillmentAgreementRow = typeof sellerFulfillmentAgreements.$inferSelect

export interface SellerFulfillmentOverview {
  profile: SellerFulfillmentProfileRow | null
  services: SellerFulfillmentServiceRow[]
  agreements: SellerFulfillmentAgreementRow[]
  plans: FulfillmentPlanView[]
}

export async function getSellerFulfillmentOverview(
  sellerId: string,
  options: { includeAgreements?: boolean } = {},
): Promise<SellerFulfillmentOverview> {
  const [profileRows, services, agreements, plans] = await Promise.all([
    db
      .select()
      .from(sellerFulfillmentProfiles)
      .where(eq(sellerFulfillmentProfiles.sellerId, sellerId))
      .limit(1),
    db.select().from(sellerFulfillmentServices).where(eq(sellerFulfillmentServices.sellerId, sellerId)),
    options.includeAgreements
      ? db
          .select()
          .from(sellerFulfillmentAgreements)
          .where(eq(sellerFulfillmentAgreements.sellerId, sellerId))
          .orderBy(desc(sellerFulfillmentAgreements.createdAt))
      : Promise.resolve([] as SellerFulfillmentAgreementRow[]),
    // All plans, not only active ones: a seller's row may point at a plan an
    // admin has since deactivated, and it still needs a name.
    listFulfillmentPlans(),
  ])

  const order = new Map(FULFILLMENT_SERVICE_TYPES.map((type, index) => [type, index]))
  services.sort((a, b) => order.get(a.serviceType)! - order.get(b.serviceType)!)

  return { profile: profileRows[0] ?? null, services, agreements, plans }
}

export function toSellerServiceRow(row: SellerFulfillmentServiceRow): SellerServiceRow {
  return {
    serviceType: row.serviceType,
    status: row.status,
    requestedProvider: row.requestedProvider,
    requestedPlanId: row.requestedPlanId,
    requestedConfig: (row.requestedConfig ?? {}) as ServiceConfig,
    activeProvider: row.activeProvider,
    activePlanId: row.activePlanId,
    activeConfig: (row.activeConfig ?? {}) as ServiceConfig,
  }
}

// ---------------------------------------------------------------------------
// Admin transitions
// ---------------------------------------------------------------------------

/** Statuses an admin may set directly. `active` only happens via activateSellerService. */
export type ManualServiceStatus = Exclude<FulfillmentServiceStatus, 'active'>

/**
 * Makes the requested configuration live: copies requested_* -> active_*.
 * This is the only code path that changes what orders run under.
 */
export async function activateSellerService(input: {
  sellerId: string
  serviceType: FulfillmentServiceType
  adminId: string
  agreementId?: string | null
  notes?: string | null
}, database: typeof db = db) {
  return database.transaction(async (tx) => {
    const [row] = await tx
      .select()
      .from(sellerFulfillmentServices)
      .where(
        and(
          eq(sellerFulfillmentServices.sellerId, input.sellerId),
          eq(sellerFulfillmentServices.serviceType, input.serviceType),
        ),
      )
      .for('update')
      .limit(1)
    if (!row) throw new FulfillmentError('Service row not found', 'service_not_found')

    const now = new Date().toISOString()
    await tx
      .update(sellerFulfillmentServices)
      .set({
        activeProvider: row.requestedProvider,
        activePlanId: row.requestedPlanId,
        activeConfig: row.requestedConfig,
        activatedAt: now,
        status: 'active',
        agreementId: input.agreementId ?? row.agreementId,
        notes: input.notes ?? row.notes,
        updatedBy: input.adminId,
        updatedAt: now,
      })
      .where(eq(sellerFulfillmentServices.id, row.id))

    await refreshProfileReviewStatus(tx, input.sellerId, input.adminId)
  })
}

/**
 * Moves a service through review states. Never touches active_* - except
 * `paused`, which the resolver already treats as "fall back to baseline".
 */
export async function setSellerServiceStatus(input: {
  sellerId: string
  serviceType: FulfillmentServiceType
  status: ManualServiceStatus
  adminId: string
  notes?: string | null
}, database: typeof db = db) {
  return database.transaction(async (tx) => {
    const [row] = await tx
      .update(sellerFulfillmentServices)
      .set({
        status: input.status,
        notes: input.notes ?? undefined,
        updatedBy: input.adminId,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(sellerFulfillmentServices.sellerId, input.sellerId),
          eq(sellerFulfillmentServices.serviceType, input.serviceType),
        ),
      )
      .returning({ id: sellerFulfillmentServices.id })
    if (!row) throw new FulfillmentError('Service row not found', 'service_not_found')

    await refreshProfileReviewStatus(tx, input.sellerId, input.adminId)
  })
}

/**
 * Keeps the profile's review status in step with its services: configured
 * once nothing is open, and back to "contacted" if an admin reopens a service
 * on a configured profile (the seller was already contacted before).
 */
async function refreshProfileReviewStatus(tx: Tx, sellerId: string, adminId: string) {
  const rows = await tx
    .select({ status: sellerFulfillmentServices.status })
    .from(sellerFulfillmentServices)
    .where(eq(sellerFulfillmentServices.sellerId, sellerId))
  const open = rows.some((row) =>
    (['requested', 'under_review', 'awaiting_agreement'] as FulfillmentServiceStatus[]).includes(row.status),
  )
  const now = new Date().toISOString()
  if (open) {
    await tx
      .update(sellerFulfillmentProfiles)
      .set({ reviewStatus: 'contacted', reviewedBy: adminId, updatedAt: now })
      .where(
        and(
          eq(sellerFulfillmentProfiles.sellerId, sellerId),
          eq(sellerFulfillmentProfiles.reviewStatus, 'configured'),
        ),
      )
    return
  }
  await tx
    .update(sellerFulfillmentProfiles)
    .set({ reviewStatus: 'configured', reviewedBy: adminId, updatedAt: now })
    .where(eq(sellerFulfillmentProfiles.sellerId, sellerId))
}

export async function updateSellerFulfillmentReview(input: {
  sellerId: string
  reviewStatus: FulfillmentReviewStatus
  adminNotes: string | null
  adminId: string
}, database: typeof db = db) {
  const [row] = await database
    .update(sellerFulfillmentProfiles)
    .set({
      reviewStatus: input.reviewStatus,
      adminNotes: input.adminNotes,
      reviewedBy: input.adminId,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(sellerFulfillmentProfiles.sellerId, input.sellerId))
    .returning({ sellerId: sellerFulfillmentProfiles.sellerId })
  if (!row) throw new FulfillmentError('Fulfillment profile not found', 'service_not_found')
}

// ---------------------------------------------------------------------------
// Agreements
// ---------------------------------------------------------------------------

export interface AgreementInput {
  sellerId: string
  serviceType: FulfillmentServiceType
  planId: string | null
  rates: AgreementRate[]
  effectiveFrom: string | null
  effectiveTo: string | null
  status: FulfillmentAgreementStatus
  notes: string | null
}

export async function upsertSellerFulfillmentAgreement(
  input: AgreementInput & { id?: string; adminId: string },
  database: typeof db = db,
) {
  const now = new Date().toISOString()
  const approvedBy = input.status === 'active' || input.status === 'accepted' ? input.adminId : undefined
  const values = {
    serviceType: input.serviceType,
    planId: input.planId,
    rates: input.rates,
    effectiveFrom: input.effectiveFrom,
    effectiveTo: input.effectiveTo,
    status: input.status,
    notes: input.notes,
    updatedAt: now,
    ...(approvedBy ? { approvedBy } : {}),
  }

  if (input.id) {
    const [row] = await database
      .update(sellerFulfillmentAgreements)
      .set(values)
      .where(
        and(
          eq(sellerFulfillmentAgreements.id, input.id),
          eq(sellerFulfillmentAgreements.sellerId, input.sellerId),
        ),
      )
      .returning({ id: sellerFulfillmentAgreements.id })
    if (!row) throw new FulfillmentError('Agreement not found', 'service_not_found')
    return row
  }

  const [row] = await database
    .insert(sellerFulfillmentAgreements)
    .values({ ...values, sellerId: input.sellerId, createdBy: input.adminId })
    .returning({ id: sellerFulfillmentAgreements.id })
  return row!
}

// ---------------------------------------------------------------------------
// Admin queue
// ---------------------------------------------------------------------------

export async function listOpenFulfillmentRequests(
  options: { status?: FulfillmentServiceStatus; serviceType?: FulfillmentServiceType } = {},
  database: typeof db = db,
) {
  const openStatuses: FulfillmentServiceStatus[] = options.status
    ? [options.status]
    : ['requested', 'under_review', 'awaiting_agreement']

  return database
    .select({
      id: sellerFulfillmentServices.id,
      sellerId: sellerFulfillmentServices.sellerId,
      businessName: sellers.businessName,
      supportPhone: sellers.supportPhone,
      serviceType: sellerFulfillmentServices.serviceType,
      status: sellerFulfillmentServices.status,
      requestedProvider: sellerFulfillmentServices.requestedProvider,
      requestedPlanId: sellerFulfillmentServices.requestedPlanId,
      activeProvider: sellerFulfillmentServices.activeProvider,
      activePlanId: sellerFulfillmentServices.activePlanId,
      requestedAt: sellerFulfillmentServices.requestedAt,
    })
    .from(sellerFulfillmentServices)
    .innerJoin(sellers, eq(sellers.id, sellerFulfillmentServices.sellerId))
    .where(
      and(
        inArray(sellerFulfillmentServices.status, openStatuses),
        options.serviceType ? eq(sellerFulfillmentServices.serviceType, options.serviceType) : undefined,
      ),
    )
    .orderBy(asc(sellerFulfillmentServices.requestedAt))
}

export * from './queue.server'
