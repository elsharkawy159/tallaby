import { describe, expect, it } from "vitest";
import { noindexResponse, withDevNoindex } from "./noindex.mjs";

const own = { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] };
const config = { reactStrictMode: true, headers: async () => [own] };
const noindex = { source: "/:path*", headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] };

describe("withDevNoindex", () => {
  it.each([undefined, "", "production", "staging"])("leaves the config alone when APP_ENV is %o", (APP_ENV) => {
    expect(withDevNoindex(config, { APP_ENV })).toBe(config);
  });

  it("keeps the app's own headers and adds noindex last, so it wins", async () => {
    const dev = withDevNoindex(config, { APP_ENV: "development" });
    expect(await dev.headers!()).toEqual([own, noindex]);
    expect(dev.reactStrictMode).toBe(true);
  });

  it("works for an app with no headers of its own", async () => {
    expect(await withDevNoindex({}, { APP_ENV: "development" }).headers!()).toEqual([noindex]);
  });
});

describe("noindexResponse", () => {
  it("returns the same response outside development", () => {
    const response = new Response("ok");
    expect(noindexResponse(response, { APP_ENV: "production" })).toBe(response);
  });

  it("marks a response, a redirect with read-only headers included", async () => {
    const dev = noindexResponse(Response.redirect("https://example.com/api", 307), { APP_ENV: "development" });
    expect(dev.status).toBe(307);
    expect(dev.headers.get("location")).toBe("https://example.com/api");
    expect(dev.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });
});
