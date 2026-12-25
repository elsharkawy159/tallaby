"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { logServerError } from "@workspace/db/log";
import { retryFailedJob, setJobOutboxSwitch, type JobsAdminError } from "@workspace/lib/admin/jobs/server";
import { adminActorId, type AdminActionResult } from "../_lib/saas-admin.server";

/** Admin › System actions (docs/ops/jobs-runbook.md). The lib re-checks the admin and logs each one. */

const GENERIC = "Something went wrong. Try again.";
const ERRORS: Record<JobsAdminError, string> = {
  not_admin: "You don't have permission to do this.",
  not_failed: "This work isn't failed any more. Refresh the page.",
  not_ready: "Migration 0219 isn't applied on this database.",
};

async function run(label: string, message: string, action: (adminId: string) => ReturnType<typeof retryFailedJob>): Promise<AdminActionResult> {
  const adminId = await adminActorId("canManageSettings");
  if (!adminId) return { success: false, error: ERRORS.not_admin };
  try {
    const result = await action(adminId);
    if (!result.success) return { success: false, error: ERRORS[result.error] };
    revalidatePath("/system");
    return { success: true, message };
  } catch (error) {
    logServerError("admin", `${label} failed`, {}, error);
    return { success: false, error: GENERIC };
  }
}

export async function retryJobAction(id: unknown): Promise<AdminActionResult> {
  const parsed = z.string().uuid().safeParse(id);
  if (!parsed.success) return { success: false, error: ERRORS.not_failed };
  return run("job retry", "Trying again now", (adminId) => retryFailedJob(adminId, parsed.data));
}

export async function setJobOutboxAction(on: unknown): Promise<AdminActionResult> {
  if (typeof on !== "boolean") return { success: false, error: GENERIC };
  return run("job outbox switch", on ? "Turned on" : "Turned off", (adminId) => setJobOutboxSwitch(adminId, on));
}
