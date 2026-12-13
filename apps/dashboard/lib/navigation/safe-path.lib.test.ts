import { describe, expect, it } from "vitest";
import { SAFE_PATH_MAX, safeNextPath } from "./safe-path.lib";

describe("safeNextPath", () => {
  it("keeps a dashboard path with its query and hash", () => {
    expect(safeNextPath("/orders")).toBe("/orders");
    expect(safeNextPath("/en/orders/missed?range=7d#x")).toBe("/en/orders/missed?range=7d#x");
    expect(safeNextPath("/")).toBe("/");
  });

  it.each([
    null,
    undefined,
    "",
    "orders",
    "https://evil.com",
    "javascript:alert(1)",
    "//evil.com",
    "//evil.com/orders",
    "/\\evil.com",
    "\\\\evil.com",
    "/orders\\..\\x",
    "/orders\r\nSet-Cookie: x=1",
    "/orders\u0000",
    "/api/stores/x/open?next=/",
    "/api",
    "/API/x",
    `/${"a".repeat(SAFE_PATH_MAX)}`,
  ])("falls back to / for %j", (value) => {
    expect(safeNextPath(value)).toBe("/");
  });

  it("keeps paths that only start like /api", () => {
    expect(safeNextPath("/apidocs")).toBe("/apidocs");
  });
});
