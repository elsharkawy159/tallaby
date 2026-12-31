import { afterEach, describe, expect, it, vi } from "vitest";
import { createChatStore } from "@workspace/ai-chat-ui";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import { chatTransport, toMessages, withTurnId, type ShownReply } from "./chat-client.lib";
import { chatText, replyText } from "./texts.lib";

const t = chatText("ar", ar.storeChat);
const chatWith = (...answers: { status?: number; body?: unknown }[]) => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => {
    const { status = 200, body = { kind: "saved", text: "أيوه" } } = answers.shift() ?? {};
    return new Response(status === 404 ? null : JSON.stringify(body), { status });
  });
  vi.stubGlobal("fetch", fetch);
  const chat = createChatStore<ShownReply>({ transport: chatTransport("ar"), onResult: (reply) => ({ text: replyText(reply, t, true) }), beforeTurn: async (turn) => withTurnId(turn), historyTurns: 0, maxHistoryText: 0, maxMessage: 1000 });
  return { chat, sent: (call = 0) => JSON.parse(fetch.mock.calls[call]![1].body as string) as Record<string, unknown> };
};
const last = (chat: ReturnType<typeof chatWith>["chat"]) => chat.store.getState().messages.at(-1);

afterEach(() => vi.unstubAllGlobals());

describe("the store chat in the browser", () => {
  it("sends only the message, its id and the language", async () => {
    const { chat, sent } = chatWith();
    await chat.send("عندكم شمعة؟");
    expect(sent()).toEqual({ turnId: expect.stringMatching(/^[0-9a-f-]{36}$/), locale: "ar", text: "عندكم شمعة؟" });
    expect(last(chat)).toMatchObject({ role: "assistant", status: "done", text: "أيوه" });
  });

  it("sends a tapped button by its id", async () => {
    const { chat, sent } = chatWith();
    await chat.send("بتغلفوا هدايا؟", { buttonId: "k1" });
    expect(sent()).toEqual({ turnId: expect.any(String), locale: "ar", buttonId: "k1" });
  });

  it("tries a failed message again with the same id, so it is never counted twice", async () => {
    const { chat, sent } = chatWith({ status: 500, body: { kind: "failed" } }, {});
    await chat.send("سؤال");
    expect(last(chat)).toMatchObject({ role: "error", error: "failed" });
    chat.retry();
    await vi.waitFor(() => expect(last(chat)).toMatchObject({ role: "assistant", status: "done" }));
    expect(sent(1).turnId).toBe(sent(0).turnId);
    await chat.send("تاني");
    expect(sent(2).turnId).not.toBe(sent(0).turnId);
  });

  it("says why there is no answer", async () => {
    const { chat } = chatWith({ status: 429, body: { kind: "later" } }, { status: 404 }, { body: { kind: "closed" } });
    await chat.send("1");
    expect(last(chat)).toMatchObject({ error: "later" });
    await chat.send("2");
    expect(last(chat)).toMatchObject({ error: "off" });
    await chat.send("3");
    expect(last(chat)).toMatchObject({ text: ar.storeChat.closed });
  });

  it("shows a saved chat again", () => {
    const messages = toMessages(
      [
        { turnId: "a", question: "السلام عليكم", reply: { kind: "ready", code: "greeting" } },
        { turnId: "b", question: "؟", reply: { kind: "failed" } },
      ],
      (reply) => replyText(reply, t, true),
    );
    expect(messages).toMatchObject([{ role: "user" }, { role: "assistant", text: ar.storeChat.ready.greeting, status: "done" }, { role: "user" }, { role: "error", error: "failed" }]);
  });

  it("has every text in both languages, and never offers contact details the seller hid", () => {
    const keys = (value: object, at = ""): string[] => Object.entries(value).flatMap(([key, text]) => (typeof text === "object" ? keys(text, `${at}${key}.`) : `${at}${key}`));
    expect(keys(en.storeChat)).toEqual(keys(ar.storeChat));
    for (const code of ["contact", "human"] as const) expect(replyText({ kind: "ready", code }, t, false)).toBe(ar.storeChat.ready.noContact);
  });
});
