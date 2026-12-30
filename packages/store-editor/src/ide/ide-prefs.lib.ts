/** The Code Editor's options on a computer (ROADMAP F-119j), kept on the device. Pure. */

export const IDE_THEMES = ["light", "dark", "grey"] as const;
export type IdeTheme = (typeof IDE_THEMES)[number];

export type IdePrefs = {
  theme: IdeTheme;
  autoSave: boolean;
  wordWrap: boolean;
  minimap: boolean;
  fontSize: number;
  /** The Explorer / Search column. */
  sidebar: boolean;
  preview: boolean;
  /** In pixels. */
  sidebarWidth: number;
  previewWidth: number;
};

export const PREFS_STORAGE_KEY = "tallaby:code-editor:options";
export const FONT_SIZE = { min: 10, max: 24, normal: 14 } as const;
export const SIDEBAR_WIDTH = { min: 180, max: 480, normal: 270 } as const;
export const PREVIEW_WIDTH = { min: 280, max: 1400, normal: 500 } as const;

export const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(value)));
const SIZES = { fontSize: FONT_SIZE, sidebarWidth: SIDEBAR_WIDTH, previewWidth: PREVIEW_WIDTH } as const;

/** The first visit follows the dashboard's own light or dark mode. */
const defaults = (dark: boolean): IdePrefs => ({ theme: dark ? "dark" : "light", autoSave: false, wordWrap: true, minimap: true, fontSize: FONT_SIZE.normal, sidebar: true, preview: true, sidebarWidth: SIDEBAR_WIDTH.normal, previewWidth: PREVIEW_WIDTH.normal });

/** What was stored, value by value: a missing or unreadable one is the default. */
export function readPrefs(stored: string | null, dark: boolean): IdePrefs {
  const prefs = defaults(dark);
  let value: Partial<Record<keyof IdePrefs, unknown>> | null = null;
  try {
    value = stored ? JSON.parse(stored) : null;
  } catch {
    return prefs;
  }
  if (!value || typeof value !== "object") return prefs;
  if (IDE_THEMES.includes(value.theme as IdeTheme)) prefs.theme = value.theme as IdeTheme;
  for (const key of ["fontSize", "sidebarWidth", "previewWidth"] as const) {
    const size = value[key];
    if (typeof size === "number" && Number.isFinite(size)) prefs[key] = clamp(size, SIZES[key]);
  }
  for (const key of ["autoSave", "wordWrap", "minimap", "sidebar", "preview"] as const) {
    const on = value[key];
    if (typeof on === "boolean") prefs[key] = on;
  }
  return prefs;
}
