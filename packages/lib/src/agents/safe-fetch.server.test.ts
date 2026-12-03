import { EventEmitter } from "node:events";
import type { IncomingMessage, RequestOptions } from "node:http";
import { Readable } from "node:stream";
import { brotliCompressSync, gzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { fetchPublicHtml, fetchPublicImage, fetchPublicJson, type FetchTransport, SafeFetchError } from "./safe-fetch.server";

/** The guarded downloads without a network: DNS and the request are replaced. */
const PUBLIC = [{ address: "93.184.215.14", family: 4 }];
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1]);

type Answer = { status?: number; headers?: Record<string, string>; body?: Buffer | string; hang?: boolean };

function fakeNet(answers: Answer[], dns: { address: string; family: number }[][] = []) {
  const net = { options: [] as RequestOptions[], connectedTo: [] as string[], lookups: [] as string[], transport: {} as FetchTransport };
  net.transport = {
    resolve: async (host) => {
      net.lookups.push(host);
      return dns.length > 1 ? dns.shift()! : (dns[0] ?? PUBLIC);
    },
    request: (options, onResponse) => {
      net.options.push(options);
      (options.lookup as unknown as (h: string, o: object, cb: (e: null, address: string) => void) => void)(String(options.hostname), {}, (_e, address) => net.connectedTo.push(address));
      const answer = answers.shift()!;
      const request = new EventEmitter();
      return {
        on: (event, listener) => request.on(event, listener),
        end: () => {
          if (answer.hang) return;
          const response = Readable.from(answer.body === undefined ? [] : [Buffer.from(answer.body)]) as unknown as IncomingMessage;
          response.statusCode = answer.status ?? 200;
          response.headers = answer.headers ?? {};
          setImmediate(() => onResponse(response));
        },
      };
    },
  };
  return net;
}
const codeOf = (work: Promise<unknown>) => work.then(() => null, (error: unknown) => (error instanceof SafeFetchError ? error.code : error));

describe("fetchPublicImage", () => {
  it("connects to the address it checked, whatever DNS says a moment later", async () => {
    const net = fakeNet([{ body: PNG }], [PUBLIC, [{ address: "127.0.0.1", family: 4 }]]);
    expect(await fetchPublicImage("https://cdn.example.com/a.png", net.transport)).toMatchObject({ mime: "image/png", ext: "png" });
    expect(net.lookups).toEqual(["cdn.example.com"]);
    expect(net.connectedTo).toEqual(["93.184.215.14"]);
    expect(net.options[0]).toMatchObject({ port: 443, servername: "cdn.example.com", rejectUnauthorized: true, agent: false });
  });

  it("goes to port 443 only, so a link can't look for open ports", async () => {
    for (const url of ["https://cdn.example.com:22/a.png", "https://cdn.example.com:8443/a.png", "http://cdn.example.com/a.png", "https://u:p@cdn.example.com/a.png"]) {
      const net = fakeNet([]);
      expect(await codeOf(fetchPublicImage(url, net.transport))).toBe("bad_url");
      expect([net.lookups, net.options]).toEqual([[], []]);
    }
  });

  it("checks every redirect again, its port and its address included", async () => {
    const hop = (location: string): Answer => ({ status: 302, headers: { location } });
    const good = fakeNet([hop("https://img.example.com/b.png"), { body: PNG }]);
    expect((await fetchPublicImage("https://cdn.example.com/a", good.transport)).ext).toBe("png");
    expect(good.lookups).toEqual(["cdn.example.com", "img.example.com"]);
    expect(await codeOf(fetchPublicImage("https://cdn.example.com/a", fakeNet([hop("https://cdn.example.com:6379/")]).transport))).toBe("bad_url");
    expect(await codeOf(fetchPublicImage("https://cdn.example.com/a", fakeNet([hop("http://cdn.example.com/")]).transport))).toBe("bad_url");
    expect(await codeOf(fetchPublicImage("https://cdn.example.com/a", fakeNet([hop("https://169.254.169.254/")]).transport))).toBe("private_address");
    const inside = fakeNet([hop("https://img.example.com/")], [PUBLIC, [{ address: "10.0.0.1", family: 4 }]]);
    expect(await codeOf(fetchPublicImage("https://cdn.example.com/a", inside.transport))).toBe("private_address");
    expect(inside.options).toHaveLength(1);
    expect(await codeOf(fetchPublicImage("https://cdn.example.com/a", fakeNet([hop("/1"), hop("/2"), hop("/3")]).transport))).toBe("http_error");
  });

  it("caps the size, also of what a small compressed answer becomes, and the time", async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(100_000)]);
    const load = (answer: Answer) => codeOf(fetchPublicImage("https://cdn.example.com/a", { ...fakeNet([answer]).transport, maxBytes: 50_000, timeoutMs: 60 }));
    expect(await load({ body: big })).toBe("too_large");
    expect(await load({ body: PNG, headers: { "content-length": "60000" } })).toBe("too_large");
    expect(await load({ body: gzipSync(big), headers: { "content-encoding": "gzip" } })).toBe("too_large");
    expect(await load({ body: gzipSync(PNG), headers: { "content-encoding": "gzip" } })).toBeNull();
    expect(await load({ body: "not gzip", headers: { "content-encoding": "gzip" } })).toBe("http_error");
    expect(await load({ body: "<html>" })).toBe("bad_body");
    expect(await load({ status: 404 })).toBe("http_error");
    expect(await load({ hang: true })).toBe("timeout");
  });
});

describe("fetchPublicHtml", () => {
  it("reads a pasted http page that moved to https, on the default ports", async () => {
    const net = fakeNet([{ status: 301, headers: { location: "https://shop.example.com/p" } }, { body: brotliCompressSync("<h1>منتج</h1>"), headers: { "content-encoding": "br" } }]);
    expect(await fetchPublicHtml("http://shop.example.com/p", { ...net.transport, headers: { "accept-language": "ar" } })).toEqual({ html: "<h1>منتج</h1>", finalUrl: "https://shop.example.com/p", status: 200 });
    expect(net.options.map(({ port }) => port)).toEqual([80, 443]);
    expect(net.options[0]!.headers).toMatchObject({ "accept-language": "ar", host: "shop.example.com" });
    expect(await codeOf(fetchPublicHtml("http://shop.example.com:8080/", fakeNet([]).transport))).toBe("bad_url");
  });

  it("gives the status of an error page, and what fits of a huge one", async () => {
    expect(await fetchPublicHtml("https://shop.example.com/", fakeNet([{ status: 503, body: "x" }]).transport)).toMatchObject({ status: 503, html: "" });
    const net = fakeNet([{ body: "x".repeat(500) }]);
    expect((await fetchPublicHtml("https://shop.example.com/", { ...net.transport, maxBytes: 100 })).status).toBe(200);
  });
});

describe("fetchPublicJson", () => {
  it("follows no redirect and wants JSON", async () => {
    expect(await fetchPublicJson("https://a.example.com/c", fakeNet([{ body: '{"a":1}' }]).transport)).toEqual({ a: 1 });
    expect(await codeOf(fetchPublicJson("https://a.example.com/c", fakeNet([{ status: 302, headers: { location: "https://b.example.com" } }]).transport))).toBe("http_error");
    expect(await codeOf(fetchPublicJson("https://a.example.com/c", fakeNet([{ body: "<html>" }]).transport))).toBe("bad_body");
  });
});
