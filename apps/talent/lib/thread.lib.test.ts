import { describe, expect, it } from "vitest";
import type { ChatMessage, ChatState } from "@workspace/lib/freelancers/server";
import { aboutAt, lastSeq, lastTheirs, mergeMessages, withNews, withOlder } from "./thread.lib";

const message = (seq: number, change: Partial<ChatMessage> = {}): ChatMessage => ({ id: `m${seq}`, seq, mine: false, body: "", at: "2026-12-29T10:00:00Z", files: [], about: null, ...change });
const state = (seqs: number[], change: Partial<ChatState> = {}): ChatState => ({ id: "c", person: { id: "p", name: "Mona", photoPath: null, username: null }, stopped: null, deal: false, cards: [], canQuote: false, otherRead: 0, more: false, messages: seqs.map((seq) => message(seq)), ...change });

describe("a conversation on the page", () => {
  it("keeps each message once and in order", () => {
    expect(mergeMessages([message(3), message(4)], [message(1), message(4), message(5)]).map(({ seq }) => seq)).toEqual([1, 3, 4, 5]);
    const same = [message(1)];
    expect(mergeMessages(same, [message(1)])).toBe(same);
  });

  it("news never hides that older messages exist, nor takes a read mark back", () => {
    const next = withNews(state([5, 6], { more: true, otherRead: 6 }), state([7], { otherRead: 5, stopped: "blocked" }));
    expect(next).toMatchObject({ more: true, otherRead: 6, stopped: "blocked" });
    expect(lastSeq(next.messages)).toBe(7);
    expect(withOlder(next, state([3, 4], { more: false, stopped: null }))).toMatchObject({ more: false, stopped: "blocked" });
  });

  it("knows what is left to read", () => {
    expect(lastTheirs([message(1), message(2, { mine: true })])).toBe(1);
    expect([lastTheirs([]), lastSeq([])]).toEqual([0, 0]);
  });

  it("says what it is about once, until that changes", () => {
    const job = { kind: "job", title: "Photos", href: null } as const;
    const list = [message(1, { about: job }), message(2), message(3, { about: job }), message(4, { about: { ...job, title: "Ads" } })];
    expect(list.map((_, index) => aboutAt(list, index)?.title ?? null)).toEqual(["Photos", null, null, "Ads"]);
  });
});
