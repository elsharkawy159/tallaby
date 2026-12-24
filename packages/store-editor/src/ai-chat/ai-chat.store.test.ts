import { describe, expect, it, vi } from "vitest";
import type { AiStreamHandlers } from "../lib/ai-stream.lib";
import { createAiChatStore, restoreAiChat } from "./ai-chat.store";
import type { AiChatConfig, AiChatTurnInput } from "./ai-chat.types";

type View = { reply: string; marker?: object };

/** A transport the test drives by hand: each call is kept with its handlers, signal and a way to end it. */
function manualTransport() {
  const calls: { input: AiChatTurnInput; handlers: AiStreamHandlers<View>; signal: AbortSignal; end: () => void }[] = [];
  const transport = vi.fn(
    (input: AiChatTurnInput, handlers: AiStreamHandlers<View>, signal: AbortSignal) =>
      new Promise<void>((resolve) => {
        calls.push({ input, handlers, signal, end: resolve });
      }),
  );
  return { transport, calls };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

let n = 0;
function setup(over: Partial<AiChatConfig<View>> = {}) {
  const { transport, calls } = manualTransport();
  const onResult = vi.fn((view: View) => ({ text: view.reply, undoMarker: view.marker, creditsUsed: 1, suggestions: ["more"] }));
  const chat = createAiChatStore<View>({ transport, onResult, makeId: () => `id${++n}`, ...over });
  return { chat, transport, calls, onResult, state: () => chat.store.getState() };
}

describe("createAiChatStore", () => {
  it("builds the streamed text from deltas and shows the step", async () => {
    const { chat, calls, state } = setup();
    void chat.send("make it bigger");
    await tick();
    const call = calls[0]!;
    call.handlers.onStep("writing");
    call.handlers.onDelta("Hel");
    call.handlers.onDelta("lo");
    const last = state().messages.at(-1)!;
    expect(last).toMatchObject({ role: "assistant", status: "streaming", text: "Hello", step: "writing" });
    expect(state().pending).toBe(true);
    expect(state().messages[0]).toMatchObject({ role: "user", text: "make it bigger" });
  });

  it("clears the streamed text on a fix step and ignores unknown steps", async () => {
    const { chat, calls, state } = setup();
    void chat.send("x");
    await tick();
    calls[0]!.handlers.onStep("writing");
    calls[0]!.handlers.onDelta("first try");
    calls[0]!.handlers.onStep("fixing");
    expect(state().messages.at(-1)).toMatchObject({ text: "", step: "fixing" });
    calls[0]!.handlers.onStep("bogus");
    expect(state().messages.at(-1)).toMatchObject({ step: "fixing" });
  });

  it("calls onResult once on result, replaces the text with the final reply and keeps the marker", async () => {
    const marker = {};
    const { chat, calls, state, onResult } = setup();
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onDelta("partial garbage");
    calls[0]!.handlers.onResult({ reply: "Full reply", marker });
    calls[0]!.handlers.onResult({ reply: "again", marker });
    calls[0]!.end();
    await done;
    expect(onResult).toHaveBeenCalledTimes(1);
    const last = state().messages.at(-1)!;
    expect(last).toMatchObject({ role: "assistant", status: "done", text: "Full reply", creditsUsed: 1, suggestions: ["more"], step: null });
    expect(last.role === "assistant" && last.undoMarker).toBe(marker);
    expect(state().pending).toBe(false);
  });

  it("waits for an async onResult", async () => {
    let finish!: (v: { text: string }) => void;
    const { chat, calls, state } = setup({ onResult: () => new Promise((r) => (finish = r)) });
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onResult({ reply: "r" });
    calls[0]!.end();
    await tick();
    expect(state().pending).toBe(true);
    finish({ text: "applied" });
    await done;
    expect(state().messages.at(-1)).toMatchObject({ status: "done", text: "applied" });
    expect(state().pending).toBe(false);
  });

  it("stop aborts the transport, keeps partial text as stopped and adds the stopped notice", async () => {
    const { chat, calls, state, onResult } = setup();
    void chat.send("x");
    await tick();
    calls[0]!.handlers.onDelta("half");
    chat.stop();
    expect(calls[0]!.signal.aborted).toBe(true);
    expect(state().pending).toBe(false);
    expect(state().messages.at(-2)).toMatchObject({ role: "assistant", status: "stopped", text: "half" });
    expect(state().messages.at(-1)).toMatchObject({ role: "notice", notice: "stopped" });
    // The transport's late answer is ignored.
    calls[0]!.handlers.onError("stopped");
    calls[0]!.handlers.onResult({ reply: "late" });
    expect(onResult).not.toHaveBeenCalled();
    expect(state().messages.filter((m) => m.role === "error")).toHaveLength(0);
  });

  it("a server error key 'stopped' ends the turn with the Stopped notice, not an error", async () => {
    const { chat, calls, state } = setup();
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onDelta("half");
    calls[0]!.handlers.onError("stopped");
    calls[0]!.end();
    await done;
    expect(state().pending).toBe(false);
    expect(state().messages.at(-2)).toMatchObject({ role: "assistant", status: "stopped", text: "half" });
    expect(state().messages.at(-1)).toMatchObject({ role: "notice", notice: "stopped" });
    expect(state().messages.filter((m) => m.role === "error")).toHaveLength(0);
  });

  it("stop is a no-op once the result is being applied", async () => {
    let finish!: (v: { text: string }) => void;
    const { chat, calls, state } = setup({ onResult: () => new Promise((r) => (finish = r)) });
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onResult({ reply: "r" });
    chat.stop();
    expect(calls[0]!.signal.aborted).toBe(false);
    calls[0]!.end();
    finish({ text: "applied" });
    await done;
    expect(state().messages.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(state().messages.at(-1)).toMatchObject({ status: "done", text: "applied" });
  });

  it("stop drops an empty streaming bubble", async () => {
    const { chat, state } = setup();
    void chat.send("x");
    await tick();
    chat.stop();
    expect(state().messages.map((m) => m.role)).toEqual(["user", "notice"]);
  });

  it("drops a late result after a newer turn", async () => {
    const { chat, calls, state, onResult } = setup();
    void chat.send("first");
    await tick();
    chat.stop();
    void chat.send("second");
    await tick();
    calls[0]!.handlers.onDelta("old text");
    calls[0]!.handlers.onResult({ reply: "old" });
    calls[0]!.end();
    await tick();
    expect(onResult).not.toHaveBeenCalled();
    expect(state().pending).toBe(true);
    const last = state().messages.at(-1)!;
    expect(last).toMatchObject({ role: "assistant", status: "streaming", text: "" });
    calls[1]!.handlers.onResult({ reply: "new" });
    calls[1]!.end();
    await tick();
    expect(onResult).toHaveBeenCalledTimes(1);
    expect(state().messages.at(-1)).toMatchObject({ text: "new", status: "done" });
  });

  it("a cut stream (no result, no error) ends pending with a generic error and keeps the user message", async () => {
    const { chat, calls, state } = setup();
    const done = chat.send("keep me");
    await tick();
    calls[0]!.handlers.onDelta("partial");
    calls[0]!.end();
    await done;
    expect(state().pending).toBe(false);
    expect(state().messages.map((m) => m.role)).toEqual(["user", "error"]);
    expect(state().messages[0]).toMatchObject({ text: "keep me" });
    expect(state().messages[1]).toMatchObject({ error: "generic" });
  });

  it("an error event shows its key; a throwing transport is generic", async () => {
    const { chat, calls, state } = setup();
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onError("aiNoCredits");
    calls[0]!.end();
    await done;
    expect(state().messages.at(-1)).toMatchObject({ role: "error", error: "aiNoCredits" });

    const failing = setup({ transport: () => Promise.reject(new Error("boom")) });
    await failing.chat.send("y");
    expect(failing.state().messages.at(-1)).toMatchObject({ role: "error", error: "generic" });
    expect(failing.state().pending).toBe(false);
  });

  it("an onResult that throws ends with a generic error", async () => {
    const { chat, calls, state } = setup({
      onResult: () => {
        throw new Error("x");
      },
    });
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onResult({ reply: "r" });
    calls[0]!.end();
    await done;
    expect(state().messages.at(-1)).toMatchObject({ role: "error", error: "generic" });
  });

  it("beforeTurn runs first; a thrown string becomes the error key", async () => {
    const { chat, state, transport } = setup({ beforeTurn: () => Promise.reject("draftChanged") });
    await chat.send("x");
    expect(transport).not.toHaveBeenCalled();
    expect(state().messages.at(-1)).toMatchObject({ role: "error", error: "draftChanged" });
    expect(state().pending).toBe(false);
  });

  it("beforeTurn gets the turn and may replace its extra; returning nothing keeps it", async () => {
    const beforeTurn = vi.fn(async (turn: { message: string; extra?: unknown }) => (turn.message === "swap" ? { extra: { b: 2 } } : undefined));
    const { chat, calls } = setup({ beforeTurn });
    void chat.send("swap", { a: 1 });
    await tick();
    expect(beforeTurn).toHaveBeenLastCalledWith({ message: "swap", extra: { a: 1 } });
    expect(calls.at(-1)!.input.extra).toEqual({ b: 2 });
    calls.at(-1)!.handlers.onResult({ reply: "ok" });
    await tick();
    void chat.send("keep", { a: 1 });
    await tick();
    expect(calls.at(-1)!.input.extra).toEqual({ a: 1 });
  });

  it("caps history at historyTurns and leaves out errors, notices and stopped replies", async () => {
    const { chat, calls } = setup({ historyTurns: 3 });
    for (const text of ["a", "b"]) {
      const done = chat.send(text);
      await tick();
      calls.at(-1)!.handlers.onResult({ reply: `re ${text}` });
      calls.at(-1)!.end();
      await done;
    }
    void chat.send("c");
    await tick();
    expect(calls.at(-1)!.input).toEqual({
      message: "c",
      history: [
        { role: "assistant", text: "re a" },
        { role: "user", text: "b" },
        { role: "assistant", text: "re b" },
      ],
    });
  });

  it("sends extra, trims and caps the message, ignores empty and in-flight sends", async () => {
    const { chat, calls, transport, state } = setup({ maxMessage: 5 });
    await chat.send("   ");
    expect(transport).not.toHaveBeenCalled();
    chat.setDraft("long draft");
    expect(state().draft).toBe("long ");
    void chat.send("  hello world  ", { pageId: "p1" });
    await tick();
    expect(calls[0]!.input).toMatchObject({ message: "hello", extra: { pageId: "p1" } });
    // Sent text that isn't the draft (a tapped suggestion) leaves what is being typed.
    expect(state().draft).toBe("long ");
    void chat.send("again");
    await tick();
    expect(transport).toHaveBeenCalledTimes(1);
  });

  it("undo goes through canUndo / undo with the message's marker", async () => {
    const marker = { step: 1 };
    const canUndo = vi.fn((m: unknown) => m === marker);
    const undo = vi.fn();
    const { chat, calls, state } = setup({ canUndo, undo });
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onResult({ reply: "r", marker });
    calls[0]!.end();
    await done;
    const reply = state().messages.at(-1)!;
    expect(chat.canUndo(reply)).toBe(true);
    chat.undo(reply);
    expect(undo).toHaveBeenCalledWith(marker);
    expect(chat.canUndo(state().messages[0]!)).toBe(false);
  });

  it("persists finished messages (no markers) and the draft, and restores them", async () => {
    const data = new Map<string, string>();
    const storage = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    const { chat, calls } = setup({ persistKey: "k", storage });
    const done = chat.send("x");
    await tick();
    calls[0]!.handlers.onResult({ reply: "r", marker: {} });
    calls[0]!.end();
    await done;
    chat.setDraft("next");
    const saved = JSON.parse(data.get("k")!);
    expect(saved.draft).toBe("next");
    expect(saved.messages.at(-1)).not.toHaveProperty("undoMarker");

    const again = setup({ persistKey: "k", storage });
    expect(again.state().messages.map((m) => m.role)).toEqual(["user", "assistant"]);
    expect(again.state().draft).toBe("next");
  });

  it("clear empties the chat and ignores the running turn", async () => {
    const { chat, calls, state, onResult } = setup();
    void chat.send("x");
    await tick();
    chat.clear();
    expect(calls[0]!.signal.aborted).toBe(true);
    calls[0]!.handlers.onResult({ reply: "late" });
    expect(onResult).not.toHaveBeenCalled();
    expect(state()).toEqual({ messages: [], draft: "", pending: false });
  });
});

describe("restoreAiChat", () => {
  it("drops malformed and streaming messages", () => {
    const raw = JSON.stringify({
      messages: [
        { id: "1", role: "user", text: "hi" },
        { id: "2", role: "assistant", text: "half", status: "streaming", step: "writing" },
        { id: "3", role: "assistant", text: "ok", status: "done", step: null },
        { id: 4, role: "user", text: "bad id" },
        { id: "5", role: "weird" },
      ],
      draft: 7,
    });
    expect(restoreAiChat(raw, 100)).toEqual({
      messages: [
        { id: "1", role: "user", text: "hi" },
        { id: "3", role: "assistant", text: "ok", status: "done", step: null },
      ],
      draft: "",
    });
    expect(restoreAiChat("{nope", 100)).toEqual({ messages: [], draft: "" });
  });
});

describe("the seller's message keeps the turn's extra (userExtra)", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  };

  it("keeps only what userExtra picks, from the extra beforeTurn sends, also when the turn fails", async () => {
    const storage = memory();
    const { chat, calls, state } = setup({
      persistKey: "k",
      storage,
      userExtra: (extra) => (extra as { names: string[] }).names,
      beforeTurn: async () => ({ extra: { names: ["hero.jpg"], path: "secret/path" } }),
    });
    void chat.send("use this", { names: [] });
    await tick();
    expect(calls[0]!.input.extra).toEqual({ names: ["hero.jpg"], path: "secret/path" });
    expect(state().messages[0]).toEqual({ id: expect.any(String), role: "user", text: "use this", extra: ["hero.jpg"] });
    calls[0]!.handlers.onError("aiFailed");
    calls[0]!.end();
    await tick();
    expect(state().messages.map((m) => m.role)).toEqual(["user", "error"]);
    expect(state().messages[0]).toMatchObject({ extra: ["hero.jpg"] });
    // Survives a reload; never the parts it didn't pick.
    expect(storage.getItem("k")).not.toContain("secret/path");
    const again = createAiChatStore<View>({ transport: vi.fn(), onResult: vi.fn(), persistKey: "k", storage });
    expect(again.store.getState().messages[0]).toMatchObject({ role: "user", text: "use this", extra: ["hero.jpg"] });
  });

  it("keeps nothing without userExtra", async () => {
    const { chat, state } = setup();
    void chat.send("hi", { big: "x".repeat(100) });
    await tick();
    expect(state().messages[0]).not.toHaveProperty("extra");
  });
});

