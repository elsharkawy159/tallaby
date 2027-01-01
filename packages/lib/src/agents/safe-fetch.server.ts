/**
 * Fetch a URL chosen by a third party without letting it reach Tallaby's own
 * network (SSRF guard). Used for CIMD client documents (F-29b), product image
 * imports (F-29f) and product pages a seller pastes. Every resolved address
 * must be public and the connection goes to the address that was checked, so a
 * DNS answer that changes in between changes nothing. Default ports only (443;
 * 80 for a pasted http page), every redirect checked again, size and time
 * capped. `fetch` can't pin an address without another dependency, hence
 * node:http(s).
 */
import { lookup } from "node:dns/promises";
import { request as httpRequest, type Agent, type IncomingMessage, type RequestOptions } from "node:http";
import { request as httpsRequest } from "node:https";
import { isIP } from "node:net";
import { pipeline, type Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { isPublicIp } from "./ip.lib";

export class SafeFetchError extends Error {
  constructor(readonly code: "bad_url" | "private_address" | "http_error" | "too_large" | "timeout" | "bad_body") {
    super(code);
    this.name = "SafeFetchError";
  }
}

export type ResolvedAddress = { address: string; family: number };
export type HostLookup = (hostname: string) => Promise<ResolvedAddress[]>;

const dnsLookup: HostLookup = (hostname) => lookup(hostname, { all: true, verbatim: true });

/**
 * The addresses of a host, all of them public, or SafeFetchError. Connect to one
 * of them with `pinnedOptions`: a second lookup could answer something else.
 */
export async function resolvePublicHost(hostname: string, resolve: HostLookup = dnsLookup): Promise<ResolvedAddress[]> {
  const host = hostname.replace(/^\[|\]$/g, "");
  const ipFamily = isIP(host);
  if (ipFamily) {
    if (!isPublicIp(host)) throw new SafeFetchError("private_address");
    return [{ address: host, family: ipFamily }];
  }
  const lower = host.toLowerCase().replace(/\.$/, "");
  if (lower === "localhost" || lower.endsWith(".localhost") || lower.endsWith(".internal") || lower.endsWith(".local")) {
    throw new SafeFetchError("private_address");
  }
  let addresses: ResolvedAddress[];
  try {
    addresses = await resolve(host);
  } catch {
    throw new SafeFetchError("bad_url");
  }
  if (addresses.length === 0 || addresses.some((a) => !isPublicIp(a.address))) {
    throw new SafeFetchError("private_address");
  }
  return addresses;
}

/** IPv4 first: the server may have no IPv6 route. */
export const preferredAddress = (addresses: readonly ResolvedAddress[]): ResolvedAddress => addresses.find((a) => a.family === 4) ?? addresses[0]!;

/** Request options that can only connect to `address`, on a connection of their own (no pool, no proxy). */
export function pinnedOptions({ address, family }: ResolvedAddress): RequestOptions {
  return {
    lookup: ((_hostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
      if (options?.all) callback(null, [{ address, family }]);
      else callback(null, address, family);
    }) as RequestOptions["lookup"],
    autoSelectFamily: false,
    agent: false,
    maxHeaderSize: 16 * 1024,
  } as RequestOptions;
}

type HttpRequest = (options: RequestOptions, onResponse: (response: IncomingMessage) => void) => { on: (event: "error", listener: (error: Error) => void) => unknown; end: () => unknown };

/** The parts tests replace: DNS and the request. */
export type FetchTransport = {
  resolve?: HostLookup;
  request?: HttpRequest;
  /** Keeps connections open between pages of one https site. Each was opened to a checked address, so using it again is as safe. */
  agent?: Agent;
};

type GetOptions = {
  protocols: readonly ("https:" | "http:")[];
  headers: Record<string, string>;
  maxBytes: number;
  timeoutMs: number;
  maxRedirects: number;
  /** Over `maxBytes`: keep what fits instead of failing. */
  truncate?: boolean;
};

function openGet(url: URL, address: ResolvedAddress, headers: Record<string, string>, signal: AbortSignal, { request, agent }: FetchTransport): Promise<IncomingMessage> {
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const secure = url.protocol === "https:";
  const send = request ?? ((secure ? httpsRequest : httpRequest) as unknown as HttpRequest);
  return new Promise((resolve, reject) => {
    const req = send(
      {
        protocol: url.protocol,
        hostname: host,
        port: secure ? 443 : 80,
        method: "GET",
        path: `${url.pathname}${url.search}`,
        headers: { ...headers, host: url.host, "accept-encoding": "gzip, deflate, br" },
        signal,
        ...pinnedOptions(address),
        ...(secure && agent ? { agent } : {}),
        ...(secure ? { rejectUnauthorized: true, ...(isIP(host) ? {} : { servername: host }) } : {}),
      } as RequestOptions,
      resolve,
    );
    req.on("error", reject);
    req.end();
  });
}

function decoded(response: IncomingMessage): Readable {
  const encoding = String(response.headers["content-encoding"] ?? "").trim().toLowerCase();
  const decoder = encoding === "gzip" || encoding === "x-gzip" ? createGunzip() : encoding === "deflate" ? createInflate() : encoding === "br" ? createBrotliDecompress() : null;
  // The decoder's own error reaches the reader below.
  return decoder ? pipeline(response, decoder, () => undefined) : response;
}

/** One guarded GET, redirects included. `bytes` is empty unless the answer was 2xx. */
async function guardedGet(rawUrl: string, options: GetOptions, transport: FetchTransport): Promise<{ status: number; bytes: Buffer; finalUrl: string }> {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new SafeFetchError("bad_url");
  }

  const controller = new AbortController();
  let stop = () => undefined as void;
  const timedOut = new Promise<never>((_, reject) => {
    stop = () => reject(new SafeFetchError("timeout"));
  });
  timedOut.catch(() => undefined);
  const timer = setTimeout(() => {
    stop();
    controller.abort();
  }, options.timeoutMs);
  // DNS can't be aborted, so everything races the clock.
  const inTime = <T,>(work: Promise<T>) => Promise.race([work, timedOut]);

  const run = async () => {
    for (let hop = 0; ; hop++) {
      // A port of its own would let a link knock on any service of a public host.
      if (!(options.protocols as readonly string[]).includes(url.protocol) || url.username || url.password || url.port !== "") throw new SafeFetchError("bad_url");
      const address = preferredAddress(await inTime(resolvePublicHost(url.hostname, transport.resolve)));
      const response = await inTime(openGet(url, address, options.headers, controller.signal, transport));
      // Aborting or closing early must not become an uncaught error.
      response.on("error", () => undefined);
      const status = response.statusCode ?? 0;
      const { location } = response.headers;
      if (status >= 300 && status < 400 && location && hop < options.maxRedirects) {
        response.destroy();
        try {
          url = new URL(location, url);
        } catch {
          throw new SafeFetchError("bad_url");
        }
        continue;
      }
      if (status < 200 || status >= 300) {
        response.destroy();
        return { status, bytes: Buffer.alloc(0), finalUrl: url.toString() };
      }
      if (Number(response.headers["content-length"] ?? "0") > options.maxBytes) {
        response.destroy();
        throw new SafeFetchError("too_large");
      }
      const chunks: Buffer[] = [];
      let total = 0;
      const body = decoded(response);
      body.on("error", () => undefined);
      const read = async () => {
        for await (const chunk of body) {
          total += (chunk as Buffer).byteLength;
          if (total > options.maxBytes) {
            if (options.truncate) break;
            throw new SafeFetchError("too_large");
          }
          chunks.push(chunk as Buffer);
        }
      };
      try {
        await inTime(read());
      } finally {
        response.destroy();
        body.destroy();
      }
      return { status, bytes: Buffer.concat(chunks), finalUrl: url.toString() };
    }
  };

  try {
    return await run();
  } catch (error) {
    if (error instanceof SafeFetchError) throw error;
    throw new SafeFetchError("http_error");
  } finally {
    clearTimeout(timer);
    controller.abort();
  }
}

