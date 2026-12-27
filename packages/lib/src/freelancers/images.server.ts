import { randomUUID } from "node:crypto";
import { and, db, eq, freelancers, isNull } from "@workspace/db";
import { logServerError } from "@workspace/db/log";
import { getServiceClient } from "@workspace/db/supabase/service";
import { buildFreelancerImagePath, FREELANCER_BUCKET, freelancerImageProblem, isUuid } from "./freelancers.lib";

/**
 * Pictures in the public `freelancers` bucket (0223). The bucket has no
 * policies: a browser can upload only to an address signed here, into the
 * session freelancer's own folder.
 */
const bucket = () => getServiceClient().storage.from(FREELANCER_BUCKET);

export type SignUploadResult = { success: true; path: string; token: string } | { success: false; error: "invalid_image" | "not_found" | "upload_failed" };

export async function signFreelancerUpload(userId: string, file: { type: string; size: number }): Promise<SignUploadResult> {
  const path = freelancerImageProblem(file) ? null : buildFreelancerImagePath(userId, randomUUID(), file.type);
  if (!path) return { success: false, error: "invalid_image" };
  const [me] = await db
    .select({ id: freelancers.userId })
    .from(freelancers)
    .where(and(eq(freelancers.userId, userId), isNull(freelancers.deletedAt)));
  if (!me) return { success: false, error: "not_found" };
  const { data, error } = await bucket().createSignedUploadUrl(path);
  if (error || !data) {
    logServerError("freelancers", "sign upload failed", { userId }, error);
    return { success: false, error: "upload_failed" };
  }
  return { success: true, path, token: data.token };
}

/** Deletes files nothing uses any more. Best effort: a leftover file never fails the save that replaced it. */
export async function removeFreelancerImages(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  try {
    const { error } = await bucket().remove(paths);
    if (error) throw error;
  } catch (error) {
    logServerError("freelancers", "image cleanup failed", { count: paths.length }, error);
  }
}

/** Everything the freelancer ever uploaded, uploads that were never saved included. */
export async function removeFreelancerFolder(userId: string): Promise<void> {
  if (!isUuid(userId)) return;
  try {
    const { data, error } = await bucket().list(userId, { limit: 1000 });
    if (error) throw error;
    await removeFreelancerImages((data ?? []).map((file) => `${userId}/${file.name}`));
  } catch (error) {
    logServerError("freelancers", "folder cleanup failed", { userId }, error);
  }
}
