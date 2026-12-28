import { beforeEach, describe, expect, it, vi } from "vitest";

const logAiMessage = vi.hoisted(() => vi.fn());
vi.mock("@workspace/ai", () => ({ logAiMessage }));

import { turnText, withTurnLog, type LoggedTurn } from "./log-turn.server";

type View = { reply: string; messageId?: string };
type Result = { success: true; data: View } | { success: false; error: string };

const run = (result: Result, who: LoggedTurn = { sellerId: "s1", storeId: "st1", model: () => "m" }) => async (turn: LoggedTurn) => {
  Object.assign(turn, who);
  return result;
};
const input = { message: " bigger title " };
const text = (view: View) => view.reply;

beforeEach(() => {
  logAiMessage.mockReset().mockResolvedValue("row-1");
});

describe("withTurnLog", () => {
  it("logs the turn and returns the row's id with the view", async () => {
    const result = await withTurnLog("edit_with_ai", input, run({ success: true, data: { reply: "Done" } }), text);
    expect(result).toEqual({ success: true, data: { reply: "Done", messageId: "row-1" } });
    expect(logAiMessage).toHaveBeenCalledWith(expect.objectContaining({ sellerId: "s1", storeId: "st1", feature: "edit_with_ai", model: "m", request: "bigger title", response: "Done", status: "ok" }));
  });

  it("returns the answer unchanged when it wasn't logged", async () => {
    logAiMessage.mockResolvedValue(null);
    expect(await withTurnLog("f", input, run({ success: true, data: { reply: "Done" } }), text)).toEqual({ success: true, data: { reply: "Done" } });
  });

  it("logs an AI failure, and nothing for limits, Stop or an unchecked store", async () => {
    await withTurnLog("f", input, run({ success: false, error: "aiFailed" }), text);
    expect(logAiMessage).toHaveBeenCalledWith(expect.objectContaining({ status: "error", errorCode: "aiFailed", response: null }));
    logAiMessage.mockClear();
    await withTurnLog("f", input, run({ success: false, error: "stopped" }), text);
    await withTurnLog("f", input, run({ success: false, error: "aiNoCredits" }), text);
    await withTurnLog("f", input, run({ success: false, error: "generic" }, {}), text);
    expect(logAiMessage).not.toHaveBeenCalled();
  });
});

describe("turnText", () => {
  it("lists each change once under the reply", () => {
    expect(turnText("Done.", ["Title", "Title", "", "Color"])).toBe("Done.\n\n- Title\n- Color");
    expect(turnText("Done.", [])).toBe("Done.");
  });
});
