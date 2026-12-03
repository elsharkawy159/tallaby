import { z } from "zod";
import { parseStoreApiInput } from "@workspace/lib/store-api";
import { RestError } from "./errors";

/** Reading a request of the public API: size, JSON, query types. Nothing here trusts a header. */

export const MAX_BODY_BYTES = 1024 * 1024;

const badRequest = (code: string, message: string) => new RestError(400, code, message);

/** The raw body, at most 1 MB whatever Content-Length says. */
export async function readBody(request: Request): Promise<string> {
  if (Number(request.headers.get("content-length") ?? "0") > MAX_BODY_BYTES) throw tooLarge();
  if (!request.body) return "";
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_BODY_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw tooLarge();
    }
    chunks.push(value);
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(Buffer.concat(chunks));
  } catch {
    throw badRequest("invalid_json", "The body must be JSON in UTF-8.");
  }
}

const tooLarge = () => badRequest("body_too_large", "The body is larger than 1 MB.");

/** A JSON object. An empty body is `{}`, so an action without fields needs none. */
export function parseJsonBody(text: string, contentType: string | null): Record<string, unknown> {
  if (text.trim() === "") return {};
  if (!/^application\/json\s*(;|$)/i.test(contentType ?? "")) {
    throw badRequest("invalid_content_type", "Send the body as JSON, with the header Content-Type: application/json.");
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw badRequest("invalid_json", "The body is not valid JSON.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) throw badRequest("invalid_json", "The body must be a JSON object.");
  return value as Record<string, unknown>;
}

const typesOf = new WeakMap<z.ZodObject, Record<string, unknown>>();

function propertyTypes(schema: z.ZodObject): Record<string, unknown> {
  let types = typesOf.get(schema);
  if (!types) {
    const json = z.toJSONSchema(schema, { io: "input" });
    types = Object.fromEntries(Object.entries(json.properties ?? {}).map(([key, value]) => [key, (value as { type?: unknown }).type]));
    typesOf.set(schema, types);
  }
  return types;
}

/** Query text in the type its schema wants: `true`/`false` and plain numbers; anything else stays text for the schema to judge. */
export function queryValues(schema: z.ZodObject | undefined, params: URLSearchParams): Record<string, unknown> {
  const types = schema ? propertyTypes(schema) : {};
  const values = new Map<string, unknown>();
  for (const [key, text] of params) {
    if (values.has(key)) throw new RestError(422, "validation_failed", `${key}: is given twice`, { issues: [{ path: key, message: "is given twice" }] });
    const type = types[key];
    if (type === "boolean" && (text === "true" || text === "false")) values.set(key, text === "true");
    else if ((type === "integer" || type === "number") && /^-?\d{1,15}(\.\d{1,10})?$/.test(text)) values.set(key, Number(text));
    else values.set(key, text);
  }
  return Object.fromEntries(values);
}

type Def = { type: string; shape?: Record<string, z.ZodType>; element?: z.ZodType; innerType?: z.ZodType; in?: z.ZodType };

/**
 * Fields the schema doesn't know, at any depth: a service's schema drops them
 * silently, and a misspelt field that does nothing is worse than an error.
 */
function unknownFields(schema: z.ZodType, value: unknown, path: string): string[] {
  const def = schema._zod.def as unknown as Def;
  if (def.innerType) return unknownFields(def.innerType, value, path);
  if (def.type === "pipe" && def.in) return unknownFields(def.in, value, path);
  if (def.type === "array" && def.element && Array.isArray(value)) return value.flatMap((item, i) => unknownFields(def.element!, item, `${path}${i}.`));
  if (def.type !== "object" || !def.shape || typeof value !== "object" || value === null || Array.isArray(value)) return [];
  const shape = def.shape;
  return Object.entries(value).flatMap(([key, item]) => (Object.hasOwn(shape, key) ? unknownFields(shape[key]!, item, `${path}${key}.`) : [`${path}${key}`]));
}

const NOTHING = z.strictObject({});

/** Parses with the route's schema, or throws `validation_failed` with every problem. */
export function parseInput(schema: z.ZodObject = NOTHING, values: Record<string, unknown>): Record<string, unknown> {
  const unknown = unknownFields(schema, values, "").slice(0, 20);
  if (unknown.length) {
    throw new RestError(422, "validation_failed", `${unknown[0]!.slice(0, 100)}: unknown field`, {
      issues: unknown.map((path) => ({ path: path.slice(0, 100), message: "unknown field" })),
    });
  }
  return parseStoreApiInput(schema, values);
}
