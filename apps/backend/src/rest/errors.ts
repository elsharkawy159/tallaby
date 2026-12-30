import { AgentProductError, type AgentProductErrorCode } from "@workspace/lib/products/agent/server";
import { CATEGORY_KIND_MISMATCH } from "@workspace/lib/products/category-kind";
import { StoreApiError, storeApiErrorStatus } from "@workspace/lib/store-api";

/**
 * The public API's errors (ROADMAP.md F-17a): always
 * `{ error: { code, message, details? } }`, never a stack trace, SQL or a
 * database message. `code` is for programs, `message` for developers.
 */
export type RestStatus = 200 | 201 | 400 | 401 | 403 | 404 | 409 | 422 | 429 | 500;

export class RestError extends Error {
  constructor(
    readonly status: RestStatus,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "RestError";
  }
}

/** What every route can answer besides its own errors; the OpenAPI file lists them. */
export const COMMON_ERRORS: Record<400 | 401 | 403 | 404 | 409 | 422 | 429 | 500, string> = {
  400: "The request can't be read: broken JSON, a wrong content type, a body over 1 MB or a bad Idempotency-Key.",
  401: "The key is missing, wrong, expired or revoked, or the account is blocked.",
  403: "The key doesn't have the permission this needs, the store's plan doesn't have the API, or the store can't be changed.",
  404: "There is no such route, or no such item in this store.",
  409: "The request is fine, but not for the item as it is now; or the Idempotency-Key is in use.",
  422: "A field is wrong. `details.issues` says which and why.",
  429: "Too many requests. Wait for the seconds in `Retry-After`.",
  500: "Something went wrong on Tallaby's side. For a write, check whether the change was made before you send it again.",
};

const PRODUCT_STATUS: Record<AgentProductErrorCode, RestStatus> = {
  not_found: 404,
  store_read_only: 403,
  invalid_category: 422,
  category_required: 422,
  invalid_store_category: 422,
  image_failed: 422,
  image_required: 422,
  variants_invalid: 422,
  store_category_limit: 409,
  sku_taken: 409,
  cannot_publish: 409,
};

/** The product services speak to AI assistants; name this API's routes instead of their tools. */
const routeNames = (message: string) =>
  message.replaceAll("list_store_categories", "GET /v1/categories").replaceAll("search_categories", "GET /v1/platform-categories");

/** Any thrown value as a RestError, or null when it is a fault of ours (500). */
export function toRestError(error: unknown): RestError | null {
  if (error instanceof RestError) return error;
  if (error instanceof StoreApiError) {
    if (error.code === "internal_error") return null;
    return new RestError(storeApiErrorStatus(error.code) as RestStatus, error.code, error.message, error.details);
  }
  if (error instanceof AgentProductError) {
    if (error.details?.reason === CATEGORY_KIND_MISMATCH) {
      const message = "categoryId: is for the other kind of product. The API has categories of physical products; the category of a digital product is changed in the dashboard.";
      return new RestError(422, error.code, message, error.details);
    }
    return new RestError(PRODUCT_STATUS[error.code] ?? 409, error.code, routeNames(error.message), error.details);
  }
  return null;
}

export function errorBody(error: Pick<RestError, "code" | "message" | "details">) {
  return { error: { code: error.code, message: error.message, ...(error.details ? { details: error.details } : {}) } };
}
