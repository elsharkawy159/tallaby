import type { EditorLinks } from "./editor-links.lib";

/** The ways to edit one website draft: the top bar's mode switch (ROADMAP F-119f). `manual` is Drag & Drop. */
export const EDITOR_MODES = ["ai", "manual", "blocks", "code"] as const;
export type EditorMode = (typeof EDITOR_MODES)[number];

export type EditorModeLink = {
  mode: EditorMode;
  /** Its text (`storeEditor.modeSwitch.<label>` and `.to.<label>`). Beside the code modes, the manual editor is called Drag & Drop. */
  label: EditorMode | "dragDrop";
  /** Null for the current one. */
  href: string | null;
};

type ModeLinks = Pick<EditorLinks, "aiEditor" | "manualEditor" | "blocksEditor" | "codeEditor">;
const LINK: Record<EditorMode, keyof ModeLinks> = { ai: "aiEditor", manual: "manualEditor", blocks: "blocksEditor", code: "codeEditor" };

/** The switch's options in order, the current one included; empty when there is nothing to switch to. Pure. */
export function editorModes(links: Partial<ModeLinks>, current: EditorMode): EditorModeLink[] {
  const modes = EDITOR_MODES.filter((mode) => mode === current || links[LINK[mode]]);
  if (modes.length < 2) return [];
  const code = modes.includes("blocks") || modes.includes("code");
  return modes.map((mode) => ({ mode, label: mode === "manual" && code ? "dragDrop" : mode, href: mode === current ? null : links[LINK[mode]]! }));
}
