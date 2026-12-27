"use server";

import { signFreelancerUpload } from "@workspace/lib/freelancers/server";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

/** An address the browser may send one picture to. */
export async function signImage(file: { type: string; size: number }): Promise<ActionResult<{ path: string; token: string }>> {
  return ownAction("upload", (userId) => signFreelancerUpload(userId, { type: String(file?.type), size: Number(file?.size) }));
}
