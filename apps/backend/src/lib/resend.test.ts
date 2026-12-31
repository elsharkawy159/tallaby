import { createElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn(async (_mail: Record<string, unknown>, _options?: unknown) => ({ data: { id: "1" }, error: null })));
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));

import { EmailNotSent, sendEmail, withoutAddresses } from "./resend";

const mail = { decision: { action: "send", charge: false } as never, to: "a@example.test", subject: "Hi", content: createElement("p", null, "Hi") };
beforeEach(() => {
  vi.stubEnv("RESEND_API_KEY", "made-up");
  send.mockClear();
});

it("sends a small file with the email, and nothing extra without one", async () => {
  await sendEmail({ ...mail, attachments: [{ filename: "interview.ics", content: "مقابلة", contentType: "text/calendar" }] });
  await sendEmail(mail);
  const [[first], [second]] = send.mock.calls as unknown as [[{ attachments: { content: Buffer }[] }], [object]];
  expect(first.attachments).toEqual([{ filename: "interview.ics", contentType: "text/calendar", content: Buffer.from("مقابلة", "utf8") }]);
  expect(second).not.toHaveProperty("attachments");
});

it("tells a refusal from an answer that got lost: only then may the email be on its way", async () => {
  const fail = (error: object) => send.mockResolvedValueOnce({ data: null, error } as never);
  const attempt = () => sendEmail(mail).catch((error: unknown) => error);
  for (const [statusCode, certain] of [[422, true], [429, true], [409, false], [500, false], [null, false]] as const) {
    fail({ name: "x", message: "y", statusCode });
    expect((await attempt()) instanceof EmailNotSent, String(statusCode)).toBe(certain);
  }
});

it("takes every address out of the provider's words, and nothing else", () => {
  expect(withoutAddresses('Invalid `to` field: "Hoda <hoda.ali+shop@example.test>", b@example.test.')).toBe('Invalid `to` field: "Hoda <<address>>", <address>');
  expect(withoutAddresses("Too many requests")).toBe("Too many requests");
});
