/** A light accent (yellow, peach) turns muddy when darkened, so it never colours the stage. */
const MAX_BRIGHTNESS = 150;

/** How far a hex colour is from grey, 0–255; 0 for one that can't colour the stage. */
function strength(color: string): number {
  const hex = /^#([0-9a-f]{6})$/i.exec(color)?.[1];
  if (!hex) return 0;
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16)) as [number, number, number];
  if (0.299 * r + 0.587 * g + 0.114 * b > MAX_BRIGHTNESS) return 0;
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** The stage behind a theme's demo: dark enough for white controls, in the theme's strongest deep colour. */
export function stageColor(palette: readonly string[]): string {
  const strongest = [...palette].sort((a, b) => strength(b) - strength(a))[0];
  return strongest && strength(strongest) > 0 ? `color-mix(in oklab, ${strongest} 30%, #0b1013)` : "#0b1013";
}
