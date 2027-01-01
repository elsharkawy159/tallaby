import { fetchPublicHtml } from "@workspace/lib/agents/safe-fetch";
import type { ReadDeps } from "./reader.types";

const TIMEOUT_MS = 10_000;

/** Opens public addresses only: every redirect is checked again, and size and time are capped (safe-fetch). */
export const createGet =
  (userAgent: string): ReadDeps["get"] =>
  async (url, { maxBytes, json }) => {
    const { html, finalUrl, status } = await fetchPublicHtml(url, {
      maxBytes,
      timeoutMs: TIMEOUT_MS,
      maxRedirects: 3,
      headers: { "user-agent": userAgent, accept: json ? "application/json" : "text/html,application/xhtml+xml,application/xml;q=0.9", "accept-language": "ar,en;q=0.8" },
    });
    return { status, body: html, finalUrl };
  };
