import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSharedRateLimiter } from "@workspace/redis";
import { isAccessError, requireSeller } from "@/lib/auth/require-seller.server";
import { instagramUsername, readInstagramPage } from "@/lib/instagram/business-discovery.server";
import type { BrandPageResponse } from "@/app/[locale]/(main)/_components/ai-store-form.lib";

/**
 * The brand on the seller's Instagram page, for the "Set up with AI" form
 * (ROADMAP.md F-160a): it fills the logo and the description, and the seller
 * edits them before anything is sent. Nothing is saved here.
 */

export const maxDuration = 30;

const limiter = createSharedRateLimiter({ name: "ai-store-builder-page", limit: 10, windowMs: 10 * 60_000 });
const bodySchema = z.object({ link: z.string().trim().min(1).max(500) }).strict();

const fail = (error: Extract<BrandPageResponse, { ok: false }>["error"], status: number) => NextResponse.json<BrandPageResponse>({ ok: false, error }, { status });

export async function POST(request: NextRequest) {
  let sellerId: string;
  try {
    sellerId = (await requireSeller({ forWrite: true })).sellerId;
  } catch (error) {
    if (isAccessError(error)) return fail("failed", 401);
    throw error;
  }
  const body = bodySchema.safeParse(await request.json().catch(() => null));
  const username = body.success ? instagramUsername(body.data.link) : null;
  if (!username) return fail("notFound", 400);
  if (!(await limiter.consume(sellerId)).ok) return fail("failed", 429);

  const result = await readInstagramPage(username);
  if (!result.ok) return fail(result.error, result.error === "notFound" ? 404 : 502);
  const { name, bio, captions, logo } = result.page;
  return NextResponse.json<BrandPageResponse>({
    ok: true,
    page: { name: name ?? username, bio, captions, logo: logo && `data:${logo.mime};base64,${Buffer.from(logo.bytes).toString("base64")}` },
  });
}