describe("resend", () => {
  it("sends the last message again with the extra merged over the extra that turn went with", async () => {
    const { chat, calls, state } = setup();
    void chat.send("bigger title", { fileId: "f1", mode: "change" });
    await tick();
    calls[0]!.handlers.onResult({ reply: "Could not" });
    calls[0]!.end();
    await tick();
    chat.resend({ escalate: true });
    await tick();
    expect(calls).toHaveLength(2);
    expect(calls[1]!.input).toMatchObject({ message: "bigger title", extra: { fileId: "f1", mode: "change", escalate: true } });
    expect(state().messages.filter((m) => m.role === "user").map((m) => (m.role === "user" ? m.text : ""))).toEqual(["bigger title", "bigger title"]);
  });

  it("uses the extra beforeTurn built for the turn, and sends the extra alone when the turn had none", async () => {
    const built = setup({ beforeTurn: async (turn) => ({ extra: { ...(turn.extra as object | undefined), context: "page" } }) });
    void built.chat.send("x");
    await tick();
    built.calls[0]!.handlers.onError("aiFailed");
    built.calls[0]!.end();
    await tick();
    built.chat.resend({ escalate: true });
    await tick();
    expect(built.calls[1]!.input.extra).toEqual({ context: "page", escalate: true });

    const plain = setup();
    void plain.chat.send("y");
    await tick();
    plain.calls[0]!.handlers.onError("aiFailed");
    plain.calls[0]!.end();
    await tick();
    plain.chat.resend({ escalate: true });
    await tick();
    expect(plain.calls[1]!.input).toMatchObject({ message: "y", extra: { escalate: true } });
  });

  it("is ignored while a turn runs, with no message, and after Clear", async () => {
    const { chat, calls } = setup();
    chat.resend({ escalate: true });
    await tick();
    expect(calls).toHaveLength(0);
    void chat.send("x");
    await tick();
    chat.resend({ escalate: true });
    await tick();
    expect(calls).toHaveLength(1);
    chat.clear();
    chat.resend({ escalate: true });
    await tick();
    expect(calls).toHaveLength(1);
  });

  it("falls back to the newest seller message of a chat read back from storage", async () => {
    const { chat, calls } = setup();
    chat.store.setState({ messages: [{ id: "u", role: "user", text: "older" }, { id: "a", role: "assistant", text: "no", status: "done", step: null }] });
    chat.resend({ escalate: true });
    await tick();
    expect(calls[0]!.input).toMatchObject({ message: "older", extra: { escalate: true } });
  });
});

