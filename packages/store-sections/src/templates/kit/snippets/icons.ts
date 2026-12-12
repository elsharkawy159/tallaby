/** Inline SVG icons for kit sections (no icon font, no JS). Stroke follows `currentColor`. */
const svg = (inner: string, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICON_BAG = svg(`<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>`);
export const ICON_HEART = svg(`<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>`);
export const ICON_MENU = svg(`<path d="M4 8h16"/><path d="M4 16h16"/>`);
export const ICON_CLOSE = svg(`<path d="M6 6l12 12"/><path d="M18 6L6 18"/>`);
export const ICON_CHEVRON = svg(`<path d="M7 10l5 5 5-5"/>`, 14);
