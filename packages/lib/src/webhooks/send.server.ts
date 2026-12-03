/**
 * Posting to an address a seller chose, without letting it reach Tallaby's own
 * network (SSRF; ROADMAP.md F-17c). https on port 443 only, no credentials in
 * the URL, every resolved address public, and the connection goes to the
 * address that was checked, so a DNS answer that changes between the check and
 * the connection changes nothing. Redirects are never followed, the whole
 * request has 10 seconds, and at most 1 KB of the answer is read.
 *
 * `fetch` can't pin an address without another dependency, hence node:https.
 */
import { request as httpsRequest, type RequestOptions } from "node:https";
import type { ClientRequest, IncomingMessage } from "node:http";
import { isIP } from "node:net";
import { type HostLookup, resolvePublicHost, type ResolvedAddress, SafeFetchError } from "../agents/safe-fetch.server";
import {
  WEBHOOK_RESPONSE_MAX_BYTES,
  WEBHOOK_TIMEOUT_MS,
  WEBHOOK_URL_MAX,
  type WebhookSendErrorCode,
  type WebhookUrlProblem,
} from "./webhooks.lib";

/** The parts tests replace: DNS and the TLS request. */
export type WebhookTransport = {
  resolve?: HostLookup;
  request?: (options: RequestOptions, onResponse: (response: IncomingMessage) => void) => ClientRequest;
  timeoutMs?: number;
};

export type WebhookSendResult = {
  ok: boolean;
  status: number | null;
  /** First 1 KB of the answer, as text. */
  body: string | null;
  error: WebhookSendErrorCode | null;
  durationMs: number;
};

/** The URL's own rules, before DNS. The WHATWG parser turns decimal, octal and hex hosts into the IP they mean. */
export function parseWebhookUrl(raw: string): { ok: true; url: URL } | { ok: false; problem: WebhookUrlProblem } {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return { ok: false, problem: "invalid" };
  }
  if (url.protocol !== "https:") return { ok: false, problem: url.protocol === "http:" ? "https_only" : "invalid" };
  if (url.username || url.password) return { ok: false, problem: "credentials" };
  if (url.port !== "") return { ok: false, problem: "port" };
  if (url.href.length > WEBHOOK_URL_MAX || url.hostname.endsWith(".")) return { ok: false, problem: "invalid" };
  const host = url.hostname.replace(/^\[|\]$/g, "");
  // A single-label name ("backend", "db") only means something inside a private network.
  if (!isIP(host) && !host.includes(".")) return { ok: false, problem: "private_address" };
  url.hash = "";
  return { ok: true, url };
}

async function resolveWebhookHost(
  url: URL,
  resolve?: HostLookup,
): Promise<{ ok: true; address: ResolvedAddress } | { ok: false; problem: WebhookUrlProblem }> {
  try {
    const addresses = await resolvePublicHost(url.hostname, resolve);
    // IPv4 first: the server may have no IPv6 route.
    return { ok: true, address: addresses.find((a) => a.family === 4) ?? addresses[0]! };
  } catch (error) {
    return { ok: false, problem: error instanceof SafeFetchError && error.code === "private_address" ? "private_address" : "not_found" };
  }
}

function withDeadline<T>(work: Promise<T>, ms: number): Promise<T | "timeout"> {
  let timer: NodeJS.Timeout;
  const deadline = new Promise<"timeout">((done) => {
    timer = setTimeout(() => done("timeout"), ms);
  });
  return Promise.race([work, deadline]).finally(() => clearTimeout(timer));
}

/** The check on save: the URL's rules and where it points right now. Returns the normalized URL. */
export async function checkWebhookUrl(
  raw: string,
  { resolve, timeoutMs = WEBHOOK_TIMEOUT_MS }: WebhookTransport = {},
): Promise<{ ok: true; url: string } | { ok: false; problem: WebhookUrlProblem }> {
  const parsed = parseWebhookUrl(raw);
  if (!parsed.ok) return parsed;
  const resolved = await withDeadline(resolveWebhookHost(parsed.url, resolve), timeoutMs);
  if (resolved === "timeout") return { ok: false, problem: "not_found" };
  return resolved.ok ? { ok: true, url: parsed.url.href } : resolved;
}

