import { z } from "zod";
import type { CacheInvalidation } from "@workspace/cache/invalidate";
import type { AgentScope } from "@workspace/lib/agents";
import type { StoreApiContext } from "@workspace/lib/store-api/server";

/**
 * One endpoint of the public API (ROADMAP.md F-17a). The handler (http.ts) and
 * the OpenAPI file (openapi.ts) both read this, so the docs can't drift from
 * the code. `path` is relative to /v1 and may hold one `{id}` (always a UUID).
 */
export type RestContext = StoreApiContext & {
  /** sellers.status: only "approved" sellers can publish products. */
  sellerStatus: string;
};

export type RouteInput<Q, B> = {
  /** `{id}` of the path; "" on a route without one. */
  id: string;
  query: Q;
  body: B;
  /**
   * The same values as they were sent (query values in their own type), for a
   * service that parses its input itself: a transform must not run twice.
   */
  raw: { query: Record<string, unknown>; body: Record<string, unknown> };
};

/**
 * `ref` is kept for 24 hours under the Idempotency-Key (and 90 days in the
 * activity log), so it must be small and hold no secret or customer data.
 * - `{ body }`: the body is the ref, and a repeated request gets it again.
 * - `{ ref }`: the answer is built by the route's `replay`, now and for a repeat.
 * - `{ body, ref }`: the first answer says more than a repeat may (a secret).
 */
export type RouteOutcome = (
  | { body: Record<string, unknown> }
  | { ref: Record<string, unknown> }
  | { body: Record<string, unknown>; ref: Record<string, unknown> }
) & { invalidation?: CacheInvalidation };

export type RouteSpec<Q extends z.ZodObject = z.ZodObject, B extends z.ZodObject = z.ZodObject> = {
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  operationId: string;
  tag: string;
  summary: string;
  description: string;
  scope: AgentScope;
  /** Strict: an unknown parameter is refused. */
  query?: Q;
  /** Strict: an unknown field is refused. */
  body?: B;
  /** Answer of a success, the whole JSON body. */
  response: z.ZodType;
  status?: 200 | 201;
  examples: { request?: Record<string, unknown>; response: Record<string, unknown> };
  /** What the activity log keeps of the request instead of its query and body. */
  logArgs?: (input: RouteInput<z.output<Q>, z.output<B>>) => Record<string, unknown>;
  run: (ctx: RestContext, input: RouteInput<z.output<Q>, z.output<B>>) => Promise<RouteOutcome>;
  /** The answer to a repeated request, from `ref`. Left out: `ref` is the answer. */
  replay?: (ctx: RestContext, ref: Record<string, unknown>) => Promise<Record<string, unknown>>;
};

export function defineRoute<Q extends z.ZodObject = z.ZodObject<Record<never, never>>, B extends z.ZodObject = z.ZodObject<Record<never, never>>>(
  spec: RouteSpec<Q, B>,
): RouteSpec {
  return spec as unknown as RouteSpec;
}

/** A service's input schema as a strict one, without the fields the path or the key decides. */
export function strictInput<S extends z.ZodObject, K extends keyof S["shape"] & string = never>(
  schema: S,
  ...without: K[]
): z.ZodObject<Omit<S["shape"], K>, z.core.$strict> {
  const shape = Object.fromEntries(Object.entries(schema.shape).filter(([key]) => !without.includes(key as K)));
  return z.strictObject(shape) as unknown as z.ZodObject<Omit<S["shape"], K>, z.core.$strict>;
}

/** Words that can name a customer (a search, a reason): the activity log keeps only that there were some. */
export const hideText = (values: Record<string, unknown>, field: string) => (values[field] === undefined ? values : { ...values, [field]: "…" });

export const dataOf = <S extends z.ZodType>(schema: S) => z.object({ data: schema });

/** The activity log's name of a route, e.g. `GET /v1/orders/{id}`. */
export const routeName = (route: Pick<RouteSpec, "method" | "path">) => `${route.method} /v1${route.path}`;
