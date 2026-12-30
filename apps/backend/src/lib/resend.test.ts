import { createElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";

const send = vi.hoisted(() => vi.fn(async (_mail: Record<string, unknown>, _options?: unknown) => ({ data: { id: "1" }, error: null })));
vi.mock("resend", () => ({ Resend: class { emails = { send }; } }));

import { sendEmail } from "./resend";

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
