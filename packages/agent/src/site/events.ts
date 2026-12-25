import { stripReplyGreeting } from "@workspace/store-sections/agent-reply";

/**
 * Typed events of one AI turn (ROADMAP F-142v). The core of a turn emits them;
 * a server action passes `noEmit`, the SSE route writes them to the stream.
 */

export type AgentStepKey = "reading" | "routing" | "writing" | "checking" | "fixing" | "proposing";

export type AgentEvent<TView = unknown> =
  | { type: "step"; key: AgentStepKey }
  | { type: "reply_delta"; text: string }
  | { type: "result"; view: TView }
  | { type: "error"; error: string };

export type Emit = (event: AgentEvent) => void;

export const noEmit: Emit = () => {};

/** Turns growing partial replies into deltas, with no opening greeting: returns only the new tail, "" when the partial isn't an extension of what was sent. */
export function createReplyDeltas(): (partialReply: string | undefined) => string {
  let sent = "";
  return (partial) => {
    const partialReply = typeof partial === "string" ? stripReplyGreeting(partial, { partial: true }) : undefined;
    if (typeof partialReply !== "string" || partialReply.length <= sent.length || !partialReply.startsWith(sent)) return "";
    const tail = partialReply.slice(sent.length);
    sent = partialReply;
    return tail;
  };
}
