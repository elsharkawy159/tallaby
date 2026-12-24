import { describe, expect, it } from "vitest";
import { toSectionOpCandidate, type EditorAgentModelOp } from "./model-output";

const row = (fields: Partial<EditorAgentModelOp>) => ({ op: "set_block_settings", sectionId: "s-1", ...fields }) as EditorAgentModelOp;

describe("toSectionOpCandidate", () => {
  it("reads a block named in nodeId, and blockId first when both are there", () => {
    expect(toSectionOpCandidate(row({ nodeId: "slide-1", settingsJson: '{"heading":"x"}' }))).toEqual({ op: "set_block_settings", sectionId: "s-1", blockId: "slide-1", values: { heading: "x" } });
    expect(toSectionOpCandidate(row({ op: "remove_block", nodeId: "a", blockId: "b" }))).toEqual({ op: "remove_block", sectionId: "s-1", blockId: "b" });
    expect(toSectionOpCandidate(row({ op: "move_block", nodeId: "a", to: 2 }))).toEqual({ op: "move_block", sectionId: "s-1", blockId: "a", to: 2 });
  });
  it("keeps nodeId for element ops, with no block", () => {
    expect(toSectionOpCandidate(row({ op: "remove_node", nodeId: "n-1" }))).toEqual({ op: "remove_node", sectionId: "s-1", nodeId: "n-1" });
  });
});
