import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/** A store's logo can be any link its seller saved: the server must never open one inside its own network. */
const h = vi.hoisted(() => ({ store: { displayName: "Noor", faviconUrl: null as string | null, logoUrl: null as string | null } }));
vi.mock("@/lib/store-app.server", () => ({ getRequestStoreBranding: async () => ({ store: h.store }) }));
vi.mock("next/og", () => ({ ImageResponse: class extends Response { constructor() { super("icon"); } } }));

const { GET } = await import("./route");
const icon = () => GET(new Request("https://noor.example/app-icon/192.png"), { params: Promise.resolve({ file: "192.png" }) });

describe("the store app's icon", () => {
  let server: Server;
  let base = "";
  const asked: string[] = [];

  beforeAll(async () => {
    server = createServer((req, res) => {
      asked.push(req.url!);
      res.writeHead(200, { "content-type": "image/png" }).end(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]));
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    base = `127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise((done) => server.close(done)));
  beforeEach(() => void (asked.length = 0));

  it("a logo link into our own network is never opened, and the icon still comes", async () => {
    h.store.faviconUrl = `http://${base}/admin`;
    h.store.logoUrl = `https://${base}/metadata`;
    const response = await icon();
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("icon");
    expect(asked).toEqual([]);
  });
});
