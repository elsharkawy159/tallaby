import { noEmit } from "@workspace/agent/site";
import { describe, expect, it, vi } from "vitest";

const core = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock("./edit-with-ai-turn.server", () => ({ runEditWithAiSurface: core.run }));

const { editWithAiTurn } = await import("./edit-with-ai.server");

describe("editWithAiTurn", () => {
  it("runs the core with no events and returns its result", async () => {
    core.run.mockResolvedValue({ success: false, error: "notFound" });
    expect(await editWithAiTurn("store-1", { a: 1 } as never)).toEqual({ success: false, error: "notFound" });
    expect(core.run).toHaveBeenCalledWith("store-1", { a: 1 }, noEmit);
  });
});
