import { cache } from "react";
import { listTalentSavedIds } from "@workspace/lib/freelancers/server";
import { sessionUserId } from "./auth/session.server";

/** What this visitor saved, read once per page. Null for someone who isn't signed in. */
export const getSavedIds = cache(async (): Promise<ReadonlySet<string> | null> => {
  const userId = await sessionUserId();
  return userId ? new Set(await listTalentSavedIds(userId)) : null;
});
