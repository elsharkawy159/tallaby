"use server";

import type { TalentFile } from "@workspace/lib/freelancers";
import { checkTalentFile, signTalentFile } from "@workspace/lib/freelancers/server";
import { createSharedRateLimiter } from "@workspace/redis";
import { ownAction } from "@/lib/own-action.server";
import type { ActionResult } from "@/lib/own-action.types";

const uploads = createSharedRateLimiter({ name: "talent-file", limit: 60, windowMs: 24 * 60 * 60_000 });

/** An address the browser may send one private file to. */
export async function signFile(file: { name: string; type: string; size: number }): Promise<ActionResult<{ id: string; path: string; token: string }>> {
  return ownAction("file upload", async (userId) =>
    (await uploads.consume(userId)).ok
      ? signTalentFile(userId, { name: String(file?.name ?? "").slice(0, 300), type: String(file?.type), size: Number(file?.size) })
      : { success: false as const, error: "file_limit" as const },
  );
}

/** After the upload: the server reads what arrived. Only then can it be sent. */
export async function checkFile(id: string): Promise<ActionResult<{ file: TalentFile }>> {
  return ownAction("file check", (userId) => checkTalentFile(userId, id));
}
