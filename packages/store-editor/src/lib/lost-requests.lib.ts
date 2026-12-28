import { unstable_rethrow } from "next/navigation";
import type { EditorAdapter } from "../adapter.types";

/** The adapter's groups of server calls. The agent answers its own lost turns (`agentTurnTransport`). */
const GROUPS = ["code", "blocks", "pages", "revisions", "templates", "forms", "explore", "media"] as const;
/** Direct uploads throw on purpose (adapter.types). */
const THROWS: ReadonlySet<string> = new Set(["uploadFile", "uploadVideo"]);

function answered<T extends object>(calls: T): T {
  return Object.fromEntries(
    Object.entries(calls).map(([name, call]) => {
      if (typeof call !== "function" || THROWS.has(name)) return [name, call];
      return [
        name,
        async (...args: unknown[]) => {
          try {
            return await call.apply(calls, args);
          } catch (error) {
            unstable_rethrow(error);
            console.error("[store-editor] no answer", name, error);
            return { success: false, error: "generic" };
          }
        },
      ];
    }),
  ) as T;
}

/**
 * The host's adapter, with a request that never came back (no connection, a
 * new version went live) answered like a refused one: `generic`. So every
 * button shows its error and works again, instead of staying stuck.
 */
export function answerLostRequests(adapter: EditorAdapter): EditorAdapter {
  const safe = answered(adapter);
  for (const group of GROUPS) {
    const calls = adapter[group];
    if (calls) Object.assign(safe, { [group]: answered(calls) });
  }
  return safe;
}
