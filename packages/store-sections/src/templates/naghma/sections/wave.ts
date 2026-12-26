/**
 * A sound wave as SVG bars (10 units per bar, `tall` units high), drawn at
 * build time from a seed so every build is the same. The cleaner keeps no
 * `preserveAspectRatio`, so a wave is drawn in its own proportions and never
 * stretched. Shared by Naghma's hero and its track list. Decoration only: it
 * plays nothing. No React here.
 */
export function wave(bars: number, seed: number, cls: string, tall = 100): string {
  const rects = Array.from({ length: bars }, (_, i) => {
    const swell = 0.35 + 0.65 * Math.abs(Math.sin((i / bars) * Math.PI * (2 + (seed % 3)) + seed));
    const detail = 0.45 + 0.55 * Math.abs(Math.sin(i * 1.9 + seed * 2.3) * Math.cos(i * 0.71 + seed));
    const height = Math.max(6, Math.round(tall * swell * detail));
    return `<rect x="${i * 10 + 2}" y="${Math.round((tall - height) / 2)}" width="6" height="${height}"/>`;
  }).join("");
  return `<svg class="${cls}" viewBox="0 0 ${bars * 10} ${tall}" fill="currentColor" aria-hidden="true">${rects}</svg>`;
}
