import { randomUUID } from "node:crypto";
import type { SQL } from "drizzle-orm";
import { and, asc, db, eq, freelancers, inArray, isNotNull, isNull, notInArray, or, sql, talentClients, talentFiles, talentJobs } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";
import { TALENT_FILE_BUCKET, talentFileName, talentFilePath, talentFileProblem, talentFileTypeOf, TALENT_FILE_MAX_BYTES, type TalentFile, type TalentFileType } from "./chat.lib";
import { isUuid } from "./freelancers.lib";
import { visibleJob } from "./jobs.server";
import type { Tx } from "./lock.server";
import { talentSettings } from "./settings.server";

/**
 * Private files on talent.tallaby.com (ROADMAP.md F-189e, 0230). Server-only.
 * The bucket has no policies: a browser uploads only to an address signed here,
 * and reads only through a 5-minute link `openTalentFile` gives. A file belongs
 * to nothing until a message, a job, a proposal or a delivery takes it, and nothing takes
 * one the server hasn't read. It can't read text inside a picture or a PDF.
 */

const bucket = () => getServiceClient().storage.from(TALENT_FILE_BUCKET);
const LINK_SECONDS = 5 * 60;

export type FileError = "invalid_file" | "not_found" | "upload_failed";
type FileResult<T> = ({ success: true } & T) | { success: false; error: FileError };
const failed = (error: FileError) => ({ success: false, error }) as const;

/* ── Uploading ─────────────────────────────────────────────────────────── */

export async function signTalentFile(userId: string, file: { name: string; type: string; size: number }): Promise<FileResult<{ id: string; path: string; token: string }>> {
  if (talentFileProblem(file)) return failed("invalid_file");
  const type = file.type as TalentFileType;
  const [[client], [freelancer], { blockedWords }] = await Promise.all([
    db.select({ id: talentClients.userId }).from(talentClients).where(eq(talentClients.userId, userId)),
    db.select({ id: freelancers.userId }).from(freelancers).where(and(eq(freelancers.userId, userId), isNull(freelancers.deletedAt))),
    talentSettings(),
  ]);
  if (!client && !freelancer) return failed("not_found");
  const id = randomUUID();
  const path = talentFilePath(userId, id, type);
  const { data, error } = await bucket().createSignedUploadUrl(path);
  if (error || !data) {
    logServerError("freelancers", "sign file failed", { userId }, error);
    return failed("upload_failed");
  }
  await db.insert(talentFiles).values({ id, ownerId: userId, path, name: talentFileName(file.name, type, blockedWords), type, size: file.size });
  return { success: true, id, path, token: data.token };
}

/** Reads the start of what was really stored. One that isn't what it says is dropped. */
export async function checkTalentFile(userId: string, id: string): Promise<FileResult<{ file: TalentFile }>> {
  if (!isUuid(id)) return failed("not_found");
  const mine = and(eq(talentFiles.id, id), eq(talentFiles.ownerId, userId), isNull(talentFiles.checkedAt));
  const [row] = await db.select().from(talentFiles).where(mine);
  if (!row) return failed("not_found");
  const stored = await readStart(row.path);
  if (!stored) return failed("upload_failed");
  if (talentFileTypeOf(stored.head) !== row.type || stored.size < 1 || stored.size > TALENT_FILE_MAX_BYTES) {
    await db.delete(talentFiles).where(mine);
    await removeStored([row.path]);
    return failed("invalid_file");
  }
  await db.update(talentFiles).set({ checkedAt: new Date().toISOString(), size: stored.size }).where(mine);
  return { success: true, file: { id, name: row.name, type: row.type as TalentFileType, size: stored.size } };
}

async function readStart(path: string): Promise<{ head: Uint8Array; size: number } | null> {
  try {
    const { data, error } = await bucket().createSignedUrl(path, 60);
    if (error || !data) return null;
    const response = await fetch(data.signedUrl, { headers: { Range: "bytes=0-15" }, cache: "no-store", signal: AbortSignal.timeout(10_000) });
    if (!response.ok || !response.body) return null;
    // Only the first bytes, also when the whole file came back.
    const reader = response.body.getReader();
    const head: number[] = [];
    while (head.length < 16) {
      const { done, value } = await reader.read();
      if (done) break;
      head.push(...value.subarray(0, 16 - head.length));
    }
    await reader.cancel();
    const size = Number(/\/(\d+)$/.exec(response.headers.get("content-range") ?? "")?.[1] ?? response.headers.get("content-length") ?? 0);
    return { head: Uint8Array.from(head), size };
  } catch (error) {
    logServerError("freelancers", "read file failed", {}, error);
    return null;
  }
}

/* ── Where a file belongs ──────────────────────────────────────────────── */

type Place = { messageId: string } | { jobId: string } | { proposalId: string } | { projectEventId: string };
const at = (place: Place): SQL =>
  "messageId" in place
    ? eq(talentFiles.messageId, place.messageId)
    : "jobId" in place
      ? eq(talentFiles.jobId, place.jobId)
      : "proposalId" in place
        ? eq(talentFiles.proposalId, place.proposalId)
        : eq(talentFiles.projectEventId, place.projectEventId);
const loose = and(isNull(talentFiles.messageId), isNull(talentFiles.jobId), isNull(talentFiles.proposalId), isNull(talentFiles.projectEventId))!;

