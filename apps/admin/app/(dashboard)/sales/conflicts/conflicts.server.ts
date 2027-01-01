"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import { decideCase, previewCase, type DecideCaseInput, type MovePreview, type Result } from "@workspace/lib/sales/server";
import { adminActorId } from "../../_lib/saas-admin.server";
import type { SalesAnswer } from "../sales.server";

/**
 * Admin › Sales team › Conflicts actions (F-202d). Each needs `canManageUsers` here and
 * `sales.manage` in the lib, which also refuses a case of the admin's own.
 */
async function act<T extends object>(label: string, call: (actorId: string) => Promise<Result<T>>): Promise<SalesAnswer<T>> {
  const actorId = await adminActorId("canManageUsers");
  if (!actorId) return { ok: false, error: "not_allowed" };
  try {
    return await call(actorId);
  } catch (error) {
    logServerError("admin", `conflicts ${label} failed`, {}, error);
    return { ok: false, error: "failed" };
  }
}

/** What giving the merchant would credit, and what it can't. */
export async function previewCaseAction(input: { caseId: string; memberId?: string }): Promise<SalesAnswer<{ move: MovePreview | null }>> {
  return act("preview", (actorId) => previewCase(actorId, input));
}

export async function decideCaseAction(input: DecideCaseInput): Promise<SalesAnswer> {
  const answer = await act<object>("decision", (actorId) => decideCase(actorId, input));
  // The menu counts the open cases too.
  if (answer.ok) revalidatePath("/", "layout");
  return answer;
}
