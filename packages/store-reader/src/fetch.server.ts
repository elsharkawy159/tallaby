import { Agent } from "node:https";
import { fetchPublicHtml, type FetchTransport } from "@workspace/lib/agents/safe-fetch";
import type { ReadDeps } from "./reader.types";

const TIMEOUT_MS = 10_000;

/**
 * Opens public addresses only: every redirect is checked again, and size and time
 * are capped (safe-fetch). Two connections are used again and again: some servers
 * stop answering a reader that opens a new one for each page.
 */
export const createGet = (userAgent: string, transport: FetchTransport = {}): ReadDeps["get"] => {
  const agent = new Agent({ keepAlive: true, maxSockets: 2, timeout: 30_000 });
  return async (url, { maxBytes, json }) => {
    const { html, finalUrl, status } = await fetchPublicHtml(url, {
      maxBytes,
      timeoutMs: TIMEOUT_MS,
      maxRedirects: 3,
      agent,
      ...transport,
      headers: { "user-agent": userAgent, accept: json ? "application/json" : "text/html,application/xhtml+xml,application/xml;q=0.9", "accept-language": "ar,en;q=0.8" },
    });
    return { status, body: html, finalUrl };
  };
};
