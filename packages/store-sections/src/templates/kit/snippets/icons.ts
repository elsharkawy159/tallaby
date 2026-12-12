/** Inline SVG icons for kit sections (no icon font, no JS). Stroke follows `currentColor`. */
const svg = (inner: string, size = 22) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inner}</svg>`;

export const ICON_BAG = svg(`<path d="M5 8h14l-1 12H6L5 8Z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>`);
export const ICON_HEART = svg(`<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>`);
export const ICON_MENU = svg(`<path d="M4 8h16"/><path d="M4 16h16"/>`);
export const ICON_CLOSE = svg(`<path d="M6 6l12 12"/><path d="M18 6L6 18"/>`);
export const ICON_CHEVRON = svg(`<path d="M7 10l5 5 5-5"/>`, 14);

export const ICON_TRUCK = svg(`<path d="M3 6h11v10H3z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>`, 28);
export const ICON_SHIELD = svg(`<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3Z"/><path d="M9 12l2 2 4-4"/>`, 28);
export const ICON_CHAT = svg(`<path d="M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H10l-4 3v-3H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z"/>`, 28);
export const ICON_BOX = svg(`<path d="M4 8l8-4 8 4v8l-8 4-8-4V8Z"/><path d="M4 8l8 4 8-4"/><path d="M12 12v8"/>`, 28);
export const ICON_REFRESH = svg(`<path d="M20 6v5h-5"/><path d="M4 18v-5h5"/><path d="M6.3 9A7 7 0 0 1 19 11"/><path d="M17.7 15A7 7 0 0 1 5 13"/>`, 28);
export const ICON_HEART_LG = svg(`<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z"/>`, 28);
