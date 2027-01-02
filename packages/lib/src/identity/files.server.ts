import { randomUUID } from "node:crypto";
import { db, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";

import { readStoredStart } from "../storage/read-start.server";
import { ID_PHOTO_MAX_BYTES, IDENTITY_BUCKET, idPhotoPath, idPhotoTypeOf, idSides, idUploadSchema, type IdPhotoType, type IdSide } from "./identity.lib";

/**
 * Photos of IDs (0268). Server-only. The bucket has no policies: a browser
 * uploads only to an address signed here, in the folder of the person of the
 * session, and only an admin gets a link, for a minute.
 */

const bucket = () => getServiceClient().storage.from(IDENTITY_BUCKET);
const LINK_SECONDS = 60;
const KEEP_REFUSED_DAYS = 30;
const SWEEP_PAGE = 500;

export type SignedIdUploads = { checkId: string; uploads: { side: IdSide; path: string; token: string }[] };

/** Addresses for the photos of one new check. None of them can replace a photo that is there. */
export async function signIdentityUploads(userId: string, input: unknown): Promise<({ success: true } & SignedIdUploads) | { success: false; error: "invalid_input" | "upload_failed" }> {
  const parsed = idUploadSchema.safeParse(input);
  if (!parsed.success) return { success: false, error: "invalid_input" };
  const { idType, photos } = parsed.data;
  const checkId = randomUUID();
  const uploads = await Promise.all(
    idSides(idType).map(async (side) => {
      const path = idPhotoPath(userId, checkId, side, photos[side]!.type);
      const { data, error } = await bucket().createSignedUploadUrl(path);
      if (error || !data) logServerError("identity", "sign upload failed", { userId }, error);
      return data && !error ? { side, path, token: data.token } : null;
    }),
  );
  const signed = uploads.filter((upload) => upload !== null);
  return signed.length === uploads.length ? { success: true, checkId, uploads: signed } : { success: false, error: "upload_failed" };
}

/** Whether what was really stored is the photo it says it is. */
export async function checkIdPhoto(path: string, type: IdPhotoType): Promise<"ok" | "missing" | "invalid"> {
  const stored = await readStoredStart(IDENTITY_BUCKET, path);
  if (!stored) return "missing";
  return idPhotoTypeOf(stored.head) === type && stored.size > 0 && stored.size <= ID_PHOTO_MAX_BYTES ? "ok" : "invalid";
}

/** For a caller that has checked the admin and writes the opening down. */
export async function idPhotoLink(path: string): Promise<string | null> {
  const { data, error } = await bucket().createSignedUrl(path, LINK_SECONDS);
  if (error || !data) {
    logServerError("identity", "sign link failed", {}, error);
    return null;
  }
  return data.signedUrl;
}

/** False when the bytes may still be there; the sweep tries again. */
export async function removeIdPhotos(paths: string[]): Promise<boolean> {
  if (paths.length === 0) return true;
  const { error } = await bucket().remove(paths);
  if (error) logServerError("identity", "photo cleanup failed", { count: paths.length }, error);
  return !error;
}

/** Forgets the photos of a check refused 30 days ago, then deletes stored photos no check names. Safe to run twice. */
export async function sweepIdentityPhotos(): Promise<{ deleted: number }> {
  await db.execute(sql`
    UPDATE identity_checks SET front_path = NULL, back_path = NULL
     WHERE status = 'rejected' AND reviewed_at < now() - make_interval(days => ${KEEP_REFUSED_DAYS})
       AND (front_path IS NOT NULL OR back_path IS NOT NULL)`);
  const orphans = [
    ...(await db.execute<{ name: string }>(sql`
      SELECT o.name FROM storage.objects o
       WHERE o.bucket_id = ${IDENTITY_BUCKET} AND o.created_at < now() - interval '1 day'
         AND NOT EXISTS (SELECT 1 FROM identity_checks c WHERE o.name IN (c.front_path, c.back_path))
       LIMIT ${SWEEP_PAGE}`)),
  ].map(({ name }) => name);
  return { deleted: (await removeIdPhotos(orphans)) ? orphans.length : 0 };
}
