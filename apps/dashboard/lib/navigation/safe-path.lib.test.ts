import { describe, expect, it } from "vitest";
import { SAFE_PATH_MAX, safeDashboardPath } from "./safe-path.lib";

describe("safeDashboardPath", () => {
  it("keeps a dashboard path with its query and hash", () => {
    expect(safeDashboardPath("/orders")).toBe("/orders");
    expect(safeDashboardPath("/en/orders/missed?range=7d#x")).toBe("/en/orders/missed?range=7d#x");
    expect(safeDashboardPath("/")).toBe("/");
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
    expect(safeDashboardPath(value)).toBe("/");
  });

  it("keeps paths that only start like /api", () => {
    expect(safeDashboardPath("/apidocs")).toBe("/apidocs");
  });
});
