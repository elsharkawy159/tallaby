import { createHash, randomUUID } from "node:crypto";
import { Hono } from "hono";
import { broadcastInvalidation } from "@workspace/cache/broadcast";
import { logServerError } from "@workspace/db/log";
import { type AgentActor, agentHasScope, bearerToken, isIdempotencyKey } from "@workspace/lib/agents";
import {
  beginIdempotentCall,
  finishIdempotentCall,
  hitAgentRateLimits,
  recordAgentToolCall,
  resolveAgentActor,
} from "@workspace/lib/agents/server";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { errorBody, RestError, toRestError } from "./errors";
import { openApiDocument } from "./openapi";
import { parseInput, parseJsonBody, queryValues, readBody } from "./request";
import { routes } from "./registry";
import { type RestContext, type RouteInput, routeName, type RouteSpec } from "./route";

/**
 * The public REST API (ROADMAP.md F-17a, design
 * docs/superpowers/specs/2026-12-03-public-api-design.md) at
 * api.tallaby.com/v1. It lives outside the /api app: no shared secret, and no
 * CORS, because keys belong on a server.
 *
 * Every endpoint goes through `handle`, in this order: key, store, permission,
 * durable rate limit, input, idempotency, the call, the activity log, the
 * cross-app cache broadcast. The store comes from the key; no seller or store
 * id is ever read from the request.
 */

/** /v1 and everything under it. */
export function isRestPath(pathname: string): boolean {
  return pathname === "/v1" || pathname.startsWith("/v1/");
}

const SECURITY_HEADERS: Record<string, string> = {
  "cache-control": "no-store",
  "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
  "referrer-policy": "no-referrer",
  "strict-transport-security": "max-age=31536000",
  "x-content-type-options": "nosniff",
};

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...SECURITY_HEADERS, ...headers },
  });
}

function errorResponse(error: RestError, headers: Record<string, string> = {}): Response {
  const wait = error.status === 429 ? error.details?.retryAfter : undefined;
  return json(error.status, errorBody(error), { ...headers, ...(typeof wait === "number" ? { "retry-after": String(wait) } : {}) });
}

const unauthorized = () =>
  errorResponse(new RestError(401, "unauthorized", "Send a valid API key: Authorization: Bearer tby_pat_…"), {
    "www-authenticate": 'Bearer realm="Tallaby API"',
  });

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The key's one store, or null when it was deleted (or the grant isn't an API key's). */
function contextOf(actor: AgentActor): RestContext | null {
  const [storeId] = actor.storeIds;
  if (actor.allStores || actor.storeIds.length !== 1 || !storeId) return null;
  return {
    sellerId: actor.sellerId,
    storeId,
    userId: actor.userId,
    scopes: actor.scopes,
    locale: "en",
    source: "api",
    grantId: actor.grantId,
    sellerStatus: actor.sellerStatus,
  };
}

/** The answer built from what a write kept about itself: for a repeated request, and for a write that answers with the item as it is now. */
const answerOf = async (route: RouteSpec, ctx: RestContext, ref: Record<string, unknown>) => (route.replay ? route.replay(ctx, ref) : ref);

