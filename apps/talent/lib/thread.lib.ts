import type { ChatMessage, ChatState } from "@workspace/lib/freelancers/server";

/** Adds messages to a conversation in order, each once: new ones and older ones arrive in any order. */
export function mergeMessages(have: ChatMessage[], more: ChatMessage[]): ChatMessage[] {
  const known = new Set(have.map(({ id }) => id));
  const added = more.filter(({ id }) => !known.has(id));
  return added.length === 0 ? have : [...have, ...added].sort((a, b) => a.seq - b.seq);
}

/** The number of the newest message, 0 when there is none. */
export const lastSeq = (messages: ChatMessage[]) => messages.at(-1)?.seq ?? 0;
/** The newest message of the other person: what is left to mark as read. */
export const lastTheirs = (messages: ChatMessage[]) => messages.findLast(({ mine }) => !mine)?.seq ?? 0;

/** What a new look at a conversation changes. `more` stays: only older pages change it. */
export const withNews = (state: ChatState, news: ChatState): ChatState => ({ ...news, more: state.more, otherRead: Math.max(state.otherRead, news.otherRead), messages: mergeMessages(state.messages, news.messages) });
export const withOlder = (state: ChatState, older: ChatState): ChatState => ({ ...state, more: older.more, messages: mergeMessages(state.messages, older.messages) });

/** What a message is about, only where it changes, so a talk about one job says it once. */
export function aboutAt(messages: ChatMessage[], index: number): ChatMessage["about"] {
  const { about } = messages[index]!;
  if (!about) return null;
  const before = messages.slice(0, index).findLast((message) => message.about)?.about;
  return before?.kind === about.kind && before.title === about.title ? null : about;
}
