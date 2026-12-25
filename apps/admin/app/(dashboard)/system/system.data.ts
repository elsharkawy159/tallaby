// Read-only, for the Server Component page; deliberately not "use server".
import { logServerError } from "@workspace/db/log";
import { getJobsOverview, type JobsOverview } from "@workspace/lib/admin/jobs/server";
import { validateAdminAccess } from "@/lib/auth/admin-auth";

export type JobsLoad = { data: JobsOverview; error: null } | { data: null; error: "forbidden" | "failed" };

/** Same permission as Billing. Never cached (rule 8). */
export async function loadJobs(): Promise<JobsLoad> {
  let adminId: string;
  try {
    adminId = (await validateAdminAccess("canManageSettings")).id;
  } catch {
    return { data: null, error: "forbidden" };
  }
  try {
    return { data: await getJobsOverview(adminId), error: null };
  } catch (error) {
    logServerError("admin", "jobs load failed", {}, error);
    return { data: null, error: "failed" };
  }
}
