import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import * as agents from "@workspace/lib/agents";
import * as storeApi from "@workspace/lib/store-api";
import * as webhooks from "@workspace/lib/webhooks";
import { resolveSellerOrderFlow, type SellerOrderFlowInput } from "@workspace/lib/store-api/order-flow";
import { apiOrderActions } from "../../../../packages/lib/src/store-api/orders/orders.lib";
import { signWebhookBody } from "../../../../packages/lib/src/webhooks/signature.lib";

/**
 * The API docs against the code they describe: routes, fields, error codes,
 * limits and examples come from the REST registry and its zod schemas, so a new
 * route or field fails here until both languages document it. No database and
 * no network.
 */

const DOCS = path.resolve(__dirname, "../../content/docs");
const REST = path.resolve(__dirname, "../../../backend/src/rest");
const LIB = path.resolve(__dirname, "../../../../packages/lib/src");
const LOCALES = ["ar", "en"] as const;
type Locale = (typeof LOCALES)[number];

const read = (locale: Locale, page: string) => readFileSync(path.join(DOCS, locale, "developers", `${page}.md`), "utf8").replace(/\r\n/g, "\n");
const pages = (locale: Locale) => readdirSync(path.join(DOCS, locale, "developers")).map((file) => file.slice(0, -3));
const prose = (text: string) => text.replace(/^```[\s\S]*?^```$/gm, "");
const fences = (text: string, lang: string) => [...text.matchAll(new RegExp(`^\`\`\`${lang}\\n([\\s\\S]*?)^\`\`\`$`, "gm"))].map((match) => match[1]!);
const missing = (text: string, names: readonly string[]) => names.filter((name) => !text.includes(`\`${name}\``));

// ---------------------------------------------------------------------------
// The API itself. Loaded by a path the compiler doesn't follow: the marketing
// image has no apps/backend, and its type check must not need it.
// ---------------------------------------------------------------------------

type Schema = {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  properties?: Record<string, Schema>;
  required?: string[];
  items?: Schema;
  anyOf?: Schema[];
  oneOf?: Schema[];
  allOf?: Schema[];
};
type Parser = { safeParse: (value: unknown) => { success: boolean; error?: unknown } };
type Route = { method: string; path: string; scope: string; status?: number; query?: Parser; body?: Parser };
type Operation = {
  parameters?: { name?: string; in?: string; required?: boolean; schema?: Schema }[];
  requestBody?: { content: { "application/json": { schema: Schema } } };
  responses: Record<string, { content?: { "application/json": { schema: Schema } } }>;
};

const load = async (file: string) => (await import(/* @vite-ignore */ path.join(REST, file))) as Record<string, unknown>;

let routes: Route[];
let operations: Record<string, Record<string, Operation>>;
let parseInput: (schema: unknown, values: Record<string, unknown>) => Record<string, unknown>;
let queryValues: (schema: unknown, params: URLSearchParams) => Record<string, unknown>;

beforeAll(async () => {
  const [registry, openapi, request] = await Promise.all([load("registry.ts"), load("openapi.ts"), load("request.ts")]);
  routes = registry.routes as Route[];
  operations = (openapi.openApiDocument as () => { paths: typeof operations })().paths;
  parseInput = request.parseInput as typeof parseInput;
  queryValues = request.queryValues as typeof queryValues;
}, 60_000);

const nameOf = (route: Route) => `${route.method} /v1${route.path}`;
const operationOf = (route: Route) => operations[`/v1${route.path}`]![route.method.toLowerCase()]!;
const querySchemas = (route: Route) => (operationOf(route).parameters ?? []).filter((parameter) => parameter.in === "query");
const bodySchema = (route: Route) => operationOf(route).requestBody?.content["application/json"].schema;
const answerSchema = (route: Route) => operationOf(route).responses[String(route.status ?? 200)]!.content!["application/json"].schema;

const choices = (schema: Schema) => [...(schema.anyOf ?? []), ...(schema.oneOf ?? []), ...(schema.allOf ?? [])];

