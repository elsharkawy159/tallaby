import { afterEach, describe, expect, it, vi } from "vitest";

const image = vi.hoisted(() => vi.fn());
vi.mock("@workspace/lib/agents/server", () => ({ fetchPublicImage: image }));

const { instagramConfigured, instagramUsername, readInstagramPage } = await import("./business-discovery.server");

const ENV = { INSTAGRAM_BUSINESS_ACCOUNT_ID: "17841400000000000", INSTAGRAM_GRAPH_TOKEN: "secret-token" };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

afterEach(() => {
  vi.unstubAllGlobals();
  image.mockReset();
});

describe("instagramUsername", () => {
  it.each([
    ["instagram.com/noor.store", "noor.store"],
    ["https://www.instagram.com/Noor_Store/?igsh=abc", "noor_store"],
    ["https://instagram.com/@noor", "noor"],
    ["https://instagram.com/p/Cabc123/", null],
    ["https://instagram.com/", null],
    ["https://facebook.com/noor", null],
    ["https://instagram.com.evil.test/noor", null],
    ["https://instagram.com/noor){id}", null],
  ])("%s", (link, name) => expect(instagramUsername(link)).toBe(name));
});

describe("readInstagramPage", () => {
  it("asks nothing until Tallaby's account and token are set", async () => {
    const fetched = vi.fn();
    vi.stubGlobal("fetch", fetched);
    expect(instagramConfigured({})).toBe(false);
    await expect(readInstagramPage("noor", { INSTAGRAM_GRAPH_TOKEN: "x" })).resolves.toEqual({ ok: false, error: "unavailable" });
    expect(fetched).not.toHaveBeenCalled();
  });

  it("reads the name, bio, picture and posts from the Graph API, with the token only in a header", async () => {
    const fetched = vi.fn(async () => reply({ business_discovery: { username: "noor", name: "Noor", biography: "شموع\nيدوية", profile_picture_url: "https://scontent.cdninstagram.com/a.jpg", media: { data: [{ caption: "شمعة فانيليا" }, {}, { caption: "x".repeat(900) }] } } }));
    vi.stubGlobal("fetch", fetched);
    image.mockResolvedValue({ bytes: new Uint8Array([1]), mime: "image/jpeg", ext: "jpg" });
    const result = await readInstagramPage("noor", ENV);
    expect(result).toMatchObject({ ok: true, page: { name: "Noor", bio: "شموع يدوية", logo: { mime: "image/jpeg" } } });
    if (result.ok) expect(result.page.captions.map((caption) => caption.length)).toEqual([12, 200]);
    const [url, init] = fetched.mock.calls[0] as unknown as [URL, { headers: Record<string, string> }];
    expect(url.origin).toBe("https://graph.facebook.com");
    expect(String(url)).not.toContain("secret-token");
    expect(init.headers.authorization).toBe("Bearer secret-token");
  });

  it("goes on without the name and picture when Meta refuses those fields", async () => {
    const fetched = vi.fn().mockResolvedValueOnce(reply({ error: { code: 100 } }, 400)).mockResolvedValueOnce(reply({ business_discovery: { biography: "شموع" } }));
    vi.stubGlobal("fetch", fetched);
    await expect(readInstagramPage("noor", ENV)).resolves.toEqual({ ok: true, page: { username: "noor", name: null, bio: "شموع", captions: [], logo: null } });
    expect(String(fetched.mock.calls[1]![0])).not.toContain("profile_picture_url");
  });

  it("says a personal or missing account isn't found, and never fetches a picture from another host", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => reply({ error: { code: 110, error_subcode: 2207013 } }, 400)));
    await expect(readInstagramPage("noor", ENV)).resolves.toEqual({ ok: false, error: "notFound" });
    vi.stubGlobal("fetch", vi.fn(async () => reply({ business_discovery: { profile_picture_url: "https://evil.test/a.jpg" } })));
    await expect(readInstagramPage("noor", ENV)).resolves.toMatchObject({ ok: true, page: { logo: null } });
    expect(image).not.toHaveBeenCalled();
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("down"))));
    await expect(readInstagramPage("noor", ENV)).resolves.toEqual({ ok: false, error: "failed" });
  });
});
