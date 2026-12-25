"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { createRateLimiter } from "@workspace/lib/http/rate-limit";
import { createSharedRateLimiter } from "@workspace/redis";
import { MEDIA_BUYER_PHOTO_TYPES, mediaBuyerPhotoProblem } from "@workspace/lib/media-buyers";
import {
  createMediaBuyerPhotoUploadUrl,
  deleteOwnMediaBuyerProfile,
  getOwnMediaBuyerProfile,
  saveOwnMediaBuyerProfile,
  setOwnMediaBuyerPaused,
} from "@workspace/lib/media-buyers/server";
import { SITE_URL } from "@/lib/marketing/site.lib";
import { createClient } from "@/supabase/server";
import type { MediaBuyerActionResult, MediaBuyerErrorKey, MediaBuyerLoadResult, MediaBuyerPhotoTicket } from "./media-buyers.dto";

/**
 * Actions of tallaby.com/media-buyers (ROADMAP.md F-151). A media buyer is a
 * plain Supabase user: nothing here creates a seller, store or wallet. The
 * user id always comes from the session, never from the client. Rate limits
 * are shared through Redis when it is on, like the signup ones.
 */

const linkLimiter = createSharedRateLimiter({ name: "media-buyer-link-ip", limit: 5, windowMs: 10 * 60_000 });
const linkEmailLimiter = createSharedRateLimiter({ name: "media-buyer-link-email", limit: 3, windowMs: 10 * 60_000 });
const saveLimiter = createSharedRateLimiter({ name: "media-buyer-save", limit: 12, windowMs: 10 * 60_000 });
const photoLimiter = createSharedRateLimiter({ name: "media-buyer-photo", limit: 20, windowMs: 10 * 60_000 });
const stateLimiter = createRateLimiter({ limit: 20, windowMs: 10 * 60_000 });

const fail = (error: MediaBuyerErrorKey): { ok: false; error: MediaBuyerErrorKey } => ({ ok: false, error });

async function sessionUser() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
}

/** Whether the signed-in user has a profile; the page loads this after sign-in. */
export async function loadMediaBuyerState(): Promise<MediaBuyerLoadResult> {
  const user = await sessionUser();
  if (!user) return { signedIn: false };
  try {
    return { signedIn: true, email: user.email ?? "", profile: await getOwnMediaBuyerProfile(user.id) };
  } catch (error) {
    console.error("[media-buyers] load failed", error);
    return { signedIn: true, email: user.email ?? "", profile: null };
  }
}

const emailSchema = z.string().trim().toLowerCase().max(254).email();

/** Emails a sign-in link that returns to /media-buyers (never the seller signup callback). */
export async function sendMediaBuyerSignInLink(email: string, locale: string): Promise<MediaBuyerActionResult> {
  const parsed = emailSchema.safeParse(email);
  if (!parsed.success) return fail("invalidInput");
  const h = await headers();
  if (!(await linkLimiter.consume(getClientIp(h) ?? "unknown")).ok || !(await linkEmailLimiter.consume(parsed.data)).ok) return fail("rateLimited");
  const next = locale === "en" ? "en" : "ar";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${h.get("origin") ?? SITE_URL}/api/auth/media-buyers-callback?locale=${next}` },
  });
  if (error) {
    console.error("[media-buyers] sign-in link failed", error.message);
    return fail("generic");
  }
  return { ok: true };
}

const photoSchema = z.object({ type: z.string().max(40), size: z.number().int().positive().max(100 * 1024 * 1024) });

/** A signed upload for the buyer's own photo folder; the browser then uploads the file to it. */
export async function createMediaBuyerPhotoTicket(input: { type: string; size: number }): Promise<MediaBuyerActionResult<MediaBuyerPhotoTicket>> {
  const user = await sessionUser();
  if (!user) return fail("unauthenticated");
  const parsed = photoSchema.safeParse(input);
  if (!parsed.success || mediaBuyerPhotoProblem(parsed.data) || !(MEDIA_BUYER_PHOTO_TYPES as readonly string[]).includes(parsed.data.type)) {
    return fail("invalidPhoto");
  }
  if (!(await photoLimiter.consume(user.id)).ok) return fail("rateLimited");
  const result = await createMediaBuyerPhotoUploadUrl(user.id, parsed.data.type);
  if (!result.success) return fail(result.error === "invalid_type" ? "invalidPhoto" : "generic");
  return { ok: true, path: result.path, token: result.token };
}

/** Saves the profile (create or edit). An approved profile goes back to review when text, photo or contact changes. */
export async function saveMediaBuyerProfile(input: unknown): Promise<MediaBuyerActionResult<{ status: string }>> {
  const user = await sessionUser();
  if (!user) return fail("unauthenticated");
  if (!(await saveLimiter.consume(user.id)).ok) return fail("rateLimited");
  try {
    const result = await saveOwnMediaBuyerProfile(user.id, Boolean(user.email_confirmed_at), input);
    if (result.success) return { ok: true, status: result.status };
    if (result.error === "email_not_confirmed") return fail("emailNotConfirmed");
    return fail(result.error === "invalid_photo" ? "invalidPhoto" : "invalidInput");
  } catch (error) {
    console.error("[media-buyers] save failed", error);
    return fail("generic");
  }
}

export async function pauseMediaBuyerProfile(paused: boolean): Promise<MediaBuyerActionResult<{ status: string }>> {
  const user = await sessionUser();
  if (!user) return fail("unauthenticated");
  if (!stateLimiter.check(user.id)) return fail("rateLimited");
  try {
    const result = await setOwnMediaBuyerPaused(user.id, paused === true);
    if (result.success) return { ok: true, status: result.status };
    return fail(result.error === "not_found" ? "notFound" : "invalidState");
  } catch (error) {
    console.error("[media-buyers] pause failed", error);
    return fail("generic");
  }
}

export async function deleteMediaBuyerProfile(): Promise<MediaBuyerActionResult> {
  const user = await sessionUser();
  if (!user) return fail("unauthenticated");
  if (!stateLimiter.check(user.id)) return fail("rateLimited");
  try {
    await deleteOwnMediaBuyerProfile(user.id);
    return { ok: true };
  } catch (error) {
    console.error("[media-buyers] delete failed", error);
    return fail("generic");
  }
}
