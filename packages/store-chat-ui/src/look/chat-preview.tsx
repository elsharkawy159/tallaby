import { ButtonFace } from "./button-face";
import { BUTTON_RADIUS, chatColors, chatTokens, type ChatLook, type ChatTheme } from "./look.lib";

export type ChatPreviewProps = {
  look: ChatLook;
  color: string;
  theme: ChatTheme;
  side: "left" | "right";
  dir: "rtl" | "ltr";
  texts: { title: string; isAi: string; welcome: string; product: string; price: string; view: string; input: string };
};

/** A small, still picture of the chat with the choices of the form beside it. */
export function ChatPreview({ look, color, theme, side, dir, texts }: ChatPreviewProps) {
  const { background, ink } = chatColors(color);
  return (
    <div aria-hidden dir={dir} className="flex flex-col gap-3" style={{ ...chatTokens(theme ?? "light"), "--sf-chat-bg": background, "--sf-chat-ink": ink } as React.CSSProperties}>
      <div className="overflow-hidden rounded-2xl border border-(--s-line) bg-(--s-surface) text-(--s-ink) shadow-lg">
        <div className="border-b border-(--s-line) px-4 py-2.5">
          <b className="block truncate text-sm">{texts.title}</b>
          <small className="text-[11px] text-(--s-muted)">{texts.isAi}</small>
        </div>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-[13px] leading-relaxed break-words">{texts.welcome}</p>
          <div className="flex items-center gap-3 rounded-xl border border-(--s-line) p-2">
            <span className="size-12 shrink-0 rounded-lg bg-(--s-shelf)" />
            <span className="min-w-0 flex-1 text-[13px]">
              <b className="block truncate">{texts.product}</b>
              <span className="block">{texts.price}</span>
              <span className="block text-xs font-semibold underline underline-offset-4">{texts.view}</span>
            </span>
          </div>
          <span className="rounded-full border border-(--s-field) px-4 py-2 text-xs text-(--s-muted)">{texts.input}</span>
        </div>
      </div>
      <div dir="ltr" className={side === "right" ? "flex justify-end" : "flex"}>
        <span
          dir={dir}
          className={`flex h-14 items-center justify-center gap-2.5 overflow-hidden bg-(--sf-chat-bg) text-(--sf-chat-ink) shadow-lg [&_svg]:size-[26px] ${look.text ? "px-5 text-[15px] font-bold [&_img]:size-8 [&_img]:rounded-full [&_img]:object-cover" : "w-14 [&_img]:size-full [&_img]:object-cover"}`}
          style={{ borderRadius: BUTTON_RADIUS[look.shape] }}
        >
          <ButtonFace {...look} />
        </span>
      </div>
    </div>
  );
}
