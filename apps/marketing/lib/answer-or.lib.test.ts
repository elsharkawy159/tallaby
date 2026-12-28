import { redirect } from "next/navigation";
import { describe, expect, it, vi } from "vitest";
import { answerOr } from "./answer-or.lib";

describe("answerOr", () => {
  it("gives the answer, or the given one when the request never came back", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await answerOr(Promise.resolve({ ok: true }), { ok: false })).toEqual({ ok: true });
    expect(await answerOr(Promise.reject(new TypeError("Failed to fetch")), { ok: false })).toEqual({ ok: false });
  });

  it("lets Next's own redirect through", async () => {
    await expect(answerOr((async () => redirect("/login"))(), null)).rejects.toThrow("NEXT_REDIRECT");
  });
});
