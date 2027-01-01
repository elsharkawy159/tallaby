import type { ChatSettings } from "@workspace/chat-agent/settings";
import { AA_TEXT_CONTRAST, contrastRatio, inkOnColor } from "@workspace/store-sections/palette";

/** How a seller's choices for the chat become colours and shapes. Plain values, so a page, a preview and the button on another website draw the same. */

export type ChatTheme = ChatSettings["theme"];
export type ChatLook = Pick<ChatSettings, "icon" | "shape"> & { imageUrl: string | null; text: string };

/** Lines of a 24 x 24 drawing. */
export const CHAT_ICONS: Record<ChatSettings["icon"], readonly string[]> = {
  chat: ["M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.8A8.4 8.4 0 1 1 21 11.5z", "M8.5 11.5h.01M12.5 11.5h.01M16.5 11.5h.01"],
  help: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.5-2.8 3.8M12 17h.01"],
  spark: ["M12 3l1.9 5.6a2 2 0 0 0 1.3 1.3L20.5 12l-5.3 2.1a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.6a2 2 0 0 0-1.3-1.3L3.5 12l5.3-2.1a2 2 0 0 0 1.3-1.3z"],
  bag: ["M5.5 8h13l1 12.5h-15z", "M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5"],
};

export const BUTTON_RADIUS: Record<ChatSettings["shape"], string> = { round: "999px", square: "16px" };

/** Text on a seller's colour that can always be read: the storefront's own ink when it is clear enough, else white or black, of which one always is. */
export function chatColors(color: string): { background: string; ink: string } {
  const ink = [inkOnColor(color), "#ffffff"].find((candidate) => contrastRatio(candidate, color) >= AA_TEXT_CONTRAST) ?? "#000000";
  return { background: color, ink };
}

const PAPER = {
  light: { paper: "#ffffff", ink: "#16211f", muted: "#5b6664", line: "#e2e7e6", shelf: "#f2f5f4" },
  dark: { paper: "#161b1d", ink: "#f2f5f4", muted: "#a9b4b1", line: "#333c3e", shelf: "#232a2c" },
  store: { paper: "var(--sf-paper)", ink: "var(--sf-ink)", muted: "var(--sf-muted)", line: "var(--sf-line)", shelf: "var(--sf-shelf)" },
} as const;

/** The shared chat screens' colours. No theme: the store page's own. The brand colour is `--sf-chat-bg` with `--sf-chat-ink` on it. */
export function chatTokens(theme: ChatTheme): Record<`--${string}`, string> {
  const { paper, ink, muted, line, shelf } = PAPER[theme ?? "store"];
  return {
    "--s-surface": paper,
    "--s-ink": ink,
    "--s-muted": muted,
    "--s-subtle": muted,
    "--s-line": line,
    "--s-shelf": shelf,
    "--s-field": `color-mix(in oklab, ${ink} 45%, ${paper})`,
    "--s-primary": "var(--sf-chat-bg)",
    "--primary": "var(--sf-chat-bg)",
    "--primary-foreground": "var(--sf-chat-ink)",
  };
}
