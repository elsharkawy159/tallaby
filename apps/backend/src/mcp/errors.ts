import { AgentError } from "@workspace/agent/skills";
import { AgentProductError } from "@workspace/lib/products/agent/server";
import { StoreApiError } from "@workspace/lib/store-api";

/** Refused before the tool ran: no permission, another store, a confirmation that doesn't work. */
export class ToolDenied extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ToolDenied";
  }
}

export type KnownError = { code: string; message: string; details?: Record<string, unknown> };

/** The skills' codes, in the words of the other tools. */
const SKILL_ERRORS: Partial<Record<AgentError["code"], { code: string; message: string }>> = {
  not_found: { code: "not_found", message: "Not found in this store." },
  store_read_only: { code: "store_read_only", message: "This store is archived or suspended, so it can only be read." },
  invalid_input: { code: "validation_failed", message: "The input is not valid." },
  tool_failed: { code: "conflict", message: "The change was refused." },
};

/** What the assistant can fix, or null for a fault of ours. */
export function knownError(error: unknown): KnownError | null {
  if (error instanceof StoreApiError || error instanceof AgentProductError) return { code: error.code, message: error.message, details: error.details };
  if (error instanceof AgentError) {
    const known = SKILL_ERRORS[error.code];
    if (!known) return null;
    return { code: known.code, message: error.message === error.code ? known.message : error.message, details: error.details };
  }
  return null;
}
