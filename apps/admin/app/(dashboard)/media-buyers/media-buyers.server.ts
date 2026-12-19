"use server";

import { revalidatePath } from "next/cache";
import { logServerError } from "@workspace/db/log";
import { resolveMediaBuyerReport, setMediaBuyerStatus } from "@workspace/lib/admin/server";
import { sendMediaBuyerReviewedEmail } from "@workspace/lib/orders";
import { MEDIA_BUYER_REASON_MAX } from "@workspace/lib/media-buyers";
import { validateAdminAccess } from "@/lib/auth/admin-auth";

type ActionResult = { success: true; message: string } | { success: false; error: string };

const ERRORS: Record<string, string> = {
  not_admin: "You don't have permission to review media buyers.",
  invalid_input: "Something is wrong with this request. Reload the page.",
  reason_required: `Write a reason (up to ${MEDIA_BUYER_REASON_MAX} characters).`,
  not_found: "This profile no longer exists.",
};

async function adminId(): Promise<string | null> {
  try {
    return (await validateAdminAccess("canManageUsers")).id;
  } catch {
    return null;
  }
}

function refresh() {
  revalidatePath("/media-buyers");
}

/**
 * Approve, reject (reason required) or pause a media buyer profile (ROADMAP.md
 * F-151). The admin comes from the session, never from the client. Approve and
 * reject email the buyer once per decision, after the commit and best effort:
 * a failed email is logged and never undoes the decision.
 */
export async function setMediaBuyerStatusAction(input: {
  userId: string;
  status: "approved" | "rejected" | "paused";
  reason?: string | null;
}): Promise<ActionResult> {
  const actorId = await adminId();
  if (!actorId) return { success: false, error: ERRORS.not_admin! };
  try {
    const result = await setMediaBuyerStatus(actorId, String(input?.userId ?? ""), input?.status, input?.reason ?? null);
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "Something went wrong." };
    if (result.changed && result.status !== "paused") {
      try {
        const sent = await sendMediaBuyerReviewedEmail(input.userId);
        if (!sent.success) logServerError("admin", "media buyer email failed", { userId: input.userId }, new Error(sent.error ?? "email failed"));
      } catch (error) {
        logServerError("admin", "media buyer email failed", { userId: input.userId }, error);
      }
    }
    refresh();
    const said = ({ approved: "Approved", rejected: "Rejected", paused: "Paused" } as Record<string, string>)[result.status] ?? "Saved";
    return {
      success: true,
      message: result.changed
        ? `${said}.${result.status === "paused" ? "" : " The buyer was emailed."}`
        : "Nothing changed.",
    };
  } catch (error) {
    logServerError("admin", "media buyer status failed", { userId: input?.userId ?? null }, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}

/** Marks a seller's report resolved. */
export async function resolveMediaBuyerReportAction(input: { reportId: string }): Promise<ActionResult> {
  const actorId = await adminId();
  if (!actorId) return { success: false, error: ERRORS.not_admin! };
  try {
    const result = await resolveMediaBuyerReport(actorId, String(input?.reportId ?? ""));
    if (!result.success) return { success: false, error: ERRORS[result.error] ?? "Something went wrong." };
    refresh();
    return { success: true, message: result.changed ? "Report resolved." : "Already resolved." };
  } catch (error) {
    logServerError("admin", "media buyer report resolve failed", { reportId: input?.reportId ?? null }, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}
