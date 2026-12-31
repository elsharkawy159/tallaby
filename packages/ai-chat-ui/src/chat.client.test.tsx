import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ChatView } from "./chat.client";
import { createChatStore } from "./chat.store";
import type { AiChatMessage } from "./chat.types";
import type { ChatLabels } from "./labels.types";

const labels: ChatLabels = {
  messages: "L-messages", you: "L-you", assistant: "L-assistant", input: "L-input", placeholder: "L-placeholder", hintKeys: "L-keys",
  send: "L-send", stop: "L-stop", stopHint: "L-stop-hint", working: "L-working", stopped: "L-stopped", retry: "L-retry",
  suggestions: "L-suggestions", jumpToLatest: "L-latest", emptyTitle: "L-empty",
  step: (key) => `L-step-${key}`,
  error: (key) => `L-error-${key}`,
};

function chatWith(messages: AiChatMessage<string>[], pending = false) {
  const chat = createChatStore<string>({ transport: async () => {}, onResult: () => ({ text: "" }), maxMessage: 10, historyTurns: 4, maxHistoryText: 20 });
  chat.store.setState({ messages, pending });
  // Server rendering reads the initial state (useSyncExternalStore's server snapshot).
  chat.store.getInitialState = chat.store.getState;
  return chat;
}

const done = (id: string): AiChatMessage<string> => ({ id, role: "assistant", text: "Hi", status: "done", step: null, view: "card" });

describe("<ChatView>", () => {
  it("shows only the product's own texts, with no translation provider", () => {
    const html = renderToString(
      <ChatView store={chatWith([{ id: "u", role: "user", text: "hello" }, { id: "e", role: "error", error: "offline" }])} labels={labels} dir="rtl" />,
    );
    expect(html).toContain('dir="rtl"');
    for (const text of ["L-messages", "L-you", "L-error-offline", "L-placeholder", "L-send"]) expect(html).toContain(text);
  });

  it("draws the product's cards and footer under a finished reply, never under a stopped one", () => {
    const footer = (_: unknown, { newest }: { newest: boolean }) => <i>{newest ? "newest" : "older"}</i>;
    const stopped: AiChatMessage<string> = { id: "s", role: "assistant", text: "Cut", status: "stopped", step: null, view: "hidden-card" };
    const html = renderToString(<ChatView store={chatWith([done("a"), stopped, done("b")])} labels={labels} dir="ltr" renderExtra={(view) => <b>{view}</b>} renderFooter={footer} />);
    expect(html.match(/<i>/g)).toHaveLength(2);
    expect(html).toContain("<i>older</i>");
    expect(html).toContain("<i>newest</i>");
    expect(html).not.toContain("hidden-card");
  });
});

describe("createChatStore", () => {
  it("uses the product's limits, and asks for feedback only when told to", async () => {
    let sent: { message: string; history: unknown[] } | null = null;
    const chat = createChatStore<string>({
      maxMessage: 5, historyTurns: 1, maxHistoryText: 3,
      transport: async (input, handlers) => { sent = input; handlers.onResult("v"); },
      onResult: () => ({ text: "reply", messageId: "m1" }),
    });
    await chat.send("first message");
    await chat.send("next");
    expect(sent).toMatchObject({ message: "next", history: [{ role: "assistant", text: "rep" }] });
    expect(chat.store.getState().messages.every((m) => !("feedbackId" in m))).toBe(true);
  });
});
