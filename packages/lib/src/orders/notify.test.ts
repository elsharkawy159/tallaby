import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { sendSalesInvitationEmail } from "./notify";

const ask = () => sendSalesInvitationEmail({ memberId: "m", invitationId: "i" });
const answer = (status: number) => vi.stubGlobal("fetch", async () => new Response("{}", { status }));

beforeEach(() => {
  vi.stubEnv("BACKEND_API_URL", "http://backend.test");
  vi.stubEnv("INTERNAL_API_SECRET", "made-up");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("says only what is known about an employee's invitation", async () => {
  for (const [status, outcome] of [[200, "sent"], [409, "sending"], [400, "not_sent"], [401, "not_sent"], [404, "not_sent"], [424, "not_sent"], [500, "unknown"], [502, "unknown"]] as const) {
    answer(status);
    expect(await ask(), String(status)).toBe(outcome);
  }
  vi.stubGlobal("fetch", async () => {
    throw new DOMException("too slow", "TimeoutError");
  });
  expect(await ask()).toBe("unknown");
  vi.stubEnv("BACKEND_API_URL", "");
  expect(await ask()).toBe("not_sent");
});