/** Every one is this person's, was read, and is free or already here. Holds them until the end of the transaction. */
export async function canUseFiles(tx: Tx, ownerId: string, ids: string[], place: Place | null): Promise<boolean> {
  if (ids.length === 0) return true;
  const rows = await tx
    .select({ id: talentFiles.id })
    .from(talentFiles)
    .where(and(inArray(talentFiles.id, ids), eq(talentFiles.ownerId, ownerId), isNotNull(talentFiles.checkedAt), place ? or(loose, at(place)) : loose))
    .for("update");
  return rows.length === ids.length;
}

/** Makes these the place's files, after `canUseFiles`. One taken out loses its row; the sweep deletes its bytes. */
export async function putFiles(tx: Tx, ownerId: string, ids: string[], place: Place): Promise<void> {
  await tx.delete(talentFiles).where(and(at(place), eq(talentFiles.ownerId, ownerId), ids.length > 0 ? notInArray(talentFiles.id, ids) : undefined));
  if (ids.length > 0) await tx.update(talentFiles).set(place).where(and(inArray(talentFiles.id, ids), eq(talentFiles.ownerId, ownerId)));
}

const columns = { id: talentFiles.id, name: talentFiles.name, type: talentFiles.type, size: talentFiles.size };

/** Names only. The caller has checked that the person may see the place. */
export async function filesIn(kind: "message" | "job" | "proposal" | "projectEvent", ids: string[]): Promise<Map<string, TalentFile[]>> {
  const found = new Map<string, TalentFile[]>();
  if (ids.length === 0) return found;
  const column = { message: talentFiles.messageId, job: talentFiles.jobId, proposal: talentFiles.proposalId, projectEvent: talentFiles.projectEventId }[kind];
  const rows = await db.select({ ...columns, place: column }).from(talentFiles).where(inArray(column, ids)).orderBy(asc(talentFiles.createdAt), asc(talentFiles.id));
  for (const { place, ...file } of rows) found.set(place!, [...(found.get(place!) ?? []), file as TalentFile]);
  return found;
}

/* ── Opening ───────────────────────────────────────────────────────────── */

/**
 * Who may open it: its owner; the two people of its conversation; for a job, any
 * signed-in person while it is open, then whoever sent a proposal; for a
 * proposal, the client it reached; for a delivery, the two people of the project.
 */
const mayOpen = (userId: string) => sql`(
  ${talentFiles.ownerId} = ${userId}
  OR EXISTS (SELECT 1 FROM talent_messages tm JOIN talent_conversation_members tcm ON tcm.conversation_id = tm.conversation_id WHERE tm.id = ${talentFiles.messageId} AND tcm.user_id = ${userId})
  OR EXISTS (SELECT 1 FROM talent_proposals tp WHERE tp.id = ${talentFiles.proposalId} AND tp.client_id = ${userId} AND tp.status IN ('submitted', 'shortlisted', 'accepted', 'rejected'))
  OR EXISTS (SELECT 1 FROM talent_proposals tp WHERE tp.job_id = ${talentFiles.jobId} AND tp.freelancer_id = ${userId} AND tp.submitted_at IS NOT NULL AND ${talentJobs.status} <> 'removed')
  OR EXISTS (SELECT 1 FROM talent_project_events te JOIN talent_projects tj ON tj.id = te.project_id WHERE te.id = ${talentFiles.projectEventId} AND ${userId} IN (tj.client_id, tj.freelancer_id))
  OR (${talentClients.userId} IS NOT NULL AND ${visibleJob})
)`;

/** A link that works for 5 minutes, or null: not theirs and not there look the same. */
export async function openTalentFile(userId: string, id: string): Promise<string | null> {
  if (!isUuid(id)) return null;
  const [row] = await db
    .select({ path: talentFiles.path, name: talentFiles.name, type: talentFiles.type })
    .from(talentFiles)
    .leftJoin(talentJobs, eq(talentJobs.id, talentFiles.jobId))
    .leftJoin(talentClients, eq(talentClients.userId, talentJobs.clientId))
    .where(and(eq(talentFiles.id, id), isNotNull(talentFiles.checkedAt), mayOpen(userId)));
  return row ? signedLink(row) : null;
}

/** For a caller that has checked the person. A PDF downloads: it never runs on a page. */
export async function signedLink({ path, name, type }: { path: string; name: string; type: string }): Promise<string | null> {
  const { data, error } = await bucket().createSignedUrl(path, LINK_SECONDS, type === "application/pdf" ? { download: name } : undefined);
  if (error || !data) {
    logServerError("freelancers", "sign link failed", {}, error);
    return null;
  }
  return data.signedUrl;
}

/* ── Clean-up ──────────────────────────────────────────────────────────── */

const SWEEP_PAGE = 500;

async function removeStored(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const { error } = await bucket().remove(paths);
  if (error) logServerError("freelancers", "file cleanup failed", { count: paths.length }, error);
}

/** Files nobody used within a day, and stored bytes whose row is gone: a replaced file, a deleted job or account. Safe to run twice. */
export async function sweepTalentFiles(): Promise<{ deleted: number }> {
  await db.delete(talentFiles).where(and(loose, sql`${talentFiles.createdAt} < now() - interval '1 day'`));
  const orphans = [
    ...((await db.execute(sql`
      SELECT o.name FROM storage.objects o
       WHERE o.bucket_id = ${TALENT_FILE_BUCKET} AND o.created_at < now() - interval '1 day'
         AND NOT EXISTS (SELECT 1 FROM talent_files f WHERE f.path = o.name)
       LIMIT ${SWEEP_PAGE}`)) as Iterable<{ name: string }>),
  ].map(({ name }) => name);
  await removeStored(orphans);
  return { deleted: orphans.length };
}
