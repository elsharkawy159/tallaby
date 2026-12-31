import type { AiChatMessage, AiChatTransport } from "@workspace/ai-chat-ui/types";
import type { ChatReply, ChatTurn } from "@workspace/chat-agent/types";
import type { ChatOpening } from "@/lib/store-chat/chat-opening.types";

/** How the chat talks to its one route. The history is never sent: the server keeps its own. */

const ROUTE = "/api/store-chat";

/** Beside a message: its id, the same when it is sent again, and the button that was tapped. */
export type TurnExtra = { turnId: string; buttonId?: string };

/** Replies the chat shows as a message. The other two are its errors "later" and "failed". */
export type ShownReply = Exclude<ChatReply, { kind: "later" } | { kind: "failed" }>;

export async function openChat(locale: string, signal: AbortSignal): Promise<ChatOpening> {
  const response = await fetch(`${ROUTE}?locale=${encodeURIComponent(locale)}`, { signal });
  if (!response.ok) throw new Error(`chat ${response.status}`);
  return (await response.json()) as ChatOpening;
}

export const withTurnId = ({ extra }: { extra?: unknown }): { extra: TurnExtra } => {
  const known = (extra ?? {}) as Partial<TurnExtra>;
  return { extra: { ...known, turnId: known.turnId ?? crypto.randomUUID() } };
};

export const chatTransport =
  (locale: "ar" | "en"): AiChatTransport<ShownReply> =>
  async ({ message, extra }, handlers, signal) => {
    const { turnId, buttonId } = extra as TurnExtra;
    const response = await fetch(ROUTE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buttonId ? { turnId, locale, buttonId } : { turnId, locale, text: message }),
      signal,
    });
    // 404: the seller paused the chat since it was opened.
    if (response.status === 404) return handlers.onError("off");
    const reply = (await response.json()) as ChatReply;
    if (reply.kind === "later" || reply.kind === "failed") handlers.onError(reply.kind);
    else handlers.onResult(reply);
  };

/** A saved chat as messages. */
export function toMessages(turns: readonly ChatTurn[], textOf: (reply: ShownReply) => string): AiChatMessage<ShownReply>[] {
  return turns.flatMap(({ turnId, question, reply }): AiChatMessage<ShownReply>[] => {
    const asked = { id: `${turnId}:q`, role: "user" as const, text: question };
    const id = `${turnId}:a`;
    if (reply.kind === "failed" || reply.kind === "later") return [asked, { id, role: "error", error: reply.kind }];
    return [asked, { id, role: "assistant", text: textOf(reply), status: "done", step: null, view: reply }];
  });
}
