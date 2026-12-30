import { describe, expect, it, vi } from "vitest";
import { fetchSupplierImage } from "./supplier-image.server";

const HOSTS = ["images.fake.test"];
const answer = (init: ResponseInit = { headers: { "content-type": "image/jpeg" } }, body: BodyInit = "jpeg") =>
  vi.fn(async () => new Response(body, init)) as unknown as typeof fetch;

describe("fetchSupplierImage", () => {
  it("fetches a photo from the supplier's own host, following no redirect", async () => {
    const fetchImpl = answer();
    expect(await fetchSupplierImage("https://images.fake.test/a.jpg", HOSTS, { fetchImpl })).toMatchObject({ ok: true, ext: "jpg" });
    expect(fetchImpl).toHaveBeenCalledWith("https://images.fake.test/a.jpg", expect.objectContaining({ redirect: "error" }));
  });

  it.each([
    "http://images.fake.test/a.jpg",
    "https://evil.test/a.jpg",
    "https://images.fake.test.evil.test/a.jpg",
    "https://user:pass@images.fake.test/a.jpg",
    "https://images.fake.test:8443/a.jpg",
    "https://169.254.169.254/latest",
    "not a url",
  ])("never calls %s", async (url) => {
    const fetchImpl = answer();
    expect((await fetchSupplierImage(url, HOSTS, { fetchImpl })).ok).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("takes only photos of a sensible size", async () => {
    const get = (fetchImpl: typeof fetch) => fetchSupplierImage("https://images.fake.test/a", HOSTS, { fetchImpl });
    expect((await get(answer({ headers: { "content-type": "image/svg+xml" } }))).ok).toBe(false);
    expect((await get(answer({ headers: { "content-type": "image/png" } }, new Uint8Array(2 * 1024 * 1024 + 1)))).ok).toBe(false);
    expect((await get(answer({ status: 404 }))).ok).toBe(false);
  });
});
