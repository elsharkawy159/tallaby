import type { ReactNode } from "react";
import type { AiStepKey } from "./chat.types";

/** Every text the chat shows or reads out. The product translates them. */
export type ChatLabels = {
  /** Names the message list for screen readers. */
  messages: string;
  you: string;
  assistant: string;
  /** Names the message box for screen readers. */
  input: string;
  placeholder: string;
  hintKeys: string;
  send: string;
  stop: string;
  stopHint: string;
  /** While a reply is on its way. */
  working: string;
  stopped: string;
  retry: string;
  suggestions: string;
  jumpToLatest: string;
  /** Over the starting points of an empty chat. */
  emptyTitle: string;
  /** The step line of a streamed reply. */
  step: (key: AiStepKey) => string;
  /** What an error key says; every key must get a text. */
  error: (key: string) => ReactNode;
};