/** Every field name inside a schema, at any depth. */
function fieldNames(schema: Schema | undefined): string[] {
  if (!schema) return [];
  return [
    ...Object.entries(schema.properties ?? {}).flatMap(([name, child]) => [name, ...fieldNames(child)]),
    ...fieldNames(schema.items),
    ...choices(schema).flatMap(fieldNames),
  ];
}

/** Every value a schema's enums allow. */
function enumValues(schema: Schema | undefined): string[] {
  if (!schema) return [];
  const own = (schema.enum ?? []).filter((value): value is string => typeof value === "string");
  return [...own, ...Object.values(schema.properties ?? {}).flatMap(enumValues), ...enumValues(schema.items), ...choices(schema).flatMap(enumValues)];
}

const typeOf = (value: unknown) => (value === null ? "null" : Array.isArray(value) ? "array" : typeof value);

/** What in a shortened example the schema doesn't know: a wrong field, type or choice. Left out fields are fine. */
function strangers(schema: Schema, value: unknown, at = ""): string[] {
  const options = choices(schema);
  if (options.length) {
    const results = options.map((option) => strangers(option, value, at));
    return results.reduce((best, result) => (result.length < best.length ? result : best));
  }
  const types = schema.type === undefined ? [] : [schema.type].flat().map((type) => (type === "integer" ? "number" : type));
  if (types.length && !types.includes(typeOf(value))) return [`${at}: ${typeOf(value)} instead of ${types.join(" or ")}`];
  if (schema.enum && !schema.enum.includes(value)) return [`${at}: ${JSON.stringify(value)}`];
  if (Array.isArray(value)) return schema.items ? value.flatMap((item, i) => strangers(schema.items!, item, `${at}[${i}]`)) : [];
  if (typeOf(value) !== "object" || !schema.properties) return [];
  return Object.entries(value as object).flatMap(([key, child]) => (schema.properties![key] ? strangers(schema.properties![key], child, `${at}.${key}`) : [`${at}.${key}: unknown field`]));
}

// ---------------------------------------------------------------------------
// The pages
// ---------------------------------------------------------------------------

type RoutePart = { page: string; name: string; scope: string; text: string };