export type PublicImage = { bytes: Uint8Array; mime: "image/jpeg" | "image/png" | "image/webp"; ext: "jpg" | "png" | "webp" };

/** JPEG, PNG or WebP from the first bytes (the server's Content-Type is not trusted). */
export function sniffImage(bytes: Uint8Array): Pick<PublicImage, "mime" | "ext"> | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { mime: "image/png", ext: "png" };
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return { mime: "image/webp", ext: "webp" };
  return null;
}

/**
 * Downloads a product photo an assistant or an API key pointed to (F-29f): https
 * on port 443, up to `maxRedirects` redirects, and the body must really be a
 * JPEG, PNG or WebP.
 */
export async function fetchPublicImage(
  rawUrl: string,
  { maxBytes = 5 * 1024 * 1024, timeoutMs = 10_000, maxRedirects = 2, ...transport }: { maxBytes?: number; timeoutMs?: number; maxRedirects?: number } & FetchTransport = {},
): Promise<PublicImage> {
  const headers = { accept: "image/jpeg,image/png,image/webp,image/*;q=0.8", "user-agent": "TallabyMCP/1.0 (+https://tallaby.com)" };
  const { status, bytes } = await guardedGet(rawUrl, { protocols: ["https:"], headers, maxBytes, timeoutMs, maxRedirects }, transport);
  if (status !== 200) throw new SafeFetchError("http_error");
  const kind = sniffImage(bytes);
  if (!kind) throw new SafeFetchError("bad_body");
  return { bytes: new Uint8Array(bytes), ...kind };
}

/**
 * Downloads a product page a seller pasted (Add product › From a link). Same
 * guard, but http works too (port 80; sellers paste old shop links that
 * redirect to https), and the page is returned as text with the URL it finally
 * came from. Without the caps one slow or huge page held a dashboard request
 * open and froze the server while it was parsed (2026-11-30).
 */
export async function fetchPublicHtml(
  rawUrl: string,
  {
    maxBytes = 4 * 1024 * 1024,
    timeoutMs = 15_000,
    maxRedirects = 5,
    headers = {},
    ...transport
  }: { maxBytes?: number; timeoutMs?: number; maxRedirects?: number; headers?: Record<string, string> } & FetchTransport = {},
): Promise<{ html: string; finalUrl: string; status: number }> {
  // Over the cap, keep what fits: the title, meta tags and JSON-LD sit near the top.
  const page = await guardedGet(rawUrl, { protocols: ["https:", "http:"], headers, maxBytes, timeoutMs, maxRedirects, truncate: true }, transport);
  return { html: page.bytes.toString("utf8"), finalUrl: page.finalUrl, status: page.status };
}

export async function fetchPublicJson(
  rawUrl: string,
  { maxBytes = 16 * 1024, timeoutMs = 5000, ...transport }: { maxBytes?: number; timeoutMs?: number } & FetchTransport = {},
): Promise<unknown> {
  const { status, bytes } = await guardedGet(rawUrl, { protocols: ["https:"], headers: { accept: "application/json" }, maxBytes, timeoutMs, maxRedirects: 0 }, transport);
  if (status !== 200) throw new SafeFetchError("http_error");
  try {
    return JSON.parse(bytes.toString("utf8"));
  } catch {
    throw new SafeFetchError("bad_body");
  }
}