async function handle(route: RouteSpec, request: Request, id: string): Promise<Response> {
  const started = Date.now();
  const token = bearerToken(request.headers.get("authorization"));
  if (!token) return unauthorized();
  const actor = await resolveAgentActor(token, { ip: getClientIp(request.headers), userAgent: request.headers.get("user-agent") });
  // Only API keys: an assistant's access token was issued for the MCP server.
  if (!actor || actor.tokenKind !== "pat") return unauthorized();
  const ctx = contextOf(actor);
  if (!ctx) return errorResponse(new RestError(403, "store_unavailable", "This key's store no longer exists."));

  const name = routeName(route);
  const write = route.method !== "GET";
  const log = (status: "ok" | "error" | "denied" | "rate_limited", errorCode?: string, args?: Record<string, unknown>) =>
    recordAgentToolCall({
      grantId: actor.grantId,
      source: "api",
      sellerId: ctx.sellerId,
      storeId: ctx.storeId,
      tool: name,
      args: args ?? (id ? { id } : {}),
      status,
      errorCode: errorCode ?? null,
      durationMs: Date.now() - started,
    });

  // A refused request counts too, so a key without the permission can't fill the log.
  const allowed = agentHasScope(actor, route.scope);
  const rate = await hitAgentRateLimits(actor.grantId, write ? ["minute", "api_day", "write_minute"] : ["minute", "api_day"]);
  if (!rate.ok) {
    // One log row per window, not one per refused request.
    if (rate.first) await log("rate_limited", rate.bucket);
    return errorResponse(
      new RestError(429, "rate_limited", `Too many requests. Try again in ${rate.retryAfter} seconds.`, { limit: rate.limit, window: rate.bucket, retryAfter: rate.retryAfter }),
      {
        "ratelimit-limit": String(rate.limit),
        "ratelimit-remaining": "0",
        "ratelimit-reset": String(rate.retryAfter),
      },
    );
  }
  const headers: Record<string, string> = {
    "ratelimit-limit": String(rate.limit),
    "ratelimit-remaining": String(rate.remaining),
    "ratelimit-reset": String(rate.resetSeconds),
  };
  if (!actor.planHasApi) {
    await log("denied", "plan_required");
    return errorResponse(new RestError(403, "plan_required", "The API is in the Pro plan. This key works again when the store's owner upgrades."), headers);
  }
  if (!allowed) {
    await log("denied", "scope_missing");
    return errorResponse(
      new RestError(403, "scope_missing", `This key doesn't have the "${route.scope}" permission. Make a key that has it.`, { scope: route.scope }),
      headers,
    );
  }

  let callId: string | null = null;
  let closed = false;
  let args: Record<string, unknown> | undefined;
  try {
    if (route.path.includes("{id}") && !UUID_RE.test(id)) throw new RestError(404, "not_found", "Not found.");
    const rawQuery = queryValues(route.query, new URL(request.url).searchParams);
    const query = parseInput(route.query, rawQuery);
    const text = write ? await readBody(request) : "";
    const rawBody = parseJsonBody(text, request.headers.get("content-type"));
    const body = parseInput(route.body, rawBody);
    const input: RouteInput<Record<string, unknown>, Record<string, unknown>> = { id, query, body, raw: { query: rawQuery, body: rawBody } };
    args = { ...(id ? { id } : {}), ...(route.logArgs ? route.logArgs(input) : { ...rawQuery, ...rawBody }) };

    const key = write ? request.headers.get("idempotency-key") : null;
    let requestHash = "";
    if (key !== null) {
      if (!isIdempotencyKey(key)) {
        throw new RestError(400, "invalid_idempotency_key", "Idempotency-Key must be 1 to 200 visible ASCII characters, without spaces.");
      }
      requestHash = createHash("sha256").update(`${name}\n${id}\n${new URL(request.url).search}\n${text}`).digest("hex");
      const start = await beginIdempotentCall({ source: "api", grantId: actor.grantId, sellerId: ctx.sellerId, storeId: ctx.storeId, tool: name, args, idempotencyKey: key, requestHash });
      if (start.kind === "mismatch") {
        throw new RestError(409, "idempotency_key_reused", "This Idempotency-Key was already used for a different request. Use a new key.");
      }
      if (start.kind === "in_progress") {
        throw new RestError(
          409,
          "idempotency_in_progress",
          "A request with this Idempotency-Key is still running or never finished. Check whether the change was made; if it wasn't, send it with a new key.",
        );
      }
      if (start.kind === "replay") {
        return json(route.status ?? 200, await answerOf(route, ctx, start.resultRef), { ...headers, "idempotent-replayed": "true" });
      }
      callId = start.callId;
    }

    const outcome = await route.run(ctx, input);
    const ref = "ref" in outcome ? outcome.ref : outcome.body;
    // The change is made: close the key first, so nothing after this can make a retry do it twice.
    closed = true;
    if (callId) await finishIdempotentCall(callId, { status: "ok", requestHash, resultRef: ref, durationMs: Date.now() - started });
    else await log("ok", undefined, args);
    if (outcome.invalidation) await broadcastInvalidation(outcome.invalidation, "backend");
    return json(route.status ?? 200, "body" in outcome ? outcome.body : await answerOf(route, ctx, ref), headers);
  } catch (error) {
    const known = toRestError(error);
    const requestId = randomUUID();
    if (!known) logServerError("integration", "api request failed", { route: name, grantId: actor.grantId, requestId }, error);
    const answer =
      known ?? new RestError(500, "internal_error", "Something went wrong on Tallaby's side. Try again in a moment.", { requestId });
    if (closed) return errorResponse(answer, headers);
    if (callId) {
      // A refusal changed nothing, so the key can be tried again. After a fault of ours nobody knows: the key stays taken.
      await finishIdempotentCall(callId, { status: "error", errorCode: answer.code, keepKey: !known, durationMs: Date.now() - started });
    } else {
      await log("error", answer.code, args);
    }
    return errorResponse(answer, headers);
  }
}

export const restApp = new Hono().basePath("/v1");

restApp.get("/openapi.json", () => json(200, openApiDocument(), { "cache-control": "public, max-age=300" }));

for (const route of routes) {
  restApp.on(route.method, route.path.replace("{id}", ":id"), (c) => handle(route, c.req.raw, c.req.param("id") ?? ""));
}

restApp.notFound(() => errorResponse(new RestError(404, "not_found", "There is no such route. See https://api.tallaby.com/v1/openapi.json")));

restApp.onError((error) => {
  const requestId = randomUUID();
  logServerError("integration", "api request failed", { requestId }, error);
  return errorResponse(new RestError(500, "internal_error", "Something went wrong on Tallaby's side. Try again in a moment.", { requestId }));
});
