import { describe, expect, it } from "vitest";
import { isActiveLink } from "./nav.lib";

describe("isActiveLink", () => {
  it("lights the page and the pages under it, never a look-alike", () => {
    expect(isActiveLink("/services", "/services")).toBe(true);
    expect(isActiveLink("/services", "/services/new")).toBe(true);
    expect(isActiveLink("/services", "/services-old")).toBe(false);
  });

  it("lights the overview only on the overview", () => {
    expect(isActiveLink("/", "/")).toBe(true);
    expect(isActiveLink("/", "/services")).toBe(false);
  });
});
