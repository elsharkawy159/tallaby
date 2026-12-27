import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { unstable_isUnrecognizedActionError } from "next/navigation";
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error";
import { redirect } from "@/i18n/navigation";
import { runRequest } from "./lost-request.lib";

describe("runRequest", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  const lost = async (error: unknown) => {
    const onLost = vi.fn();
    await runRequest(() => Promise.reject(error), onLost);
    return onLost.mock.calls;
  };

  it("hands over a request that never came back, with the reason", async () => {
    expect(await lost(new TypeError("Failed to fetch"))).toEqual([["connection"]]);
    expect(await lost(new TypeError("NetworkError when attempting to fetch resource."))).toEqual([["connection"]]);
    expect(await lost(new TypeError("Load failed"))).toEqual([["connection"]]);
    expect(await lost(new TypeError("Cannot read properties of undefined"))).toEqual([["failed"]]);
    expect(await lost(new Error("An error occurred in the Server Components render."))).toEqual([["failed"]]);
  });

  it("knows a page left open while a new version went live", async () => {
    const error = new UnrecognizedActionError('Server Action "x" was not found on the server.');
    expect(unstable_isUnrecognizedActionError(error)).toBe(true);
    expect(await lost(error)).toEqual([["updated"]]);
  });

  it("lets Next's own redirect through", async () => {
    const onLost = vi.fn();
    await expect(runRequest(async () => redirect({ href: "/login", locale: "ar" }), onLost)).rejects.toThrow("NEXT_REDIRECT");
    expect(onLost).not.toHaveBeenCalled();
  });

  it("leaves work that isn't a request alone", async () => {
    const onLost = vi.fn();
    expect(runRequest(() => {}, onLost)).toBeUndefined();
    await runRequest(async () => {}, onLost);
    expect(onLost).not.toHaveBeenCalled();
    expect(() => runRequest(() => { throw new Error("now"); }, onLost)).toThrow("now");
  });
});
