import { describe, expect, it } from "vitest";
import { MATE_LIMITS } from "@/lib/mate/mate.dto";
import {
  MATE_CHAT_MAX_MESSAGES,
  MATE_CHAT_STORAGE_KEY,
  capMateMessages,
  lastMateQuestion,
  loadMateChat,
  mateHistory,
  mateStoreId,
  saveMateChat,
  type MateChatMessage,
} from "./mate-chat.lib";

const STORE = "0B6F8F0E-3C1A-4D2B-9A7E-1F2E3D4C5B6A";
const OTHER = "11111111-2222-4333-8444-555555555555";

const user = (id: string, text: string): MateChatMessage => ({ id, role: "user", text });
const mate = (id: string, text: string): MateChatMessage => ({ id, role: "mate", text, links: [], questionId: null, needsHuman: false });

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("mateHistory", () => {
  it("sends the last 6 turns, oldest first, without errors", () => {
    const messages: MateChatMessage[] = [];
    for (let index = 0; index < 5; index++) messages.push(user(`u${index}`, `q${index}`), mate(`m${index}`, `a${index}`));
    messages.push({ id: "e", role: "error", code: "failed", question: "q5" });
    const history = mateHistory(messages);
    expect(history).toHaveLength(MATE_LIMITS.maxHistoryItems);
    expect(history[0]).toEqual({ role: "user", text: "q2" });
    expect(history.at(-1)).toEqual({ role: "mate", text: "a4" });
  });

  it("stays inside the server's length limits", () => {
    const long = "x".repeat(2000);
    const history = mateHistory([user("1", long), mate("2", long), user("3", long), mate("4", long), user("5", long), mate("6", long)]);
    for (const item of history) expect(item.text.length).toBeLessThanOrEqual(MATE_LIMITS.maxHistoryItemLength);
    expect(history.reduce((sum, item) => sum + item.text.length, 0)).toBeLessThanOrEqual(MATE_LIMITS.maxHistoryTotalLength);
    expect(history).toHaveLength(5);
  });
});

describe("mateStoreId", () => {
  it("prefers the store in the address, then the selected one, and sends only uuids", () => {
    expect(mateStoreId(`/ar/stores/${OTHER}/coupons`, STORE)).toBe(OTHER);
    expect(mateStoreId(`/stores/${OTHER}`, null)).toBe(OTHER);
    expect(mateStoreId("/ar/orders", STORE)).toBe(STORE.toLowerCase());
    expect(mateStoreId("/ar/stores/new", STORE)).toBe(STORE.toLowerCase());
    expect(mateStoreId("/ar/orders", "not-a-uuid")).toBeNull();
    expect(mateStoreId("/ar/orders", null)).toBeNull();
  });
});

describe("conversation storage", () => {
  it("saves, loads and clears the chat", () => {
    const storage = memoryStorage();
    saveMateChat(storage, [user("1", "hi"), mate("2", "hello")]);
    expect(loadMateChat(storage)).toHaveLength(2);
    saveMateChat(storage, []);
    expect(storage.data.has(MATE_CHAT_STORAGE_KEY)).toBe(false);
  });

  it("ignores broken or foreign data and never throws", () => {
    const storage = memoryStorage();
    storage.setItem(MATE_CHAT_STORAGE_KEY, "{not json");
    expect(loadMateChat(storage)).toEqual([]);
    storage.setItem(MATE_CHAT_STORAGE_KEY, JSON.stringify([{ id: 1 }, user("1", "ok"), { id: "x", role: "admin", text: "?" }]));
    expect(loadMateChat(storage)).toEqual([user("1", "ok")]);
    const throwing = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("full"); }, removeItem: () => {} };
    expect(loadMateChat(throwing)).toEqual([]);
    expect(() => saveMateChat(throwing, [user("1", "a")])).not.toThrow();
    expect(loadMateChat(null)).toEqual([]);
  });

  it("keeps the newest messages and starts on a question", () => {
    const messages: MateChatMessage[] = [];
    for (let index = 0; index < 30; index++) messages.push(user(`u${index}`, "q"), mate(`m${index}`, "a"));
    const kept = capMateMessages(messages);
    expect(kept.length).toBeLessThanOrEqual(MATE_CHAT_MAX_MESSAGES);
    expect(kept[0]!.role).toBe("user");
    expect(kept.at(-1)!.id).toBe("m29");
    expect(capMateMessages([mate("m", "a"), user("u", "q")])).toEqual([user("u", "q")]);
  });
});

describe("lastMateQuestion", () => {
  it("is the last question, including a failed one", () => {
    expect(lastMateQuestion([user("1", "first"), mate("2", "a"), { id: "3", role: "error", code: "failed", question: "second" }])).toBe("second");
    expect(lastMateQuestion([user("1", "first"), mate("2", "a")])).toBe("first");
    expect(lastMateQuestion([])).toBe("");
  });
});
