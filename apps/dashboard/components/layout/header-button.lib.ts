/**
 * Top bar icon buttons on phones and tablets (the menu and the bell): round and
 * bordered like the wallet pill, at its height (owner, 2026-11-28). Desktop
 * keeps the plain IconButton.
 */
export const HEADER_ROUND_BUTTON =
  "max-[1020px]:size-10 max-[1020px]:rounded-full max-[1020px]:border max-[1020px]:border-(--s-field) max-[1020px]:bg-(--s-surface) max-[600px]:size-9";

/** The same shape for the header skeleton's placeholders (no border: a skeleton is a filled block). */
export const HEADER_ROUND_SKELETON = "size-9 rounded-[11px] max-[1020px]:size-10 max-[1020px]:rounded-full max-[600px]:size-9";

/**
 * The phone drawer's labelled tools (language, install app): round and bordered
 * like HEADER_ROUND_BUTTON, as a pill at its phone height (owner, 2026-11-28).
 */
export const HEADER_ROUND_PILL =
  "h-9 gap-1.5 rounded-full border border-(--s-field) bg-(--s-surface) px-3 text-[12.5px] font-semibold text-(--s-muted)";
