export type ComposerKey = { key: string; shiftKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; altKey?: boolean; isComposing?: boolean };

/**
 * What a key in the message box does. Ctrl/⌘+Enter always sends; Enter sends
 * on a desktop (Shift+Enter adds a line) and adds a line on a touch screen;
 * Escape stops a turn that is waiting.
 */
export function composerKeyAction(event: ComposerKey, opts: { touch: boolean; pending: boolean }): "send" | "stop" | null {
  if (event.isComposing) return null;
  if (event.key === "Escape") return opts.pending ? "stop" : null;
  if (event.key !== "Enter" || event.altKey) return null;
  if (event.ctrlKey || event.metaKey) return "send";
  if (event.shiftKey || opts.touch) return null;
  return "send";
}
