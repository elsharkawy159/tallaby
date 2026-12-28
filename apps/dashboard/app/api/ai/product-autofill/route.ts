import { NextResponse, type NextRequest } from "next/server"
import { aiConfigured, aiErrorKind, checkDailyCap, logAiUsage, modelIdForTier } from "@workspace/ai"
import { db, eq, sellers } from "@workspace/db"
import { isPaidActive } from "@workspace/lib/billing"
import { claimAiCredits, getAiCreditStatus, refundAiCredit } from "@workspace/lib/billing/credits"
import { aiCreditCost } from "@workspace/lib/billing/credit-costs"
import { getBillingState } from "@workspace/lib/billing/server"
import { recordAutofillPrompt } from "@workspace/lib/products/ai-prompts/server"
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server"
import { requireProductStore, taxonomyScopeOf } from "@/lib/products/product-store.server"
import { createSharedRateLimiter } from "@workspace/redis"
import { autofillProduct } from "@/app/[locale]/(main)/stores/[storeId]/products/add/ai/ai-autofill.server"
import {
  AUTOFILL_FEATURE,
  AUTOFILL_LIMITS,
  validateAutofillInput,
  type AutofillErrorCode,
  type AutofillFile,
  type ProductAutofillResponse,
} from "@/app/[locale]/(main)/stores/[storeId]/products/add/ai/ai-autofill.dto"

/**
 * AI product autofill (PLAN.md AI-1): photos, a PDF and/or text → form values. Never saves.
 * Staff (F-09d): a member of the page's shared store with products.manage uses
 * it with the OWNER's account: the owner's credits, under the owner's daily cap.
 */

export const maxDuration = 60

// Bursts only; the daily cap below is the real, cross-instance limit.
const PRO_DAILY_MULTIPLIER = 10

const burstLimiter = createSharedRateLimiter({ name: "ai-product-autofill", limit: 5, windowMs: 60_000 })

const dailyLimit = () => {
  const value = Number(process.env.AI_PRODUCT_AUTOFILL_DAILY_LIMIT)
  return Number.isInteger(value) && value >= 0 ? value : 30
}

const STATUS: Record<AutofillErrorCode, number> = {
  unauthorized: 401,
  disabled: 503,
  empty: 400,
  tooLarge: 413,
  photosTooLarge: 413,
  pdfTooLarge: 413,
  pdfTooLong: 413,
  badFile: 415,
  rateLimited: 429,
  dailyLimit: 429,
  noCredits: 402,
  busy: 503,
  timeout: 504,
  failed: 502,
}

const fail = (error: AutofillErrorCode) =>
  NextResponse.json<ProductAutofillResponse>({ ok: false, error }, { status: STATUS[error] })

async function readFile(value: FormDataEntryValue): Promise<AutofillFile | null> {
  if (typeof value === "string") return null
  return { mediaType: value.type, size: value.size, data: new Uint8Array(await value.arrayBuffer()) }
}

