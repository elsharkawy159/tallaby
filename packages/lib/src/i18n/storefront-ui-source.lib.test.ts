import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { STOREFRONT_UI_SOURCE } from "@workspace/store-sections/storefront-ui-source";
import generated from "./storefront-ui-messages.generated.json";
import { messageSkeleton } from "./storefront-ui-fill.lib";
import { flattenStorefrontMessages, STOREFRONT_UI_NAMESPACES } from "./storefront-ui-source.lib";

const EN = resolve(dirname(fileURLToPath(import.meta.url)), "../../../../apps/ecommerce/messages/en.json");
const en = JSON.parse(readFileSync(EN, "utf8"));

describe("storefront UI source", () => {
  it("the generated file matches en.json (run pnpm --filter @workspace/lib storefront-ui:source)", () => {
    expect(generated, "stale: run pnpm --filter @workspace/lib storefront-ui:source and commit the file").toEqual(
      flattenStorefrontMessages(en),
    );
  });

  it("every listed namespace exists in en.json", () => {
    for (const namespace of STOREFRONT_UI_NAMESPACES) {
      let node: unknown = en;
      for (const part of namespace.split(".")) node = (node as Record<string, unknown> | undefined)?.[part];
      expect(node, namespace).toBeDefined();
    }
  });

  it("keeps marketing and seller-only text out", () => {
    const keys = Object.keys(generated);
    for (const left of ["home", "pricing", "onboarding", "souq", "affiliates", "metadata", "seo", "storePreview"]) {
      expect(keys.some((key) => key.startsWith(`msg.${left}.`)), left).toBe(false);
    }
    expect(keys.some((key) => key.startsWith("msg.pages.home."))).toBe(false);
    expect(keys).toContain("msg.cart.shoppingCart");
  });

  it("every source string parses, so the check never rejects a translation for the source's own syntax", () => {
    const all = { ...(generated as Record<string, string>), ...STOREFRONT_UI_SOURCE };
    const broken = Object.entries(all).filter(([, text]) => messageSkeleton(text) === null).map(([key]) => key);
    expect(broken).toEqual([]);
  });

  it("flattens dotted namespaces and nested keys in sorted order", () => {
    expect(flattenStorefrontMessages({ b: { y: "2", x: { z: "1" } }, a: { k: "0", skip: "no" } }, ["b", "a.k", "missing"])).toEqual({
      "msg.a.k": "0",
      "msg.b.x.z": "1",
      "msg.b.y": "2",
    });
    expect(Object.keys(flattenStorefrontMessages({ b: { y: "2", x: "1" } }, ["b"]))).toEqual(["msg.b.x", "msg.b.y"]);
  });
});
