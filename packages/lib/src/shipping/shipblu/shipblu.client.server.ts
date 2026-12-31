import type { ShipbluOrderBody, ShipbluPlace } from "./shipblu-order.lib";

/**
 * ShipBlu API client for a seller's own account (https://docs.shipblu.com).
 * Server only: the caller decrypts the key and passes it per call. The host is
 * fixed, every call has a timeout, and the key never reaches a message or a log.
 */

export const SHIPBLU_API_BASE = "https://api.shipblu.com/api/v1";
const TIMEOUT_MS = 15_000;

export type ShipbluErrorReason =
  | "key_rejected"
  | "rejected"
  | "not_found"
  | "busy"
  | "server"
  | "timeout"
  | "network"
  | "unknown";

export type ShipbluApiError = { reason: ShipbluErrorReason; message: string };
export type ShipbluResult<T> = { ok: true; data: T } | { ok: false; error: ShipbluApiError };
export type ShipbluCallOptions = { fetchImpl?: typeof fetch; timeoutMs?: number };

export type ShipbluOrder = { id: number; trackingNumber: string; status: string; reference: string | null };

function reasonOf(status: number): ShipbluErrorReason {
  if (status === 401 || status === 403) return "key_rejected";
  if (status === 404) return "not_found";
  if (status === 429) return "busy";
  if (status >= 500) return "server";
  return status >= 400 ? "rejected" : "unknown";
}

/** The first text in ShipBlu's nested error body, with the field it is about. */
function firstMessage(value: unknown, path: string[] = []): string | null {
  if (typeof value === "string") {
    const field = path.filter((key) => !["message", "detail", "non_field_errors"].includes(key)).at(-1);
    return value ? (field ? `${field}: ${value}` : value) : null;
  }
  if (!value || typeof value !== "object" || path.length > 6) return null;
  for (const [key, inner] of Object.entries(value)) {
    const found = firstMessage(inner, Array.isArray(value) ? path : [...path, key]);
    if (found) return found;
  }
  return null;
}

export function redactShipbluKey(message: string, apiKey?: string): string {
  const out = apiKey ? message.split(apiKey).join("[redacted]") : message;
  return out.length > 300 ? `${out.slice(0, 297)}...` : out;
}

