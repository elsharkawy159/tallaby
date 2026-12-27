import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runGa4Report } from "./ga4.server";

/** Google accepts the connection and then never answers: only the caller's time limit ends the wait. */
const silentGoogle = (_url: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (signal?.aborted) return reject(signal.reason);
    signal?.addEventListener("abort", () => reject(signal.reason));
  });

describe("runGa4Report", () => {
  beforeEach(() => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    vi.stubEnv("GA4_PROPERTY_ID", "123");
    vi.stubEnv("GA4_SERVICE_ACCOUNT_EMAIL", "reports@example.test");
    vi.stubEnv("GA4_SERVICE_ACCOUNT_PRIVATE_KEY", privateKey.export({ type: "pkcs8", format: "pem" }).toString());
    vi.stubGlobal("fetch", vi.fn(silentGoogle));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("stops waiting by itself when Google doesn't answer", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => AbortSignal.abort(new DOMException("too slow", "TimeoutError")));
    await expect(runGa4Report({})).rejects.toThrow("too slow");
    expect(limit).toHaveBeenCalledWith(5_000);
  });

  it("keeps the caller's own limit", async () => {
    const limit = vi.spyOn(AbortSignal, "timeout");
    await expect(runGa4Report({}, AbortSignal.abort(new Error("the caller's limit")))).rejects.toThrow("the caller's limit");
    expect(limit).not.toHaveBeenCalled();
  });
});
