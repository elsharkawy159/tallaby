"use client";

import { useLayoutEffect, type ReactNode, type RefObject } from "react";
import { ArrowUp, Square } from "lucide-react";
import { composerKeyAction } from "./composer-key.lib";
import type { ChatLabels } from "./labels.types";
import { useMediaQuery } from "./use-media-query.client";

const MAX_HEIGHT = 200;

/**
 * The message box: Enter sends on a keyboard (Shift+Enter is a new line),
 * Ctrl/⌘+Enter always sends, Enter is a new line on a touch screen, and
 * Escape stops a running turn (`composerKeyAction`). While a turn runs the
 * person can write the next message: Enter then sends nothing and keeps the
 * text, and the send button is Stop.
 */
export function ChatComposer({
  labels,
  value,
  onChange,
  onSend,
  onStop,
  pending,
  maxLength,
  inputRef,
  placeholder,
  slot,
}: {
  labels: ChatLabels;
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onStop: () => void;
  pending: boolean;
  maxLength: number;
  inputRef: RefObject<HTMLTextAreaElement | null>;
  placeholder?: string;
  /** Beside the send button (a credits chip, an attach button…). */
  slot?: ReactNode;
}) {
  const touch = useMediaQuery("(pointer: coarse)");
  const canSend = !pending && value.trim().length > 0;

  useLayoutEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = "auto";
    box.style.height = `${Math.min(MAX_HEIGHT, box.scrollHeight)}px`;
  }, [value, inputRef]);

  return (
    <form
      className="flex flex-col gap-1 rounded-[18px] border-[1.5px] border-(--s-field) bg-(--s-surface) p-1.5 transition-colors focus-within:border-(--s-primary)"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      <textarea
        ref={inputRef}
        rows={1}
        value={value}
        maxLength={maxLength}
        aria-label={labels.input}
        placeholder={placeholder ?? labels.placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          const action = composerKeyAction(
            {
              key: event.key,
              shiftKey: event.shiftKey,
              ctrlKey: event.ctrlKey,
              metaKey: event.metaKey,
              altKey: event.altKey,
              isComposing: event.nativeEvent.isComposing,
            },
            { touch, pending },
          );
          if (action === "send") {
            event.preventDefault();
            if (canSend) onSend();
          } else if (action === "stop") {
            event.preventDefault();
            event.stopPropagation();
            onStop();
          }
        }}
        className="block w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed text-(--s-ink) outline-none placeholder:text-(--s-subtle) max-lg:text-base"
        style={{ maxHeight: MAX_HEIGHT }}
      />
      <div className="flex items-center justify-between gap-2 ps-1">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          {slot}
          {!slot && !touch && <p className="truncate text-[11px] text-(--s-subtle)">{labels.hintKeys}</p>}
        </div>
        {pending ? (
          <button
            type="button"
            onClick={onStop}
            aria-label={labels.stop}
            title={labels.stopHint}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-(--s-ink) text-(--s-surface) transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--s-primary) motion-reduce:transition-none max-lg:size-9"
          >
            <Square className="size-3 fill-current" aria-hidden />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!canSend}
            aria-label={labels.send}
            title={labels.send}
            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full bg-primary text-primary-foreground transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--s-primary) disabled:cursor-default disabled:opacity-35 max-lg:size-9"
          >
            <ArrowUp className="size-4" aria-hidden />
          </button>
        )}
      </div>
    </form>
  );
}
