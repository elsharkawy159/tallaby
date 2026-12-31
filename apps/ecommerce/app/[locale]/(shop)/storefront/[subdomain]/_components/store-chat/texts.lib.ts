import { createTranslator } from "next-intl";
import type { ChatLabels } from "@workspace/ai-chat-ui";
import type { ChatTexts } from "@/lib/store-chat/chat-opening.types";
import type { ShownReply } from "./chat-client.lib";

export const chatText = (locale: string, texts: ChatTexts) => createTranslator({ locale, messages: { storeChat: texts }, namespace: "storeChat" });
export type ChatText = ReturnType<typeof chatText>;

/** The words of a reply. Ready answers have theirs here, in the page's language. */
export function replyText(reply: ShownReply, t: ChatText, hasContact: boolean): string {
  if (reply.kind === "ai" || reply.kind === "saved") return reply.text;
  if (reply.kind === "closed") return t(hasContact ? "closed" : "closedNoContact");
  if (reply.code === "contact" || reply.code === "human") return t(hasContact ? `ready.${reply.code}` : "ready.noContact");
  return t(`ready.${reply.code}`);
}

export const chatLabels = (t: ChatText): Omit<ChatLabels, "error"> => ({
  messages: t("messages"),
  you: t("you"),
  assistant: t("assistant"),
  input: t("input"),
  placeholder: t("placeholder"),
  hintKeys: "",
  send: t("send"),
  stop: t("stop"),
  stopHint: t("stop"),
  working: t("working"),
  stopped: t("stopped"),
  retry: t("retry"),
  suggestions: t("questions"),
  jumpToLatest: t("latest"),
  emptyTitle: "",
  step: () => t("working"),
});