/** Each `## ` part that starts with `METHOD /v1/path` and its permission. */
function routeParts(locale: Locale): RoutePart[] {
  return pages(locale).flatMap((page) =>
    read(locale, page)
      .split(/^(?=## )/m)
      .flatMap((text) => {
        const head = /^`((?:GET|POST|PATCH|DELETE) \/v1\/[^`]+)` · .+ `([a-z.]+)`$/m.exec(text);
        return head ? [{ page, name: head[1]!, scope: head[2]!, text }] : [];
      }),
  );
}

/** The words inside backticks, so `lines[].adjust` gives lines and adjust. */
const codeWords = (text: string) => new Set([...prose(text).matchAll(/`([^`]+)`/g)].flatMap((match) => match[1]!.split(/[^\w-]+/)));

/** Table rows that say whether a field is required: field → yes or no. */
function requiredRows(text: string): Map<string, boolean> {
  const rows = new Map<string, boolean>();
  for (const [, names, required] of prose(text).matchAll(/^\| (`[^|]+`) \| [^|]+ \| (Yes|No|نعم|لا) \| [^|]+ \|$/gm)) {
    for (const [, name] of names!.matchAll(/`([^`]+)`/g)) rows.set(name!, required === "Yes" || required === "نعم");
  }
  return rows;
}

type Curl = { page: string; route: Route | undefined; url: URL; body: string | null; text: string };

/** The curl commands of a page as the requests they send. */
function curls(locale: Locale, page: string): Curl[] {
  return fences(read(locale, page), "bash").flatMap((code) => {
    if (!/^curl /m.test(code)) return [];
    const text = code.replace(/\\\n\s*/g, " ");
    const method = /-X (\w+)/.exec(text)?.[1] ?? "GET";
    const url = new URL(/(https:\/\/[^\s"]+)/.exec(text)![1]!);
    const route = routes.find((r) => r.method === method && new RegExp(`^/v1${r.path.replace("{id}", "[0-9a-f-]{36}")}$`).test(url.pathname));
    return [{ page, route, url, body: / -d '([\s\S]*)'/.exec(text)?.[1] ?? null, text }];
  });
}

describe("the API reference in both languages", () => {
  it("has the same examples", () => {
    for (const page of pages("en")) expect(read("ar", page).match(/^```[\s\S]*?^```$/gm), page).toEqual(read("en", page).match(/^```[\s\S]*?^```$/gm));
  });

  it("shows no real key or secret", () => {
    for (const locale of LOCALES) for (const page of pages(locale)) expect(read(locale, page), page).not.toMatch(/tby_(?:pat|whsec)_[\w-]{4,}/);
  });
});

describe.each(LOCALES)("the API reference in %s", (locale) => {
  it("documents every route with its permission, and no route that is gone", () => {
    const documented = routeParts(locale).map(({ name, scope }) => `${name} ${scope}`);
    expect(documented.sort()).toEqual(routes.map((route) => `${nameOf(route)} ${route.scope}`).sort());
  });

  it("documents every parameter, field and choice, and whether it is required", () => {
    const parts = new Map(routeParts(locale).map((part) => [part.name, part.text]));
    // A change takes the fields of a new one, and its part says so and links there.
    const alsoIn: Record<string, string> = { "PATCH /v1/products/{id}": "POST /v1/products", "PATCH /v1/coupons/{id}": "POST /v1/coupons" };
    const gaps: string[] = [];
    for (const route of routes) {
      const name = nameOf(route);
      const own = parts.get(name)!;
      const other = alsoIn[name];
      if (other) expect(own).toMatch(/\(#add-a-(?:product|coupon)\)/);
      const words = codeWords(other ? own + parts.get(other)! : own);
      const schemas = [...querySchemas(route).map((parameter) => parameter.schema!), ...(bodySchema(route) ? [bodySchema(route)!] : [])];
      const names = [...querySchemas(route).map((parameter) => parameter.name!), ...fieldNames(bodySchema(route))];
      // Order statuses have their own part at the top of the page.
      const values = schemas.flatMap(enumValues).filter((value) => !(storeApi.ORDER_STATUSES as readonly string[]).includes(value) || name !== "GET /v1/orders");
      const events = name === "POST /v1/webhooks" ? webhooks.WEBHOOK_EVENTS : [];
      for (const word of new Set([...names, ...values])) {
        if (!words.has(word) && !(events as readonly string[]).includes(word)) gaps.push(`${name}: ${word}`);
      }

      const rows = requiredRows(own);
      const top = [
        ...querySchemas(route).map((parameter) => [parameter.name!, parameter.required === true] as const),
        ...Object.keys(bodySchema(route)?.properties ?? {}).map((field) => [field, bodySchema(route)!.required?.includes(field) === true] as const),
      ];
      const variantsTable = own.indexOf("\n### ");
      const main = variantsTable < 0 ? rows : requiredRows(own.slice(0, variantsTable));
      for (const [field, required] of top) {
        if (other && !main.has(field)) continue;
        if (main.get(field) !== required) gaps.push(`${name}: ${field} is ${required ? "" : "not "}required`);
      }
      for (const field of rows.keys()) {
        if (!new Set(names).has(field.split(/[[\].]+/).pop()!)) gaps.push(`${name}: ${field} doesn't exist`);
      }
    }
    expect(gaps).toEqual([]);
  });

  it("shows every field of an answer", () => {
    const gaps = routeParts(locale).flatMap(({ name, page }) => {
      const route = routes.find((r) => nameOf(r) === name)!;
      const text = read(locale, page);
      return Object.keys(answerSchema(route).properties ?? {})
        .flatMap((key) => {
          const value = answerSchema(route).properties![key]!;
          return [key, ...Object.keys(value.properties ?? {}), ...Object.keys(value.items?.properties ?? {})];
        })
        .filter((field) => !text.includes(`"${field}"`) && !codeWords(text).has(field))
        .map((field) => `${name}: ${field}`);
    });
    // A test delivery is shown shortened: these repeat what its part says in words.
    const left = ["resourceId", "attempts", "nextAttemptAt", "deliveredAt"].map((field) => `POST /v1/webhooks/{id}/test: ${field}`);
    expect(gaps.filter((gap) => !left.includes(gap))).toEqual([]);
  });

  it("has requests the API accepts", () => {
    const all = pages(locale).flatMap((page) => curls(locale, page));
    expect(all.length).toBeGreaterThan(routes.length);
    for (const { route, url, body, text } of all) {
      expect(route, text).toBeDefined();
      expect(text).toContain('-H "Authorization: Bearer $TALLABY_KEY"');
      expect(() => parseInput(route!.query, queryValues(route!.query, url.searchParams)), text).not.toThrow();
      if (body !== null) expect(text).toContain('-H "Content-Type: application/json"');
      expect(() => parseInput(route!.body, body === null ? {} : JSON.parse(body)), text).not.toThrow();
    }
    // Every route has one, in its own part.
    for (const { page, name, text } of routeParts(locale)) {
      const inPart = curls(locale, page).filter((curl) => nameOf(curl.route!) === name);
      expect(inPart.length, name).toBeGreaterThan(0);
      expect(fences(text, "bash").length, name).toBe(1);
    }
  });

  it("has answers with real fields", () => {
    for (const page of pages(locale)) for (const json of fences(read(locale, page), "json")) expect(() => JSON.parse(json), json).not.toThrow();
    for (const { name, text } of routeParts(locale)) {
      const route = routes.find((r) => nameOf(r) === name)!;
      for (const json of fences(text, "json")) {
        const value = JSON.parse(json) as Record<string, unknown>;
        const schema = "data" in value ? answerSchema(route) : bodySchema(route)!;
        expect(strangers(schema, value), `${name}\n${json}`).toEqual([]);
      }
    }
  });

  it("documents every error code with its status", () => {
    const source = (file: string) => readFileSync(file, "utf8");
    const rest = ["errors.ts", "http.ts", "request.ts", ...readdirSync(path.join(REST, "routes")).map((file) => `routes/${file}`)].map((file) => source(path.join(REST, file))).join("\n");
    const codes = new Set<string>(storeApi.STORE_API_ERROR_CODES.map((code) => `${storeApi.storeApiErrorStatus(code)} ${code}`));
    const collect = (pattern: RegExp, text: string, toCode: (match: RegExpMatchArray) => string) => {
      const found = [...text.matchAll(pattern)].map(toCode);
      expect(found.length, String(pattern)).toBeGreaterThan(0);
      found.forEach((code) => codes.add(code));
    };
    collect(/new RestError\(\s*(\d{3}),\s*"(\w+)"/g, rest, (m) => `${m[1]} ${m[2]}`);
    collect(/badRequest\("(\w+)"/g, rest, (m) => `400 ${m[1]}`);
    collect(/^ {2}(\w+): (4\d\d),$/gm, source(path.join(REST, "errors.ts")), (m) => `${m[2]} ${m[1]}`);
    collect(/^ {2}(\w+): \[(4\d\d), "/gm, source(path.join(REST, "routes/webhooks.ts")), (m) => `${m[2]} ${m[1]}`);
    // Only the dashboard can get these: the route's schema refuses a bad webhook first, and "send again" isn't in the API.
    for (const code of ["422 invalid_input", "409 webhook_off", "409 in_progress"]) expect(codes.delete(code), code).toBe(true);

    const rows = [...prose(read(locale, "errors-and-limits")).matchAll(/^\| (\d{3}) \| `(\w+)` \| .+ \|$/gm)].map((m) => `${m[1]} ${m[2]}`);
    expect(rows.sort()).toEqual([...codes].sort());
  });

  it("documents every order status with its actions, and what can't be changed", () => {
    const page = read(locale, "orders");
    const cod = (input: Partial<SellerOrderFlowInput>): SellerOrderFlowInput => ({
      orderStatus: "pending",
      paymentStatus: "pending",
      isDigitalOnly: false,
      allLinesOwned: true,
      sellerFulfilled: true,
      shipment: null,
      walletPaid: false,
      isTest: false,
      depositStatus: null,
      ...input,
    });
    const inputs: Record<(typeof storeApi.ORDER_STATUSES)[number], SellerOrderFlowInput> = {
      awaiting_payment: cod({ orderStatus: "payment_processing" }),
      awaiting_deposit: cod({ depositStatus: "awaiting" }),
      new: cod({}),
      to_ship: cod({ orderStatus: "confirmed" }),
      out_for_delivery: cod({ orderStatus: "out_for_delivery" }),
      failed: cod({ orderStatus: "out_for_delivery", shipment: { status: "failed", ownedBySeller: true } }),
      delivered: cod({ orderStatus: "delivered" }),
      returned: cod({ orderStatus: "returned" }),
      cancelled: cod({ orderStatus: "cancelled" }),
      refund: cod({ orderStatus: "refund_requested" }),
    };
    const expected = Object.entries(inputs).map(([status, input]) => {
      const flow = resolveSellerOrderFlow(input);
      expect(flow.stage).toBe(status);
      return [status, ...apiOrderActions(flow, { metadata: null, paymentStatus: "pending", depositStatus: input.depositStatus ?? null }).actions].join(" ");
    });
    const table = page.split(/^## /m)[1]!;
    const rows = [...table.matchAll(/^\| `(\w+)` \| [^|]+ \| ([^|]+) \|$/gm)].map((m) => [m[1], ...[...m[2]!.matchAll(/`(\w+)`/g)].map((code) => code[1])].join(" "));
    expect(rows).toEqual(expected);

    const actions = routeParts(locale).find((part) => part.name.endsWith("/actions"))!.text;
    expect(storeApi.API_ORDER_ACTIONS.filter((action) => !actions.includes(`\n| \`${action}\` |`))).toEqual([]);
    expect(missing(page, storeApi.orderSchema.shape.viewOnly.unwrap().options)).toEqual([]);
  });

  it("documents the permissions, limits and addresses of keys", () => {
    const keys = read(locale, "keys");
    const rows = [...prose(keys).matchAll(/^\| `([a-z]+\.[a-z]+)` \|/gm)].map((m) => m[1]);
    expect(rows).toEqual([...agents.API_KEY_SCOPES]);
    expect(new Set(routes.map((route) => route.scope))).toEqual(new Set(rows));
    expect(keys.match(/\d+/g)).toContain(String(agents.MAX_API_KEYS_PER_STORE));

    const limits = read(locale, "errors-and-limits");
    const { minute, write_minute: writes, api_day: day } = agents.AGENT_RATE_LIMITS;
    const numbers = [...prose(limits).matchAll(/^\| [^|]+ \| ([\d,]+) \|$/gm)].map((m) => m[1]);
    expect(numbers).toEqual([minute, writes, day].map(({ limit }) => limit.toLocaleString("en-US")));
    const paging = limits.split(/^## /m).find((part) => /^(?:Pages|الصفحات)\n/.test(part))!;
    expect(paging.match(/\d+/g)).toEqual(expect.arrayContaining([String(storeApi.DEFAULT_PAGE_SIZE), String(storeApi.MAX_PAGE_SIZE)]));
    expect([minute, writes, day].map(({ windowSeconds }) => windowSeconds)).toEqual([60, 60, 24 * 60 * 60]);

    expect(read(locale, "overview")).toContain("https://api.tallaby.com/v1/openapi.json");
    const name = locale === "ar" ? "**إعدادات المتجر › المطورون › مفاتيح API و Webhooks**" : "**Store settings › Developers › API keys & webhooks**";
    for (const page of ["overview", "keys", "webhooks"]) expect(read(locale, page)).toContain(name);
  });

  it("gives the real limits of an overview, stock and products", () => {
    expect(read(locale, "store")).toMatch(new RegExp(`\\b${storeApi.OVERVIEW_DEFAULT_DAYS}\\b[\\s\\S]*\\b${storeApi.OVERVIEW_MAX_DAYS}\\b`));
    expect(read(locale, "inventory")).toMatch(new RegExp(`\`lines\`[^\\n]*\\b${storeApi.INVENTORY_MAX_LINES}\\b`));
    expect(missing(read(locale, "inventory"), storeApi.inventoryTrackingSchema.options)).toEqual([]);
    expect(missing(read(locale, "coupons"), storeApi.COUPON_STATES)).toEqual([]);
  });

  it("documents every webhook event, the retries and the limits", () => {
    const page = read(locale, "webhooks");
    const events = [...prose(page).matchAll(/^\| `((?:order|product)\.\w+)` \|/gm)].map((m) => m[1]);
    expect(events).toEqual([...webhooks.WEBHOOK_EVENTS]);
    expect(page).toContain(`\`${webhooks.WEBHOOK_TEST_EVENT}\``);

    const words: Record<number, Record<Locale, string>> = {
      60: { en: "1 minute", ar: "دقيقة واحدة" },
      300: { en: "5 minutes", ar: "5 دقائق" },
      1800: { en: "30 minutes", ar: "30 دقيقة" },
      7200: { en: "2 hours", ar: "ساعتان" },
      43200: { en: "12 hours", ar: "12 ساعة" },
      86400: { en: "24 hours", ar: "24 ساعة" },
    };
    const retries = [...prose(page).matchAll(/^\| (\d) \| (.+) \|$/gm)].map((m) => m[2]);
    expect(retries).toEqual(webhooks.WEBHOOK_RETRY_SECONDS.map((seconds) => words[seconds]?.[locale] ?? `${seconds} seconds`));

    const says: Record<Locale, string[]> = {
      en: [
        `within ${webhooks.WEBHOOK_TIMEOUT_MS / 1000} seconds`,
        `fails for ${webhooks.WEBHOOK_AUTO_OFF_DAYS} days`,
        `For ${webhooks.WEBHOOK_RETENTION_DAYS} days`,
        `have ${webhooks.MAX_WEBHOOKS_PER_STORE} webhooks`,
        `${webhooks.WEBHOOK_TESTS_PER_MINUTE} tests a minute`,
        `${webhooks.WEBHOOK_RESPONSE_MAX_BYTES / 1024} KB`,
      ],
      ar: [
        `خلال ${webhooks.WEBHOOK_TIMEOUT_MS / 1000} ثوانٍ`,
        `لمدة ${webhooks.WEBHOOK_AUTO_OFF_DAYS} أيام`,
        `خلال ${webhooks.WEBHOOK_RETENTION_DAYS} يومًا`,
        `للمتجر ${webhooks.MAX_WEBHOOKS_PER_STORE} Webhooks`,
        `${webhooks.WEBHOOK_TESTS_PER_MINUTE} تجارب في الدقيقة`,
        `${webhooks.WEBHOOK_RESPONSE_MAX_BYTES / 1024} كيلوبايت`,
      ],
    };
    for (const fact of says[locale]) expect(page).toContain(fact);

    const sent = readFileSync(path.join(LIB, "webhooks/webhooks.server.ts"), "utf8");
    for (const header of ["Tallaby-Event", "Tallaby-Delivery", "Tallaby-Signature"]) {
      expect(page).toContain(`\n| \`${header}\` |`);
      expect(sent).toContain(`"${header.toLowerCase()}"`);
    }
    // Only the errors that aren't about the address itself.
    const urlProblems = new Set<string>(webhooks.WEBHOOK_URL_PROBLEMS.filter((problem) => problem !== "not_found"));
    expect(missing(page, webhooks.WEBHOOK_SEND_ERRORS.filter((error) => !urlProblems.has(error)))).toEqual([]);
    // The payload example is an order as the API gives it.
    const payload = JSON.parse(fences(page, "json")[0]!) as { data: object } & Record<string, unknown>;
    expect(Object.keys(payload)).toEqual(["id", "type", "createdAt", "storeId", "data"]);
    expect(Object.keys(payload.data).filter((key) => !(key in storeApi.orderSchema.shape))).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// The code a reader copies. Both languages have the same (checked above).
// ---------------------------------------------------------------------------

describe("the Node.js examples", () => {
  const snippet = (page: string, marker: string) => fences(read("en", page), "js").find((code) => code.includes(marker))!;
  const SECRET = "test-secret";
  let dir: string;

  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), "docs-api-"));
    writeFileSync(path.join(dir, "signature.mjs"), snippet("webhooks", "export function isFromTallaby"));
    // Its file goes in the test's folder, not where the tests run.
    const orders = snippet("build-a-dashboard", "export async function syncOrders");
    expect(orders).toContain('const FILE = "orders.json";');
    writeFileSync(path.join(dir, "orders.mjs"), orders.replace('"orders.json"', JSON.stringify(path.join(dir, "orders.json"))));
  });
  afterAll(() => {
    vi.unstubAllGlobals();
    rmSync(dir, { recursive: true, force: true });
  });
  const run = async (file: string) => (await import(/* @vite-ignore */ pathToFileURL(path.join(dir, file)).href)) as Record<string, (...args: never[]) => unknown>;

  it("accept Tallaby's signature and refuse anything else", async () => {
    const isFromTallaby = (await run("signature.mjs")).isFromTallaby as unknown as (body: string | Buffer, header: string | undefined, secret: string) => boolean;
    const body = JSON.stringify({ type: "order.created", data: { customerNote: "شكرًا" } });
    const header = signWebhookBody(body, SECRET);
    expect(isFromTallaby(body, header, SECRET)).toBe(true);
    expect(isFromTallaby(Buffer.from(body), header, SECRET)).toBe(true);
    expect(isFromTallaby(body.replace("created", "updated"), header, SECRET)).toBe(false);
    expect(isFromTallaby(body, header, "another-secret")).toBe(false);
    expect(isFromTallaby(body, undefined, SECRET)).toBe(false);
    expect(isFromTallaby(body, "t=1,v1=abc", SECRET)).toBe(false);
    expect(isFromTallaby(body, signWebhookBody(body, SECRET, new Date(Date.now() - 10 * 60 * 1000)), SECRET)).toBe(false);
  });

  it("keep a copy of the orders: every page, the newest version, no test orders", async () => {
    const order = (id: string, updatedAt: string, more: object = {}) => ({ id, updatedAt, isTest: false, status: "new", ...more });
    const route = () => routes.find((r) => nameOf(r) === "GET /v1/orders")!;
    const answers = [
      new Response("{}", { status: 429, headers: { "retry-after": "0" } }),
      Response.json({ data: [order("a", "2026-12-01T00:00:00.000Z"), order("test", "2026-12-01T00:00:00.000Z", { isTest: true })], nextCursor: "next" }),
      Response.json({ data: [order("b", "2026-12-02T00:00:00.000Z")], nextCursor: null }),
      Response.json({ data: [order("a", "2026-12-03T00:00:00.000Z", { status: "to_ship" })], nextCursor: null }),
    ];
    const asked: URL[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      asked.push(new URL(url));
      return answers.shift()!;
    });

    const { syncOrders, saveOrder, allOrders } = await run("orders.mjs");
    await syncOrders!();
    expect(asked.map((url) => url.searchParams.get("cursor"))).toEqual([null, null, "next"]);
    for (const url of asked) expect(() => parseInput(route().query, queryValues(route().query, url.searchParams))).not.toThrow();
    expect((allOrders!() as { id: string }[]).map(({ id }) => id)).toEqual(["a", "b"]);

    saveOrder!(order("a", "2026-12-03T00:00:00.000Z", { status: "to_ship", customerNote: "note" }) as never);
    saveOrder!(order("a", "2026-12-02T00:00:00.000Z", { status: "cancelled" }) as never);
    await syncOrders!();
    // The second sync starts a minute before the first one.
    expect(Date.now() - Date.parse(asked[3]!.searchParams.get("updatedSince")!)).toBeLessThan(2 * 60 * 1000);
    expect(allOrders!()).toContainEqual(order("a", "2026-12-03T00:00:00.000Z", { status: "to_ship", customerNote: "note" }));
    expect(JSON.parse(readFileSync(path.join(dir, "orders.json"), "utf8")).orders.a.status).toBe("to_ship");
  });
});
