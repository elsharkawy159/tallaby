import { NextResponse, type NextRequest } from "next/server";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { MATE_LOCALES, type MateErrorCode, type MateLocale, type MateResponse } from "@/lib/mate/mate.dto";
import { mateHealthCard } from "@/lib/mate/mate.server";
import { MATE_STATUS } from "@/lib/mate/mate-status.lib";

/**
 * Tallaby Mate's free health card, the "What is my store health?" ready
 * question (docs/plans/tallaby-mate.md §2, §5.3, owner D3): computed in code,
 * no AI and no point. GET ?storeId=<uuid>&locale=ar|en.
 */

// A handful of reads per card; this only stops a loop.
const burstLimiter = createRateLimiter({ limit: 20, windowMs: 60_000 });

const fail = (error: MateErrorCode) => NextResponse.json<MateResponse>({ ok: false, error }, { status: MATE_STATUS[error] });

export async function GET(request: NextRequest) {
  let seller: { sellerId: string; userId: string };
  try {
    const context = await requireSeller();
    seller = { sellerId: context.sellerId, userId: context.userId };
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return fail("unauthorized");
  }

  const storeId = request.nextUrl.searchParams.get("storeId") ?? "";
  const localeParam = request.nextUrl.searchParams.get("locale");
  const locale: MateLocale = (MATE_LOCALES as readonly string[]).includes(localeParam ?? "") ? (localeParam as MateLocale) : "ar";
  if (!storeId) return fail("invalid");
  if (!burstLimiter.check(seller.sellerId)) return fail("rateLimited");

  try {
    const result = await mateHealthCard(seller, { storeId, locale });
    return result.ok ? NextResponse.json<MateResponse>(result) : fail(result.error);
  } catch (error) {
    console.error("[mate] health card failed", error instanceof Error ? error.name : "unknown");
    return fail("failed");
  }
}
