import { getLocale } from "next-intl/server";
import { logServerError } from "@workspace/db/log";
import { listAgentActivity, listAgentGrants } from "@workspace/lib/agents/server";
import { docsUrl } from "@workspace/lib/docs/docs-links";
import { ConnectedAssistants } from "./connections.client";

const ACTIVITY_ROWS = 50;

async function orNull<T>(what: string, read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (error) {
    logServerError("integration", `assistants: ${what} list failed`, {}, error);
    return null;
  }
}

/** Every assistant of the account, not of one store. `sellerId` is the session seller's (loadStorePage, rule 5). Never cached. */
export async function ConnectedAssistantsSection({ sellerId }: { sellerId: string }) {
  const [locale, grants, activity] = await Promise.all([
    getLocale(),
    orNull("connections", listAgentGrants(sellerId)),
    orNull("activity", listAgentActivity(sellerId, { limit: ACTIVITY_ROWS })),
  ]);
  return <ConnectedAssistants grants={grants} activity={activity} docsHref={docsUrl("/connect/ai-assistants", locale)} />;
}