export async function POST(request: NextRequest) {
  // No seller account of their own: maybe staff of the page's store (checked below, before any AI).
  let sellerId: string | null
  try {
    sellerId = (await requireSeller({ forWrite: true })).sellerId
  } catch (error) {
    if (!isAccessError(error)) throw error
    if (error.code !== "no_seller") return fail("unauthorized")
    sellerId = null
  }

  if (!aiConfigured()) return fail("disabled")

  // Reject an oversized body before reading it.
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > AUTOFILL_LIMITS.maxTotalBytes + 64 * 1024) return fail("tooLarge")

  let form: FormData
  try {
    form = await request.formData()
  } catch {
    return fail("badFile")
  }

  const text = typeof form.get("text") === "string" ? (form.get("text") as string) : ""
  const images = (await Promise.all(form.getAll("images").map(readFile))).filter((f): f is AutofillFile => f !== null)
  const pdfEntry = form.get("pdf")
  const pdf = pdfEntry ? await readFile(pdfEntry) : null

  const currentEntry = form.get("current")
  const current = typeof currentEntry === "string" && currentEntry.trim() ? currentEntry : null

  const input = { text, images, pdf, current }
  const invalid = validateAutofillInput(input)
  if (invalid) return fail(invalid)

  // The page's store (F-87d): its own category names go in the prompt. Checked
  // against the session like every store id from a client; a foreign, deleted
  // or forged one is refused before any AI is used.
  let taxonomy
  let storeId: string
  let isStaff = false
  try {
    const productStore = await requireProductStore(form.get("storeId"), { read: true, staff: "products.manage" })
    storeId = productStore.store.id
    taxonomy = taxonomyScopeOf(productStore)
    // Staff spend the store owner's credits; the owner's own id is unchanged.
    if (productStore.actor.kind === "staff") {
      sellerId = productStore.seller.sellerId
      isStaff = true
    }
  } catch (error) {
    if (isAccessError(error)) return fail("unauthorized")
    throw error
  }

  if (!sellerId) return fail("unauthorized")
  const accountId: string = sellerId
  if (!(await burstLimiter.consume(accountId)).ok) return fail("rateLimited")
  // Once credits are on (0136, F-57), Pro's 2,000 a month needs a higher abuse guard.
  const billing = await getBillingState().catch(() => null)
  if (!billing) return fail("failed")
  const planRow = billing.billingLive
    ? (await db.select({ plan: sellers.plan, planExpiresAt: sellers.planExpiresAt, planGraceUntil: sellers.planGraceUntil }).from(sellers).where(eq(sellers.id, accountId)))[0]
    : null
  const limit = planRow && isPaidActive(planRow) ? dailyLimit() * PRO_DAILY_MULTIPLIER : dailyLimit()
  // Fails closed: without the usage table (0110) there is no cap, so no AI.
  const cap = await checkDailyCap(accountId, AUTOFILL_FEATURE, limit).catch((error: unknown) => {
    console.error("[ai] daily cap check failed", error instanceof Error ? error.message : error)
    return null
  })
  if (!cap) return fail("failed")
  if (!cap.allowed) {
    await logAiUsage({ sellerId: accountId, feature: AUTOFILL_FEATURE, model: modelIdForTier("fast"), status: "blocked", errorCode: "daily_limit" })
    return fail("dailyLimit")
  }

  // Credits (F-57): take one before the call, give it back if it fails or was cached.
  // Fails closed, like the cap: if credits can't be checked, no AI.
  let creditReference: string | null = null
  // The price comes from the credit table (F-136); a free feature takes nothing.
  const creditCost = aiCreditCost(AUTOFILL_FEATURE)
  if (billing.billingLive && creditCost > 0) {
    const claim = await claimAiCredits(accountId, AUTOFILL_FEATURE, creditCost).catch((error: unknown) => {
      console.error("[ai] credit claim failed", error instanceof Error ? error.message : error)
      return null
    })
    if (!claim) return fail("failed")
    if (!claim.ok) {
      await logAiUsage({ sellerId: accountId, feature: AUTOFILL_FEATURE, model: modelIdForTier("fast"), status: "blocked", errorCode: "no_credits" })
      return fail("noCredits")
    }
    creditReference = claim.reference
  }
  const giveBack = async () => {
    if (creditReference) await refundAiCredit(accountId, creditReference).catch(() => {})
  }

  try {
    const { output, cached, messageId } = await autofillProduct(taxonomy, input)
    if (cached) await giveBack()
    // For Admin's product page (0181): the text and file counts only. Best-effort, never throws.
    await recordAutofillPrompt({
      sellerId: accountId,
      storeId,
      mode: current ? "edit" : "add",
      text,
      imageCount: images.length,
      hasPdf: pdf !== null,
      cached,
    })
    // The balance is the owner's account data: staff don't see it (owner-only, like the wallet).
    const credits = billing.billingLive && !isStaff ? await getAiCreditStatus(accountId).catch(() => null) : null
    return NextResponse.json<ProductAutofillResponse>({
      ok: true,
      // A cached answer made no model call, so it does not use up a call.
      result: {
        output,
        remainingToday: Math.max(0, cap.remaining - (cached ? 0 : 1)),
        ...(credits && { creditsRemaining: credits.total }),
        ...(messageId && { messageId }),
      },
    })
  } catch (error) {
    await giveBack()
    // The usage rows (with the error codes) are written by generateStructured.
    console.error("[ai] product autofill failed", error instanceof Error ? error.message : error)
    // Every model was tried; tell the seller whether to wait or change the input.
    return fail(aiErrorKind(error))
  }
}
