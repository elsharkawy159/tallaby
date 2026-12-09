import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ sendNotification: vi.fn(), logServerError: vi.fn() }));

vi.mock("web-push", () => ({ default: { sendNotification: mocks.sendNotification } }));
vi.mock("@workspace/db/log", () => ({ logServerError: mocks.logServerError }));

const { sendWebPushes } = await import("./push.server");
const { PUSH_TTL_SECONDS, PUSH_URGENT_TTL_SECONDS } = await import("./push.lib");

const config = { publicKey: "pub", privateKey: "priv", subject: "mailto:a@b.co" };
const job = (overrides: Record<string, unknown> = {}) => ({
  id: "sub-1",
  endpoint: "https://fcm.googleapis.com/fcm/send/x",
  p256dh: "p",
  auth: "a",
  payload: { title: "t", body: "b", url: "/", tag: "x", lang: "en" as const, dir: "ltr" as const },
  urgent: false,
  ...overrides,
});
const httpError = (statusCode: number) => Object.assign(new Error(`HTTP ${statusCode}`), { statusCode });

/** Runs the send with fake timers, so the retry waits pass at once. */
async function send(jobs = [job()]) {
  const promise = sendWebPushes(config, jobs, "test");
  await vi.runAllTimersAsync();
  return promise;
}

describe("sendWebPushes", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries a 503 and counts the later success once", async () => {
    mocks.sendNotification.mockRejectedValueOnce(httpError(503)).mockResolvedValueOnce({ statusCode: 201 });
    const result = await send();
    expect(mocks.sendNotification).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ sent: 1, failed: 0, okIds: ["sub-1"], goneIds: [] });
  });

  it("retries 429 and network errors at most twice, then fails without throwing", async () => {
    mocks.sendNotification
      .mockRejectedValueOnce(httpError(429))
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockRejectedValueOnce(httpError(502));
    const result = await send();
    expect(mocks.sendNotification).toHaveBeenCalledTimes(3);
    expect(result).toEqual({ sent: 0, failed: 1, okIds: [], goneIds: [] });
    expect(mocks.logServerError).toHaveBeenCalledTimes(1);
  });

  it("marks a 410 gone with no retry", async () => {
    mocks.sendNotification.mockRejectedValueOnce(httpError(410));
    const result = await send();
    expect(mocks.sendNotification).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ sent: 0, failed: 0, okIds: [], goneIds: ["sub-1"] });
  });

  it("fails a 400 with no retry", async () => {
    mocks.sendNotification.mockRejectedValueOnce(httpError(400));
    const result = await send();
    expect(mocks.sendNotification).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ sent: 0, failed: 1, okIds: [], goneIds: [] });
  });

  it("uses the job's TTL and urgency, PUSH_TTL_SECONDS by default", async () => {
    mocks.sendNotification.mockResolvedValue({ statusCode: 201 });
    await send([job(), job({ id: "sub-2", urgent: true, ttl: PUSH_URGENT_TTL_SECONDS })]);
    const options = mocks.sendNotification.mock.calls.map((call) => call[2]);
    expect(options[0]).toMatchObject({ TTL: PUSH_TTL_SECONDS, urgency: "normal" });
    expect(options[1]).toMatchObject({ TTL: PUSH_URGENT_TTL_SECONDS, urgency: "high" });
  });
});
