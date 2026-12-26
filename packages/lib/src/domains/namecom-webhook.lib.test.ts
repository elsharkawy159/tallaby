import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";

import { parseSignatureHeader, sortedJson, verifyNamecomSignature } from "./namecom-webhook.lib";

const url = "https://dashboard.tallaby.com/api/webhooks/namecom";
const key = "earliest-v4-token";
const payload = { eventName: "domain.expiration", eventId: "e1", data: { z: 1, a: [{ b: 2, a: 1 }] } };

function sign(body: unknown, ts: number) {
  const hex = createHmac("sha256", key).update(`${url}|${sortedJson(body)}`).digest("hex");
  return `sha256=${hex},${ts},6f1c1e2a-0000-4000-8000-000000000000`;
}

describe("sortedJson", () => {
  it("sorts keys at every depth and keeps array order", () => {
    expect(sortedJson({ b: 1, a: { d: 1, c: [{ y: 1, x: 2 }] } })).toBe('{"a":{"c":[{"x":2,"y":1}],"d":1},"b":1}');
  });
});

describe("verifyNamecomSignature", () => {
  const now = 1_800_000_000;

  it("accepts a fresh, correct signature", () => {
    expect(verifyNamecomSignature({ header: sign(payload, now), url, payload, key, nowSeconds: now + 10 })).toBe(true);
  });

  it("refuses a changed body, another url, another key or an old timestamp", () => {
    const header = sign(payload, now);
    expect(verifyNamecomSignature({ header, url, payload: { ...payload, eventId: "e2" }, key, nowSeconds: now })).toBe(false);
    expect(verifyNamecomSignature({ header, url: `${url}?x=1`, payload, key, nowSeconds: now })).toBe(false);
    expect(verifyNamecomSignature({ header, url, payload, key: "other", nowSeconds: now })).toBe(false);
    expect(verifyNamecomSignature({ header, url, payload, key, nowSeconds: now + 301 })).toBe(false);
  });

  it("refuses malformed headers", () => {
    expect(parseSignatureHeader(null)).toBeNull();
    expect(parseSignatureHeader("sha256=zz,1,n")).toBeNull();
    expect(verifyNamecomSignature({ header: "md5=abcd,1,n", url, payload, key, nowSeconds: 1 })).toBe(false);
  });
});
