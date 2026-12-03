import { describe, expect, it } from "vitest";
import { createAdminCache } from "./admin-cache.lib";

describe("createAdminCache", () => {
  it("keeps a role for a minute, per user", () => {
    let now = 1_000;
    const cache = createAdminCache(() => now);
    expect(cache.get("a")).toBeNull();
    cache.set("a", "admin");
    now += 59_999;
    expect(cache.get("a")).toBe("admin");
    expect(cache.get("b")).toBeNull();
    now += 1;
    expect(cache.get("a")).toBeNull();
  });

  it("stays small", () => {
    const cache = createAdminCache(() => 0);
    for (let i = 0; i < 500; i += 1) cache.set(String(i), "admin");
    expect(cache.get("499")).toBe("admin");
    expect(cache.get("0")).toBeNull();
  });
});
