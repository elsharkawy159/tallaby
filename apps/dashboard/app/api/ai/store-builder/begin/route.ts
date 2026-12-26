import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createSharedRateLimiter } from "@workspace/redis";
import { isAccessError, requireStore } from "@/lib/auth/require-seller.server";
import { getSellerStores } from "@/lib/stores/current-store.server";
import { aiStoreHomeOn } from "@/app/[locale]/(main)/ai-builder/builder-access.server";
import { toView } from "@/app/[locale]/(main)/ai-builder/builder-chat.server";
import { buildTarget, startBuildFromHome } from "@/app/[locale]/(main)/ai-builder/builder-chat-v2.server";
import { BUILDER_LIMITS, type BuilderChatResponse, type BuilderErrorCode } from "@/app/[locale]/(main)/ai-builder/builder.dto";
import { imageTypeOf } from "@/app/[locale]/(main)/ai-builder/builder-upload.lib";

/**
 * "Set up with AI" on the dashboard home (ROADMAP.md F-158b, F-158g): the words,
 * link, colour, delivery price, logo and page screenshots in one form, read by one model call. The
 * store must be the session seller's own (staff can't) and never published.
 * Screenshots go to the model from memory and are not stored.
 */

export const maxDuration = 60;

const burstLimiter = createSharedRateLimiter({ name: "ai-store-builder-begin", limit: 5, windowMs: 60_000 });

const STATUS: Partial<Record<BuilderErrorCode, number>> = {
  unauthorized: 401,
  disabled: 404,
  badInput: 400,
  tooLarge: 413,
  badFile: 415,
  rateLimited: 429,
  tooManyBuilds: 429,
  storeLimit: 409,
  storePublished: 409,
  creditsNotLive: 402,
  failed: 500,
};
const fail = (error: BuilderErrorCode) => NextResponse.json<BuilderChatResponse>({ ok: false, error }, { status: STATUS[error] ?? 422 });

const hex = z.string().regex(/^#[0-9a-f]{6}$/i).transform((value) => value.toLowerCase());
const fieldsSchema = z.object({
  storeId: z.string().uuid(),
  storeType: z.enum(["store", "landing"]).default("store"),
  text: z.string().trim().max(BUILDER_LIMITS.textMax).default(""),
  links: z.string().trim().max(500).default(""),
  /** The last posts of their Instagram page, read a moment ago (F-160a). */
  pageText: z.string().trim().max(BUILDER_LIMITS.pageTextMax).default(""),
  color: hex.nullable().default(null),
  logoColors: z.array(hex).max(3).default([]),
  shippingPrice: z.number().min(0).max(10_000).multipleOf(0.01).nullable().default(null),
  fileFollows: z.boolean().default(false),
});

/** The image's bytes and real type, or why not. */
async function readImage(file: FormDataEntryValue): Promise<{ data: Uint8Array; mediaType: "image/jpeg" | "image/png" | "image/webp" } | BuilderErrorCode> {
  if (!(file instanceof File) || file.size === 0) return "badFile";
  if (file.size > BUILDER_LIMITS.maxImageBytes) return "tooLarge";
  const data = new Uint8Array(await file.arrayBuffer());
  const mediaType = imageTypeOf(data);
  return mediaType ? { data, mediaType } : "badFile";
}

export async function POST(request: NextRequest) {
  // Every photo at its limit, plus the fields.
  if (Number(request.headers.get("content-length") ?? 0) > (BUILDER_LIMITS.shots + 1) * BUILDER_LIMITS.maxImageBytes + 64 * 1024) return fail("tooLarge");
  const form = await request.formData().catch(() => null);
  let raw: unknown = null;
  try {
    raw = JSON.parse(String(form?.get("fields") ?? ""));
  } catch {
    // Not JSON: refused by the schema.
  }
  const fields = fieldsSchema.safeParse(raw);
  if (!form || !fields.success) return fail("badInput");

  let sellerId: string;
  try {
    sellerId = (await requireStore(fields.data.storeId, { forWrite: true })).seller.sellerId;
  } catch (error) {
    if (isAccessError(error)) return fail("unauthorized");
    throw error;
  }
  if (!aiStoreHomeOn()) return fail("disabled");
  if (!(await burstLimiter.consume(sellerId)).ok) return fail("rateLimited");

  const shotFiles = form.getAll("shot");
  const logoFile = form.get("logo");
  if (shotFiles.length > BUILDER_LIMITS.shots) return fail("tooManyPhotos");
  if (fields.data.text.length < 3 && !shotFiles.length && !logoFile) return fail("invalidAnswer");
  const [logo, ...shots] = await Promise.all([logoFile ? readImage(logoFile) : null, ...shotFiles.map(readImage)]);
  if (typeof logo === "string") return fail(logo);
  const bad = shots.find((shot) => typeof shot === "string");
  if (typeof bad === "string") return fail(bad);

  try {
    const target = await buildTarget(sellerId, (await getSellerStores()).maxStores, fields.data.storeId);
    if (!target.ok) return fail(target.error);
    const { storeType, text, links, pageText, color, logoColors, shippingPrice, fileFollows } = fields.data;
    const started = await startBuildFromHome(sellerId, target.storeId, {
      storeType,
      text,
      links,
      pageText,
      color,
      logoColors,
      shippingPrice,
      fileFollows,
      logo: logo ?? null,
      shots: shots.filter((shot) => shot !== null && typeof shot !== "string"),
    });
    if (!started.ok) return fail(started.error);
    return NextResponse.json<BuilderChatResponse>({ ok: true, view: toView(started.build, started.notice ?? null) });
  } catch (error) {
    console.error("[ai-builder] begin failed", error instanceof Error ? error.message : error);
    return fail("failed");
  }
}
