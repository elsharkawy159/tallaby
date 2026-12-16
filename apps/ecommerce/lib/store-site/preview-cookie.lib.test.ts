import { describe, expect, it } from "vitest";
import { previewCookieAttributes } from "./preview-cookie.lib";

describe("previewCookieAttributes", () => {
  it("is cross-site safe (None, Secure, Partitioned) outside development", () => {
    for (const env of ["production", "test", undefined]) {
      expect(previewCookieAttributes(env)).toEqual({ httpOnly: true, path: "/", secure: true, sameSite: "none", partitioned: true });
    }
  });

  it("stays Lax over http in development", () => {
    expect(previewCookieAttributes("development")).toEqual({ httpOnly: true, path: "/", secure: false, sameSite: "lax" });
  });
});
