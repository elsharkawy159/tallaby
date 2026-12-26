import { NextResponse } from "next/server";
import { logServerError } from "@workspace/db/log";
import { verifyNamecomSignature } from "@workspace/lib/domains/webhook";
import { handleNamecomEvent } from "@workspace/lib/domains/webhook/server";

/**
 * name.com webhook notifications (ROADMAP.md F-133g). The URL signed by
 * name.com is the subscription URL (NAMECOM_WEBHOOK_URL, the exact address we
 * subscribed with), and the key is the account's earliest v4 token
 * (NAMECOM_WEBHOOK_KEY); both are server-only. Unsigned or stale requests get
 * 401 and change nothing. Answers 2xx once handled so name.com stops retrying.
 */
export async function POST(request: Request) {
  const key = process.env.NAMECOM_WEBHOOK_KEY;
  const url = process.env.NAMECOM_WEBHOOK_URL;
  if (!key || !url) return new NextResponse("Not configured", { status: 503 });

  const text = await request.text();
  if (text.length > 64_000) return new NextResponse("Too large", { status: 413 });
  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return new NextResponse("Bad JSON", { status: 400 });
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return new NextResponse("Bad payload", { status: 400 });

  if (!verifyNamecomSignature({ header: request.headers.get("x-namecom-signature"), url, payload, key })) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    const outcome = await handleNamecomEvent(payload as Record<string, unknown>);
    return NextResponse.json({ ok: true, outcome });
  } catch (error) {
    logServerError("integration", "name.com webhook failed", {}, error);
    // 500: name.com delivers again later.
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
