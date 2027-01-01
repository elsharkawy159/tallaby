import { openOutsideChat } from "@workspace/chat-agent";
import { chatColors } from "@workspace/store-chat-ui/look";
import { messagesOf, toLocale } from "@/lib/messages";
import { DEFAULT_COLOR } from "@/lib/default-look.lib";
import { FrameChat } from "./frame-chat.client";

/** The chat window, alone in our frame on another website. `proxy.ts` says which website may show it. */
export default async function FramePage({ params }: PageProps<"/frame/[key]/[locale]">) {
  const { key, locale: asked } = await params;
  const locale = toLocale(asked);
  const { button, chat: texts } = messagesOf(locale);
  const chat = await openOutsideChat(key);
  const { color, theme } = chat?.settings ?? { color: null, theme: null };
  return (
    <FrameChat
      chatKey={key}
      locale={locale}
      theme={theme ?? "light"}
      colors={chatColors(color || DEFAULT_COLOR)}
      labels={{ open: button.open, close: button.close, failed: button.loadFailed }}
      off={chat ? null : texts.off}
    />
  );
}
