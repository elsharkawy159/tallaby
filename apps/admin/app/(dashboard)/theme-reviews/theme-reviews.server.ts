"use server";

import { revalidatePath } from "next/cache";
import { applyInvalidation, invalidateThemeReviews } from "@workspace/cache";
import { logServerError } from "@workspace/db/log";
import { decideThemeReviewByAdmin } from "@workspace/lib/admin/server";
import type { ThemeReviewDecision } from "@workspace/lib/theme-reviews";
import { validateAdminAccess } from "@/lib/auth/admin-auth";

type ActionResult = { success: true; message: string } | { success: false; error: string };

const ERRORS = {
  not_admin: "You don't have permission to review themes.",
  invalid_input: "Check the answer (1,000 characters at most).",
  changed: "The seller changed or removed this review. Read it again.",
};

/** Publishes or hides a theme review (ROADMAP.md F-122f) and clears it from themes.tallaby.com's cache. */
export async function decideThemeReviewAction(input: ThemeReviewDecision): Promise<ActionResult> {
  let actorId: string;
  try {
    actorId = (await validateAdminAccess("canManageUsers")).id;
  } catch {
    return { success: false, error: ERRORS.not_admin };
  }
  try {
    const result = await decideThemeReviewByAdmin(actorId, input);
    if (!result.success) return { success: false, error: ERRORS[result.error] };
    await applyInvalidation(invalidateThemeReviews(), { from: "admin", mode: "action" });
    revalidatePath("/theme-reviews");
    return { success: true, message: input.status === "published" ? "Published." : "Hidden." };
  } catch (error) {
    logServerError("admin", "theme review decision failed", { reviewId: input?.reviewId ?? null }, error);
    return { success: false, error: "Something went wrong. Try again." };
  }
}