describe("try again and going back (F-153)", () => {
  it("replaces the failed message, keeps the history before it and the typed draft", async () => {
    const { chat, calls, state } = setup();
    void chat.send("first");
    await tick();
    calls[0]!.handlers.onResult({ reply: "ok" });
    calls[0]!.end();
    await tick();
    void chat.send("second", { photo: 1 });
    await tick();
    calls[1]!.end(); // a cut stream
    await tick();
    const error = state().messages.at(-1)!;
    expect(error).toMatchObject({ role: "error", error: "generic" });
    expect(chat.canRetry(error)).toBe(true);
    chat.setDraft("next");
    chat.retry();
    await tick();
    expect(calls[2]!.input).toEqual(calls[1]!.input);
    expect(state().messages.map((m) => m.role)).toEqual(["user", "assistant", "user", "assistant"]);
    expect(state().draft).toBe("next");
    // Running: nothing to retry.
    chat.retry();
    expect(calls).toHaveLength(3);
  });

  it("the draft can be written while a turn runs and stays when it ends", async () => {
    const { chat, calls, state } = setup();
    void chat.send("x");
    await tick();
    chat.setDraft("next one");
    void chat.send();
    expect(calls).toHaveLength(1);
    calls[0]!.handlers.onResult({ reply: "ok" });
    calls[0]!.end();
    await tick();
    expect(state().draft).toBe("next one");
  });

  it("goes back only through the page's own rule", async () => {
    const marker = {};
    const goBack = vi.fn();
    const { chat, calls, state } = setup({ canGoBack: (m) => m === marker, goBack });
    void chat.send("x");
    await tick();
    calls[0]!.handlers.onResult({ reply: "ok", marker });
    calls[0]!.end();
    await tick();
    const reply = state().messages.at(-1)!;
    expect(chat.canGoBack(reply)).toBe(true);
    chat.goBack(reply);
    expect(goBack).toHaveBeenCalledWith(marker);
    expect(setup().chat.canGoBack(reply)).toBe(false);
  });
});
