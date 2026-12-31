import { describe, expect, it } from "vitest";
import { DEFAULT_CHAT_SETTINGS } from "@workspace/chat-agent/settings";
import { changedChatSettings, toChatDraft, toChatSettings } from "./chat-draft.lib";

const draft = toChatDraft(DEFAULT_CHAT_SETTINGS);

describe("the Tallaby Chat settings form", () => {
  it("sends back what it was given, and an empty daily limit as the usual one", () => {
    expect(toChatSettings(draft)).toEqual(DEFAULT_CHAT_SETTINGS);
    expect(toChatSettings(toChatDraft({ ...DEFAULT_CHAT_SETTINGS, dailyCap: 40 }))?.dailyCap).toBe(40);
    expect(changedChatSettings(draft, toChatDraft(DEFAULT_CHAT_SETTINGS))).toBe(false);
  });

  it("holds back a number or a colour that isn't allowed", () => {
    for (const bad of [{ perVisitorDaily: "" }, { perVisitorDaily: "9" }, { perVisitorDaily: "101" }, { dailyCap: "0" }, { dailyCap: "1.5" }, { color: "red" }]) {
      expect(toChatSettings({ ...draft, ...bad }), JSON.stringify(bad)).toBeNull();
    }
  });
});
