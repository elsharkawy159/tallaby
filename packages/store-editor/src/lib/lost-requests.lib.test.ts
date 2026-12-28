import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { redirect } from "next/navigation";
import type { EditorAdapter } from "../adapter.types";
import { answerLostRequests } from "./lost-requests.lib";

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const refused = { success: false, error: "generic" };

describe("answerLostRequests", () => {
  beforeEach(() => void vi.spyOn(console, "error").mockImplementation(() => {}));
  afterEach(() => vi.restoreAllMocks());

  it("answers a request that never came back like a refused one, in every group", async () => {
    const adapter = answerLostRequests({ publish: lost, forms: { list: lost }, pages: { remove: lost }, media: { list: lost } } as unknown as EditorAdapter);
    expect(await adapter.publish()).toEqual(refused);
    expect(await adapter.forms!.list()).toEqual(refused);
    expect(await adapter.pages!.remove("p")).toEqual(refused);
    expect(await adapter.media.list()).toEqual(refused);
  });

  it("changes nothing else: answers, arguments, what the host left out, and uploads that must throw", async () => {
    const saveDraft = vi.fn(async () => ({ success: true, data: { draftVersion: 2 } }));
    const capabilities = { pages: true };
    const agent = { turn: lost };
    const adapter = answerLostRequests({ capabilities, saveDraft, agent, media: { uploadFile: lost, uploadVideo: lost } } as unknown as EditorAdapter);
    expect(await adapter.saveDraft("p", {}, 1)).toEqual({ success: true, data: { draftVersion: 2 } });
    expect(saveDraft).toHaveBeenCalledWith("p", {}, 1);
    expect(adapter.capabilities).toBe(capabilities);
    expect(adapter.agent).toBe(agent);
    expect("forms" in adapter || "draftVersions" in adapter).toBe(false);
    await expect(adapter.media.uploadFile("path", {} as File)).rejects.toThrow("Failed to fetch");
    await expect(adapter.media.uploadVideo!({} as File, () => {})).rejects.toThrow("Failed to fetch");
  });

  it("lets Next's own redirect through", async () => {
    const adapter = answerLostRequests({ publish: async () => redirect("/login") } as unknown as EditorAdapter);
    await expect(adapter.publish()).rejects.toThrow("NEXT_REDIRECT");
  });
});
