import type { ChatTexts } from "@workspace/store-chat-ui";
import { describe, expect, it } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

describe("the chat's texts", () => {
  it("has every one in both languages", () => {
    const both: ChatTexts[] = [ar.storeChat, en.storeChat];
    const keys = (value: object, at = ""): string[] => Object.entries(value).flatMap(([key, text]) => (typeof text === "object" ? keys(text, `${at}${key}.`) : `${at}${key}`));
    expect(keys(both[1]!)).toEqual(keys(both[0]!));
  });
});
