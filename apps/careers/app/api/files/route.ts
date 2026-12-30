import { NextResponse, type NextRequest } from "next/server";
import { logServerError } from "@workspace/db/log";
import { MAX_FILE_MB } from "@workspace/lib/careers";
import { uploadFile } from "@workspace/lib/careers/server";
import { getClientIp } from "@workspace/lib/http/client-ip";
import { createSharedRateLimiter } from "@workspace/redis";

const uploads = createSharedRateLimiter({ name: "careers-upload-ip", limit: 60, windowMs: 60 * 60_000 });
/** The form around a file is small. */
const MAX_BODY = (MAX_FILE_MB + 1) * 1024 * 1024;

const answer = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** The body, or null once it is longer than allowed: the size a browser claims isn't proof. */
async function readBody(request: NextRequest): Promise<Uint8Array<ArrayBuffer> | null> {
  if (!request.body || Number(request.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const parts: Uint8Array[] = [];
  let size = 0;
  const reader = request.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const body = new Uint8Array(size);
  let at = 0;
  for (const part of parts) {
    body.set(part, at);
    at += part.byteLength;
  }
  return body;
}

/** In a header, not in the address: a CV is named after its person, and addresses are logged. */
function fileName(header: string | null): string {
  try {
    return decodeURIComponent((header ?? "").slice(0, 2000)).slice(0, 300);
  } catch {
    return "";
  }
}

/** One file of an application that isn't sent yet. The answer's secret is what later puts it on the application. */
export async function POST(request: NextRequest) {
  // Only from our own page, as server actions check for themselves.
  if (request.headers.get("sec-fetch-site") && request.headers.get("sec-fetch-site") !== "same-origin") return answer({ problem: "failed" }, 403);
  try {
    if (!(await uploads.consume(getClientIp(request.headers) ?? "unknown")).ok) return answer({ problem: "rate_limited" }, 429);
    const params = request.nextUrl.searchParams;
    const body = await readBody(request);
    if (!body) return answer({ problem: "too_big" }, 413);
    const result = await uploadFile(params.get("job") ?? "", params.get("question") ?? "", { name: fileName(request.headers.get("x-file-name")), bytes: body });
    return answer(result, "problem" in result ? 422 : 200);
  } catch (error) {
    logServerError("careers", "upload failed", {}, error);
    return answer({ problem: "failed" }, 500);
  }
}
