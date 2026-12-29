import { afterEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";
import { getTwilioConfig } from "./config.server";
import {
  createTwilioContent,
  getTwilioApproval,
  getTwilioSenderStatus,
  maskPhonesInText,
  requestTwilioApproval,
  sendTwilioMessage,
} from "./twilio.server";

const SECRET = createHash("sha256").update("payload").digest("hex");
const ACCOUNT = `AC${"a".repeat(32)}`;
const TOKEN = "t".repeat(32);
const ENV = {
  TWILIO_ACCOUNT_SID: ACCOUNT,
  TWILIO_AUTH_TOKEN: TOKEN,
  TWILIO_WHATSAPP_FROM: "+201000000001",
  TWILIO_WEBHOOK_BASE_URL: "https://backend.example.com",
  WHATSAPP_PAYLOAD_SECRET: SECRET,
} as NodeJS.ProcessEnv;
const config = getTwilioConfig(ENV)!;
const KEY_SID = `SK${"b".repeat(32)}`;
const KEY_SECRET = "k".repeat(32);
const keyConfig = getTwilioConfig({ ...ENV, TWILIO_API_KEY_SID: KEY_SID, TWILIO_API_KEY_SECRET: KEY_SECRET })!;
const SM = `SM${"1".repeat(32)}`;
const HX = `HX${"2".repeat(32)}`;

afterEach(() => {
  vi.unstubAllGlobals();
});

function mockFetch(impl: (url: string, init: RequestInit) => Promise<Response> | Response) {
  const fn = vi.fn(async (url: string | URL, init?: RequestInit) => impl(String(url), init ?? {}));
  vi.stubGlobal("fetch", fn);
  return fn;
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const basic = (user: string, pass: string) => `Basic ${Buffer.from(`${user}:${pass}`).toString("base64")}`;

describe("sendTwilioMessage", () => {
  const form = new URLSearchParams({ To: "whatsapp:+201012345678", From: "whatsapp:+201000000001", Body: "hi" });

  it("posts the form with Basic auth and returns the sid", async () => {
    const fn = mockFetch(() => json({ sid: SM }, 201));
    expect(await sendTwilioMessage(config, form)).toEqual({ ok: true, sid: SM });
    const [url, init] = fn.mock.calls[0]!;
    expect(String(url)).toBe(`https://api.twilio.com/2010-04-01/Accounts/${ACCOUNT}/Messages.json`);
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(basic(ACCOUNT, TOKEN));
    expect(headers["Content-Type"]).toBe("application/x-www-form-urlencoded");
    expect(init?.body).toBe(form.toString());
  });

  it("uses the API key pair when set", async () => {
    const fn = mockFetch(() => json({ sid: SM }, 201));
    await sendTwilioMessage(keyConfig, form);
    const headers = fn.mock.calls[0]![1]?.headers as Record<string, string>;
    expect(headers.Authorization).toBe(basic(KEY_SID, KEY_SECRET));
  });

  it("maps a Twilio error body", async () => {
    mockFetch(() => json({ code: 21211, message: "Invalid 'To'", more_info: "https://www.twilio.com/docs/errors/21211", status: 400 }, 400));
    const result = await sendTwilioMessage(config, form);
    expect(result).toMatchObject({
      ok: false,
      error: { code: 21211, httpStatus: 400, network: null, title: "Invalid 'To'" },
    });
  });

  it("masks the phone number Twilio quotes in a 21211 error (final review)", async () => {
    mockFetch(() =>
      json(
        {
          code: 21211,
          message: "The 'To' number whatsapp:+201012345678 is not a valid phone number.",
          more_info: "https://www.twilio.com/docs/errors/21211",
          status: 400,
        },
        400
      )
    );
    const result = await sendTwilioMessage(config, form);
    expect(result).toMatchObject({
      ok: false,
      error: {
        code: 21211,
        title: "The 'To' number whatsapp:+20 10•••••678 is not a valid phone number.",
        detail: "https://www.twilio.com/docs/errors/21211",
      },
    });
    if (!result.ok) expect(`${result.error.title} ${result.error.detail}`).not.toMatch(/\d{8,}/);
  });

  it("falls back to http_<n> without a body", async () => {
    mockFetch(() => new Response("oops", { status: 502 }));
    const result = await sendTwilioMessage(config, form);
    expect(result).toMatchObject({ ok: false, error: { code: null, httpStatus: 502, title: "http_502" } });
  });

  it("treats a 2xx without a valid sid as unknown", async () => {
    mockFetch(() => json({ sid: "nope" }, 201));
    expect(await sendTwilioMessage(config, form)).toMatchObject({
      ok: false,
      error: { network: "after_send", title: "no_message_id" },
    });
  });

  it("tells before_send from after_send network errors", async () => {
    mockFetch(() => {
      throw Object.assign(new Error("dns"), { cause: { code: "ENOTFOUND" } });
    });
    expect(await sendTwilioMessage(config, form)).toMatchObject({ ok: false, error: { network: "before_send" } });
    mockFetch(() => {
      throw Object.assign(new Error("timeout"), { name: "AbortError" });
    });
    expect(await sendTwilioMessage(config, form)).toMatchObject({ ok: false, error: { network: "after_send" } });
  });
});

describe("maskPhonesInText", () => {
  it("masks every 8+ digit run, with or without + and whatsapp:", () => {
    expect(maskPhonesInText("To whatsapp:+201012345678 from +447700900123")).toBe(
      "To whatsapp:+20 10•••••678 from +447 ••••••123"
    );
    expect(maskPhonesInText("bad number 01012345678")).toBe("bad number •••••678");
  });
  it("leaves short numbers (error codes, URLs) alone", () => {
    expect(maskPhonesInText("Error 63016, see https://www.twilio.com/docs/errors/21211")).toBe(
      "Error 63016, see https://www.twilio.com/docs/errors/21211"
    );
  });
});

describe("Content API", () => {
  it("creates content and returns an HX sid", async () => {
    const fn = mockFetch(() => json({ sid: HX }, 201));
    const definition = { friendly_name: "x", language: "ar", variables: { "1": "a" }, types: {} } as never;
    expect(await createTwilioContent(config, definition)).toEqual({ ok: true, data: { sid: HX } });
    const [url, init] = fn.mock.calls[0]!;
    expect(String(url)).toBe("https://content.twilio.com/v1/Content");
    expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init?.body as string)).toEqual(definition);
  });

  it("rejects a malformed content sid", async () => {
    mockFetch(() => json({ sid: "HX123" }, 201));
    expect(await createTwilioContent(config, {} as never)).toMatchObject({ ok: false });
  });

  it("requests approval in the template's category", async () => {
    const fn = mockFetch(() => json({ status: "received" }, 201));
    expect(await requestTwilioApproval(config, HX, "order_confirm", "UTILITY")).toEqual({ ok: true, data: { status: "received" } });
    const [url, init] = fn.mock.calls[0]!;
    expect(String(url)).toBe(`https://content.twilio.com/v1/Content/${HX}/ApprovalRequests/whatsapp`);
    expect(JSON.parse(init?.body as string)).toEqual({ name: "order_confirm", category: "UTILITY" });
    await requestTwilioApproval(config, HX, "cart", "MARKETING");
    expect(JSON.parse(fn.mock.calls[1]![1]?.body as string)).toEqual({ name: "cart", category: "MARKETING" });
  });

  it("reads the approval state", async () => {
    const fn = mockFetch(() => json({ whatsapp: { status: "REJECTED", rejection_reason: "INVALID_FORMAT", category: "UTILITY" } }));
    expect(await getTwilioApproval(config, HX)).toEqual({
      ok: true,
      data: { status: "rejected", category: "UTILITY", rejectionReason: "INVALID_FORMAT" },
    });
    expect(String(fn.mock.calls[0]![0])).toBe(`https://content.twilio.com/v1/Content/${HX}/ApprovalRequests`);
  });

  it("does not call out for a bad content sid", async () => {
    const fn = mockFetch(() => json({}));
    expect(await getTwilioApproval(config, "../x")).toMatchObject({ ok: false });
    expect(fn).not.toHaveBeenCalled();
  });
});

describe("getTwilioSenderStatus", () => {
  it("picks the configured sender", async () => {
    const fn = mockFetch(() =>
      json({
        senders: [
          { sender_id: "whatsapp:+201000000009", status: "OFFLINE" },
          { sender_id: "whatsapp:+201000000001", status: "ONLINE" },
        ],
      })
    );
    expect(await getTwilioSenderStatus(config)).toBe("ONLINE");
    expect(String(fn.mock.calls[0]![0])).toBe(
      "https://messaging.twilio.com/v2/Channels/Senders?Channel=whatsapp&PageSize=50"
    );
  });

  it("is null on an error, a miss or a thrown fetch", async () => {
    mockFetch(() => json({ message: "boom" }, 500));
    expect(await getTwilioSenderStatus(config)).toBeNull();
    mockFetch(() => json({ senders: [] }));
    expect(await getTwilioSenderStatus(config)).toBeNull();
    mockFetch(() => {
      throw new Error("down");
    });
    expect(await getTwilioSenderStatus(config)).toBeNull();
  });
});
