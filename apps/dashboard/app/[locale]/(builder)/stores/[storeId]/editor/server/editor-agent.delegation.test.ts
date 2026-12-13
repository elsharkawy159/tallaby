import { noEmit } from "@workspace/agent/site";
import { describe, expect, it, vi } from "vitest";

const core = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("./editor-agent-turn.server", () => ({ runEditorAgentSurface: core.run }));

const { editorAgentTurn } = await import("./editor-agent.server");

describe("editorAgentTurn", () => {
  it("runs the core with no events and returns its result", async () => {
    core.run.mockResolvedValue({ success: false, error: "notFound" });
    expect(await editorAgentTurn("store-1", { a: 1 } as never)).toEqual({ success: false, error: "notFound" });
    expect(core.run).toHaveBeenCalledWith("store-1", { a: 1 }, noEmit);
  });
});
