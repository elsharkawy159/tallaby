import type { z } from "zod";

/**
 * The one error of the store service layer (ROADMAP.md F-17b). REST turns it
 * into a status and `{ error: { code, message, details } }`, MCP into a tool
 * error. Messages are plain English for developers and AI models and never
 * hold customer data, SQL or ids the caller did not send.
 */
export const STORE_API_ERROR_CODES = [
  "not_found",
  "scope_missing",
  "store_read_only",
  "validation_failed",
  "conflict",
  "not_allowed",
  "insufficient_stock",
  "stock_not_tracked",
  "stock_preorder",
  "stock_bundle",
  "variant_required",
  "internal_error",
] as const;
export type StoreApiErrorCode = (typeof STORE_API_ERROR_CODES)[number];

export class StoreApiError extends Error {
  constructor(
    readonly code: StoreApiErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "StoreApiError";
  }
}

const HTTP_STATUS: Record<StoreApiErrorCode, number> = {
  not_found: 404,
  scope_missing: 403,
  store_read_only: 403,
  validation_failed: 422,
  // The request is fine, but not for the item as it is now.
  conflict: 409,
  not_allowed: 409,
  insufficient_stock: 409,
  stock_not_tracked: 422,
  stock_preorder: 422,
  stock_bundle: 422,
  variant_required: 422,
  internal_error: 500,
};

export function storeApiErrorStatus(code: StoreApiErrorCode): number {
  return HTTP_STATUS[code];
}

/** Parses an operation's input, or throws `validation_failed` with every problem and where it is. */
export function parseStoreApiInput<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const parsed = schema.safeParse(input);
  if (parsed.success) return parsed.data;
  const issues = parsed.error.issues.slice(0, 20).map((issue) => ({ path: issue.path.join("."), message: issue.message }));
  const first = issues[0];
  throw new StoreApiError("validation_failed", first ? `${first.path ? `${first.path}: ` : ""}${first.message}` : "The input is not valid.", { issues });
}
