import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

const MAX_BODY = 2_000;

/**
 * GET one cron route and wait for its answer. `node:http` rather than `fetch`,
 * which gives up on its own after 5 minutes of silence, the time some routes
 * are allowed. Rejects on anything but 2xx, and on `signal`.
 */
export function callCron(url: string, secret: string, signal: AbortSignal): Promise<{ status: number; body: string }> {
  return new Promise((resolve, reject) => {
    const send = url.startsWith("https:") ? httpsRequest : httpRequest;
    const request = send(url, { method: "GET", headers: { authorization: `Bearer ${secret}` }, signal }, (response) => {
      let body = "";
      response.setEncoding("utf8");
      response.on("data", (chunk: string) => {
        if (body.length < MAX_BODY) body += chunk;
      });
      response.on("error", reject);
      response.on("end", () => {
        const status = response.statusCode ?? 0;
        // The routes answer counts only, so a failure's body is safe to show.
        if (status < 200 || status >= 300) reject(new Error(`answered ${status}: ${body.slice(0, 200)}`));
        else resolve({ status, body: body.slice(0, MAX_BODY) });
      });
    });
    request.on("error", reject);
    request.end();
  });
}
