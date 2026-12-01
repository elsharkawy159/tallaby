import { createHmac } from "crypto";
import { describe, expect, it } from "vitest";
import { twilioSignature, verifyMetaSignature, verifyTwilioSignature } from "./signature.lib";

const SECRET = "app-secret";
const BODY = '{"object":"whatsapp_business_account","entry":[]}';
const header = (body: string | Buffer, secret = SECRET) => `sha256=${createHmac("sha256", secret).update(body).digest("hex")}`;

describe("verifyMetaSignature", () => {
  it("accepts the right signature on a string or bytes", () => {
    expect(verifyMetaSignature(BODY, header(BODY), SECRET)).toBe(true);
    expect(verifyMetaSignature(new TextEncoder().encode(BODY), header(BODY), SECRET)).toBe(true);
    expect(verifyMetaSignature(BODY, header(BODY).toUpperCase().replace("SHA256=", "sha256="), SECRET)).toBe(true);
  });

  it("checks the raw bytes, including non-ASCII", () => {
    const body = '{"text":"إيقاف"}';
    expect(verifyMetaSignature(Buffer.from(body, "utf8"), header(Buffer.from(body, "utf8")), SECRET)).toBe(true);
    expect(verifyMetaSignature(body + " ", header(body), SECRET)).toBe(false);
  });

  it("rejects a wrong secret or a changed body", () => {
    expect(verifyMetaSignature(BODY, header(BODY, "other"), SECRET)).toBe(false);
    expect(verifyMetaSignature(BODY.replace("[]", "[1]"), header(BODY), SECRET)).toBe(false);
  });

  it("rejects missing and malformed headers or secrets", () => {
    const good = header(BODY);
    for (const bad of [null, undefined, "", "sha256=", good.slice(7), `sha1=${good.slice(7)}`, `${good}00`, good.slice(0, -2), `sha256=${"z".repeat(64)}`]) {
      expect(verifyMetaSignature(BODY, bad, SECRET)).toBe(false);
    }
    expect(verifyMetaSignature(BODY, good, "")).toBe(false);
    expect(verifyMetaSignature(BODY, good, null)).toBe(false);
  });
});

describe("Twilio signature", () => {
  const EX = [["Digits", "1234"], ["To", "+18005551212"], ["From", "+14158675310"], ["Caller", "+14158675310"], ["CallSid", "CA1234567890ABCDE"]] as const;
  const URL = "https://example.com/myapp.php?foo=1&bar=2";
  const SIG = "L/OH5YylLD5NRKLltdqwSvS0BnU=";

  it("matches Twilio's documented example", () => {
    expect(twilioSignature(URL, EX, "12345")).toBe(SIG);
    expect(verifyTwilioSignature(URL, EX, SIG, "12345")).toBe(true);
  });

  it("rejects missing, wrong, re-ordered URL or other token", () => {
    expect(verifyTwilioSignature(URL, EX, null, "12345")).toBe(false);
    expect(verifyTwilioSignature(URL, EX, undefined, "12345")).toBe(false);
    expect(verifyTwilioSignature(URL, EX, SIG, "54321")).toBe(false);
    expect(verifyTwilioSignature(URL, EX, SIG, "")).toBe(false);
    expect(verifyTwilioSignature(URL, EX, SIG, null)).toBe(false);
    expect(verifyTwilioSignature("https://example.com/myapp.php?bar=2&foo=1", EX, SIG, "12345")).toBe(false);
    expect(verifyTwilioSignature(URL, EX, "not-base64!!", "12345")).toBe(false);
  });

  it("signs Arabic, '+' and spaces as decoded values", () => {
    const url = "https://api.tallaby.com/api/webhooks/twilio/whatsapp/status?m=0b6b7f7e-2a8c-4a3f-9f3e-1c2d3e4f5a6b";
    const params = [...new URLSearchParams("Body=%D8%A5%D9%8A%D9%82%D8%A7%D9%81+now&From=whatsapp%3A%2B201000000001")];
    const sig = createHmac("sha1", "tok").update(url + "Body" + "إيقاف now" + "From" + "whatsapp:+201000000001").digest("base64");
    expect(verifyTwilioSignature(url, params, sig, "tok")).toBe(true);
  });
});