async function call(
  apiKey: string,
  method: "GET" | "POST" | "DELETE",
  path: string,
  { fetchImpl = fetch, timeoutMs = TIMEOUT_MS }: ShipbluCallOptions,
  { body, headers }: { body?: unknown; headers?: Record<string, string> } = {},
): Promise<ShipbluResult<Response>> {
  try {
    const response = await fetchImpl(`${SHIPBLU_API_BASE}${path}`, {
      method,
      headers: { Authorization: `Api-Key ${apiKey}`, "Content-Type": "application/json", ...headers },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
    if (response.ok) return { ok: true, data: response };
    const answer: unknown = await response.json().catch(() => null);
    const message = firstMessage(answer) ?? `ShipBlu API HTTP ${response.status}`;
    return { ok: false, error: { reason: reasonOf(response.status), message: redactShipbluKey(message, apiKey) } };
  } catch (error) {
    const name = (error as { name?: string } | null)?.name;
    const timedOut = name === "TimeoutError" || name === "AbortError";
    return {
      ok: false,
      error: { reason: timedOut ? "timeout" : "network", message: timedOut ? "ShipBlu API timed out" : "ShipBlu API request failed" },
    };
  }
}

async function callJson(...args: Parameters<typeof call>): Promise<ShipbluResult<unknown>> {
  const result = await call(...args);
  return result.ok ? { ok: true, data: await result.data.json().catch(() => null) } : result;
}

const unexpected = (what: string): { ok: false; error: ShipbluApiError } => ({
  ok: false,
  error: { reason: "unknown", message: `Unexpected ShipBlu ${what} answer` },
});

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function results(value: unknown): unknown[] | null {
  if (Array.isArray(value)) return value;
  const list = asRecord(value)?.results;
  return Array.isArray(list) ? list : null;
}

function readOrder(value: unknown): ShipbluOrder | null {
  const record = asRecord(value);
  const id = Number(record?.id);
  const tracking = record?.tracking_number;
  const trackingNumber = typeof tracking === "string" || typeof tracking === "number" ? String(tracking) : "";
  if (!Number.isSafeInteger(id) || id < 1 || !trackingNumber || typeof record?.status !== "string") return null;
  const reference = record.merchant_order_reference;
  return { id, trackingNumber, status: record.status.toLowerCase(), reference: typeof reference === "string" ? reference : null };
}

/** Proves the key works: it only reads the account. */
export async function checkShipbluKey(apiKey: string, options: ShipbluCallOptions = {}): Promise<ShipbluResult<null>> {
  const result = await callJson(apiKey, "GET", "/merchants/", options);
  if (!result.ok) return result;
  return results(result.data) || asRecord(result.data) ? { ok: true, data: null } : unexpected("account");
}

export type ShipbluPlacesOf = { level: "governorates" } | { level: "cities" | "zones"; parentId: number };

/** Governorates, a governorate's cities, or the zones ShipBlu covers in a city. */
export async function listShipbluPlaces(
  apiKey: string,
  of: ShipbluPlacesOf,
  options: ShipbluCallOptions = {},
): Promise<ShipbluResult<ShipbluPlace[]>> {
  const path =
    of.level === "governorates"
      ? "/governorates/"
      : of.level === "cities"
        ? `/governorates/${of.parentId}/cities/`
        : `/cities/${of.parentId}/zones/`;
  const result = await callJson(apiKey, "GET", path, options);
  if (!result.ok) return result;
  const list = results(result.data);
  if (!list) return unexpected("places");
  return {
    ok: true,
    data: list.flatMap((entry) => {
      const record = asRecord(entry);
      const id = Number(record?.id);
      return Number.isSafeInteger(id) && id > 0 && typeof record?.name === "string" && record.name ? [{ id, name: record.name }] : [];
    }),
  };
}

export async function createShipbluOrder(
  apiKey: string,
  body: ShipbluOrderBody,
  idempotencyKey: string,
  options: ShipbluCallOptions = {},
): Promise<ShipbluResult<ShipbluOrder>> {
  const result = await callJson(apiKey, "POST", "/delivery-orders/", options, { body, headers: { "Idempotency-Key": idempotencyKey } });
  if (!result.ok) return result;
  const order = readOrder(result.data);
  return order ? { ok: true, data: order } : unexpected("order");
}

export async function getShipbluOrder(apiKey: string, id: string, options: ShipbluCallOptions = {}): Promise<ShipbluResult<ShipbluOrder>> {
  const result = await callJson(apiKey, "GET", `/delivery-orders/${encodeURIComponent(id)}/`, options);
  if (!result.ok) return result;
  const order = readOrder(result.data);
  return order ? { ok: true, data: order } : unexpected("order");
}

/** An order we made whose answer was lost. The filter matches parts of a reference, so it is compared here. */
export async function findShipbluOrder(
  apiKey: string,
  reference: string,
  options: ShipbluCallOptions = {},
): Promise<ShipbluResult<ShipbluOrder | null>> {
  const query = new URLSearchParams({ merchant_order_reference: reference, status_except: "cancelled" });
  const result = await callJson(apiKey, "GET", `/delivery-orders/?${query.toString()}`, options);
  if (!result.ok) return result;
  const list = results(result.data);
  if (!list) return unexpected("orders");
  const found = list.map(readOrder).find((order) => order?.reference === reference && order.status !== "cancelled");
  return { ok: true, data: found ?? null };
}

/** Asks ShipBlu to collect one package. False when it skipped it (an area it doesn't cover). */
export async function requestShipbluPickup(
  apiKey: string,
  trackingNumber: string,
  options: ShipbluCallOptions = {},
): Promise<ShipbluResult<boolean>> {
  // Without a number ShipBlu collects every order of the account.
  if (!/^[\w-]+$/.test(trackingNumber)) return { ok: false, error: { reason: "unknown", message: "No tracking number" } };
  const result = await callJson(apiKey, "POST", `/delivery-orders/request-pickup/?tracking_numbers=${trackingNumber}`, options);
  if (!result.ok) return result;
  const list = results(result.data);
  return { ok: true, data: list ? list.length > 0 : true };
}

export async function cancelShipbluOrder(apiKey: string, id: string, options: ShipbluCallOptions = {}): Promise<ShipbluResult<null>> {
  const result = await call(apiKey, "POST", "/tracking/", options, { body: [{ order: Number(id), status: "cancelled" }] });
  return result.ok ? { ok: true, data: null } : result;
}

/** The labels of these shipments as one PDF, in the size the seller chose at ShipBlu. */
export async function getShipbluLabels(
  apiKey: string,
  trackingNumbers: string[],
  options: ShipbluCallOptions = {},
): Promise<ShipbluResult<Uint8Array>> {
  const query = new URLSearchParams({ tracking_numbers: trackingNumbers.join(","), type: "pdf" });
  const result = await call(apiKey, "GET", `/orders/shipping-label/?${query.toString()}`, options, { headers: { Accept: "*/*" } });
  if (!result.ok) return result;
  const bytes = new Uint8Array(await result.data.arrayBuffer());
  return Buffer.from(bytes.subarray(0, 5)).toString("latin1") === "%PDF-" ? { ok: true, data: bytes } : unexpected("label");
}

export async function createShipbluWebhook(
  apiKey: string,
  hook: { endpoint: string; events: readonly string[]; headers: Record<string, string> },
  options: ShipbluCallOptions = {},
): Promise<ShipbluResult<number>> {
  const body = { endpoint: hook.endpoint, subscribed_to: hook.events, headers: JSON.stringify(hook.headers) };
  const result = await callJson(apiKey, "POST", "/webhooks/", options, { body });
  if (!result.ok) return result;
  const id = Number(asRecord(result.data)?.id);
  return Number.isSafeInteger(id) && id > 0 ? { ok: true, data: id } : unexpected("webhook");
}

export async function shipbluWebhookExists(apiKey: string, id: number, options: ShipbluCallOptions = {}): Promise<boolean> {
  return (await call(apiKey, "GET", `/webhooks/${id}/`, options)).ok;
}

export async function deleteShipbluWebhook(apiKey: string, id: number, options: ShipbluCallOptions = {}): Promise<void> {
  await call(apiKey, "DELETE", `/webhooks/${id}/`, options);
}
