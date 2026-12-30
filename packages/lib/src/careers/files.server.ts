import { createHash, randomBytes, randomUUID } from "node:crypto";
import { and, db, eq, hrFiles, hrReviewers, isNull, sql } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";
import { applicationRights, type Access } from "./access.lib";
import { logEvent } from "./access.server";
import { isUuid } from "./careers.lib";
import { CAREERS_BUCKET, cleanFileName, fileProblem, fileTypeOf, mimeOf, type FileProblem } from "./files.lib";
import { openFileQuestion } from "./public.server";

/**
 * Applicants' files (0244). The bucket has no policies: files come in through
 * `uploadFile`, which reads every byte first, and go out through a link that
 * lives a minute, after a check of who asks. No malware scanner is set up:
 * they always download and never open on our own address.
 */

const bucket = () => getServiceClient().storage.from(CAREERS_BUCKET);
const LINK_SECONDS = 60;
export const hashSecret = (secret: string) => createHash("sha256").update(secret).digest("hex");

export type Uploaded = { id: string; secret: string; name: string; size: number };

/** A file for one question of an open job. It belongs to nobody until an application takes it with its secret. */
export async function uploadFile(slug: string, questionId: string, file: { name: string; bytes: Uint8Array }): Promise<Uploaded | { problem: FileProblem | "closed" | "failed" }> {
  const place = isUuid(questionId) ? await openFileQuestion(slug, questionId) : null;
  if (!place) return { problem: "closed" };
  const problem = fileProblem(place.question, file.bytes);
  if (problem) return { problem };
  const type = fileTypeOf(file.bytes)!;
  const [id, secret, name] = [randomUUID(), randomBytes(24).toString("base64url"), cleanFileName(file.name, type)];
  const path = `${place.jobId}/${id}.${type}`;
  const { error } = await bucket().upload(path, file.bytes, { contentType: mimeOf(type), upsert: false });
  if (error) {
    logServerError("careers", "file upload failed", { questionId }, error);
    return { problem: "failed" };
  }
  await db.insert(hrFiles).values({ id, jobId: place.jobId, questionId, path, name, type, size: file.bytes.byteLength, secretHash: hashSecret(secret) });
  return { id, secret, name, size: file.bytes.byteLength };
}

async function link(path: string, name: string): Promise<string | null> {
  const { data, error } = await bucket().createSignedUrl(path, LINK_SECONDS, { download: name });
  if (error || !data) {
    logServerError("careers", "file link failed", {}, error);
    return null;
  }
  return data.signedUrl;
}

/** For the team: only on an application they may see, and it is written down. */
export async function openFile(access: Access, id: string): Promise<string | null> {
  if (!isUuid(id)) return null;
  const [file] = await db
    .select({ path: hrFiles.path, name: hrFiles.name, jobId: hrFiles.jobId, applicationId: hrFiles.applicationId, asked: hrReviewers.userId })
    .from(hrFiles)
    .leftJoin(hrReviewers, and(eq(hrReviewers.applicationId, hrFiles.applicationId), eq(hrReviewers.userId, access.userId)))
    .where(eq(hrFiles.id, id));
  if (!file?.applicationId || !applicationRights(access, file.jobId, file.asked !== null).see) return null;
  const url = await link(file.path, file.name);
  if (url) await logEvent(db, "file_opened", access, { jobId: file.jobId, applicationId: file.applicationId }, { fileId: id });
  return url;
}

/** For the candidate: only their own. */
export async function openOwnFile(candidateId: string, id: string): Promise<string | null> {
  if (!isUuid(id)) return null;
  const [file] = [...(await db.execute<{ path: string; name: string }>(sql`SELECT f.path, f.name FROM hr_files f JOIN hr_applications a ON a.id = f.application_id WHERE f.id = ${id} AND a.candidate_id = ${candidateId}`))];
  return file ? link(file.path, file.name) : null;
}

/** False when the bytes may still be there; the sweep tries again. */
export async function removeStored(paths: string[]): Promise<boolean> {
  if (paths.length === 0) return true;
  const { error } = await bucket().remove(paths);
  if (error) logServerError("careers", "file cleanup failed", { count: paths.length }, error);
  return !error;
}

/** Files no application took within a day, and stored bytes whose row is gone. Safe to run twice. */
export async function sweepCareersFiles(): Promise<{ deleted: number }> {
  await db.delete(hrFiles).where(and(isNull(hrFiles.applicationId), sql`${hrFiles.createdAt} < now() - interval '1 day'`));
  const orphans = [
    ...(await db.execute<{ name: string }>(sql`
      SELECT o.name FROM storage.objects o
       WHERE o.bucket_id = ${CAREERS_BUCKET} AND o.created_at < now() - interval '1 hour'
         AND NOT EXISTS (SELECT 1 FROM hr_files f WHERE f.path = o.name)
       LIMIT 500`)),
  ].map(({ name }) => name);
  return { deleted: (await removeStored(orphans)) ? orphans.length : 0 };
}
