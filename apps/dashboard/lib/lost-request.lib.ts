import { unstable_isUnrecognizedActionError, unstable_rethrow } from "next/navigation";

/** `updated`: a new version went live while the page was open, so the server no longer knows this page's actions. */
export type LostRequest = "connection" | "updated" | "failed";

/** What fetch throws in Chrome, Firefox and Safari when there is no connection. */
const NO_CONNECTION = /failed to fetch|network ?error|load failed|(network|internet) connection/i;

function lostRequest(error: unknown): LostRequest {
  if (unstable_isUnrecognizedActionError(error)) return "updated";
  return error instanceof TypeError && NO_CONNECTION.test(error.message) ? "connection" : "failed";
}

/** Runs a server action and hands over one that got no answer. Next's own signals (a redirect, a 404) go through. */
export function runRequest(run: () => void | Promise<void>, onLost: (reason: LostRequest) => void): void | Promise<void> {
  return run()?.catch((error: unknown) => {
    unstable_rethrow(error);
    console.error(error);
    onLost(lostRequest(error));
  });
}
