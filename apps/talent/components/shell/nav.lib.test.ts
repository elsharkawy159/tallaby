import { describe, expect, it } from "vitest";
import { isActiveLink } from "./nav.lib";

describe("isActiveLink", () => {
  it("lights the page and the pages under it, never a look-alike", () => {
    expect(isActiveLink("/dashboard/services", "/dashboard/services")).toBe(true);
    expect(isActiveLink("/dashboard/services", "/dashboard/services/new")).toBe(true);
    expect(isActiveLink("/dashboard/services", "/dashboard/services-old")).toBe(false);
  });

  it("lights the overview only on the overview", () => {
    expect(isActiveLink("/dashboard", "/dashboard")).toBe(true);
    expect(isActiveLink("/dashboard", "/dashboard/services")).toBe(false);
  });
});
