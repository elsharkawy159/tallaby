import { describe, expect, it } from "vitest";
import { z } from "zod";
import { AGENT_SCOPES, API_KEY_SCOPES } from "@workspace/lib/agents";
import { restApp } from "./http";
import { openApiDocument } from "./openapi";
import { routes } from "./registry";

type Operation = {
  operationId: string;
  parameters?: { name?: string; in?: string; schema?: object }[];
  requestBody?: { content: { "application/json": { schema: { type?: string; properties?: object; additionalProperties?: boolean } } } };
  responses: Record<string, { content?: { "application/json": { schema: unknown } } }>;
};

const document = openApiDocument() as {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
  components: { responses: Record<string, unknown> };
};
const operations = Object.entries(document.paths).flatMap(([path, methods]) => Object.entries(methods).map(([method, op]) => ({ path, method, op })));

/** The design's endpoint table: an endpoint can't disappear from the router unnoticed. */
const EXPECTED = [
  "GET /v1/store",
  "GET /v1/overview",
  "GET /v1/orders",
  "GET /v1/orders/{id}",
  "POST /v1/orders/{id}/actions",
  "GET /v1/products",
  "POST /v1/products",
  "GET /v1/products/{id}",
  "PATCH /v1/products/{id}",
  "DELETE /v1/products/{id}",
  "POST /v1/products/{id}/restore",
  "GET /v1/inventory",
  "POST /v1/inventory",
  "GET /v1/categories",
  "GET /v1/platform-categories",
  "GET /v1/customers",
  "GET /v1/coupons",
  "POST /v1/coupons",
  "PATCH /v1/coupons/{id}",
  "DELETE /v1/coupons/{id}",
  "GET /v1/webhooks",
  "POST /v1/webhooks",
  "DELETE /v1/webhooks/{id}",
  "POST /v1/webhooks/{id}/test",
];

describe("GET /v1/openapi.json", () => {
  it("is public JSON", async () => {
    const response = await restApp.fetch(new Request("https://api.tallaby.com/v1/openapi.json"));
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/json");
    expect(await response.json()).toEqual(JSON.parse(JSON.stringify(document)));
    expect(document.openapi).toBe("3.1.0");
  });

  it("has every route, once, and no other", () => {
    expect(operations.map(({ method, path }) => `${method.toUpperCase()} ${path}`).sort()).toEqual([...EXPECTED].sort());
    expect(routes.map((route) => `${route.method} /v1${route.path}`).sort()).toEqual([...EXPECTED].sort());
    expect(new Set(operations.map(({ op }) => op.operationId)).size).toBe(EXPECTED.length);
  });

  it.each(operations.map((o) => [`${o.method.toUpperCase()} ${o.path}`, o] as const))("%s: every schema converted, with its errors", (_name, { method, path, op }) => {
    const success = op.responses["200"] ?? op.responses["201"];
    const schema = success!.content!["application/json"].schema as { type?: string; properties?: object };
    expect(schema.type).toBe("object");
    expect(Object.keys(schema.properties!)).toContain("data");
    // v1 only gains fields, so an answer is never a closed object.
    expect(JSON.stringify(schema)).not.toContain('"additionalProperties":false');
    for (const status of ["400", "401", "403", "422", "429", "500"]) expect(op.responses).toHaveProperty(status);
    if (path.includes("{id}")) expect(op.responses).toHaveProperty("404");
    const body = op.requestBody?.content["application/json"].schema;
    if (body) expect(body).toMatchObject({ type: "object", additionalProperties: false });
    for (const parameter of op.parameters ?? []) {
      if (parameter.in === "query") expect(Object.keys(parameter.schema!).length).toBeGreaterThan(0);
    }
    expect((op.parameters ?? []).some((p) => "$ref" in p)).toBe(method !== "get");
  });

  it("only points at components that exist", () => {
    const text = JSON.stringify(document);
    for (const [, ref] of text.matchAll(/"\$ref":"#\/([^"]+)"/g)) {
      const target = ref!.split("/").reduce<unknown>((node, key) => (node as Record<string, unknown> | undefined)?.[key], document);
      expect(target, ref).toBeDefined();
    }
  });
});

describe("the routes' own examples", () => {
  it.each(routes.map((route) => [route.operationId, route] as const))("%s: are valid", (_id, route) => {
    if (route.body) {
      expect(route.examples.request, "a route with a body needs an example").toBeDefined();
      expect(route.body.safeParse(route.examples.request).error?.issues).toBeUndefined();
    }
    const response = route.response instanceof z.ZodObject ? route.response.strict() : route.response;
    expect(response.safeParse(route.examples.response).error?.issues).toBeUndefined();
  });

  it("need only permissions a key can have", () => {
    for (const route of routes) expect(API_KEY_SCOPES).toContain(route.scope);
    for (const scope of API_KEY_SCOPES) expect(AGENT_SCOPES).toContain(scope);
  });
});
