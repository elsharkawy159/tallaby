import { noEmit } from "@workspace/agent/site";
import { describe, expect, it, vi } from "vitest";

const core = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("./code-editor-ai-turn.server", () => ({ runCodeEditorAiSurface: core.run }));

const { codeEditorAiTurn } = await import("./code-editor-ai.server");

describe("codeEditorAiTurn", () => {
  it("runs the core with no events and returns its result", async () => {
    core.run.mockResolvedValue({ success: false, error: "notFound" });
    expect(await codeEditorAiTurn("store-1", { a: 1 })).toEqual({ success: false, error: "notFound" });
    expect(core.run).toHaveBeenCalledWith("store-1", { a: 1 }, noEmit);
  });
});