const CERTIFICATE_ERROR = /^(CERT_|ERR_TLS_|UNABLE_TO_|SELF_SIGNED_|DEPTH_ZERO_|HOSTNAME_MISMATCH)/;

/** Printable text only: Postgres refuses NUL, and nobody needs control characters. */
function cleanText(chunks: Buffer[]): string {
  const text = Buffer.concat(chunks).subarray(0, WEBHOOK_RESPONSE_MAX_BYTES).toString("utf8");
  // eslint-disable-next-line no-control-regex
  return text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").slice(0, WEBHOOK_RESPONSE_MAX_BYTES);
}

/** One POST. Never throws. */
export async function postWebhook(
  rawUrl: string,
  { headers, body }: { headers: Record<string, string>; body: string },
  { resolve, request = httpsRequest, timeoutMs = WEBHOOK_TIMEOUT_MS }: WebhookTransport = {},
): Promise<WebhookSendResult> {
  const started = Date.now();
  const failed = (error: WebhookSendErrorCode, status: number | null = null, text: string | null = null): WebhookSendResult => ({
    ok: false,
    status,
    body: text,
    error,
    durationMs: Date.now() - started,
  });

  const parsed = parseWebhookUrl(rawUrl);
  if (!parsed.ok) return failed(parsed.problem);
  const { url } = parsed;
  const resolved = await withDeadline(resolveWebhookHost(url, resolve), timeoutMs);
  if (resolved === "timeout") return failed("timeout");
  if (!resolved.ok) return failed(resolved.problem);
  const { address, family } = resolved.address;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  const payload = Buffer.from(body, "utf8");

  return new Promise<WebhookSendResult>((done) => {
    let settled = false;
    let answered: { status: number; chunks: Buffer[] } | null = null;
    const finish = (result: WebhookSendResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done(result);
      req.destroy();
    };
    /** The status decides; the body is only for the seller to read. */
    const finishAnswered = ({ status, chunks }: { status: number; chunks: Buffer[] }) => {
      const text = cleanText(chunks);
      if (status >= 200 && status < 300) finish({ ok: true, status, body: text, error: null, durationMs: Date.now() - started });
      else finish(failed(status >= 300 && status < 400 ? "redirect" : "http_error", status, text));
    };

    const req = request(
      {
        protocol: "https:",
        hostname: host,
        port: 443,
        method: "POST",
        path: `${url.pathname}${url.search}`,
        headers: { ...headers, host: url.host, "content-length": String(payload.byteLength) },
        // The checked address and no other, whatever DNS says now.
        lookup: ((_hostname: string, options: { all?: boolean }, callback: (...args: unknown[]) => void) => {
          if (options?.all) callback(null, [{ address, family }]);
          else callback(null, address, family);
        }) as RequestOptions["lookup"],
        autoSelectFamily: false,
        ...(isIP(host) ? {} : { servername: host }),
        rejectUnauthorized: true,
        // A connection of its own: never a pooled one, never a proxy.
        agent: false,
        maxHeaderSize: 16 * 1024,
      } as RequestOptions,
      (response) => {
        answered = { status: response.statusCode ?? 0, chunks: [] };
        const current = answered;
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          current.chunks.push(chunk);
          size += chunk.byteLength;
          if (size >= WEBHOOK_RESPONSE_MAX_BYTES) finishAnswered(current);
        });
        response.on("end", () => finishAnswered(current));
        response.on("error", () => finishAnswered(current));
        response.on("close", () => finishAnswered(current));
      },
    );
    const timer = setTimeout(
      () => (answered ? finishAnswered(answered) : finish(failed("timeout"))),
      Math.max(1, timeoutMs - (Date.now() - started)),
    );
    req.on("error", (error: NodeJS.ErrnoException) => {
      if (answered) return finishAnswered(answered);
      finish(failed(CERTIFICATE_ERROR.test(error.code ?? "") ? "certificate" : "connection_failed"));
    });
    req.end(payload);
  });
}
