/** What the hero and the deck share: the question card's icon and the pattern on a card's back. No React here. */

/** Two speech bubbles, the question card's suit. */
export const BUBBLES =
  `<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M20 6h20a4 4 0 0 1 4 4v12a4 4 0 0 1-4 4h-1l1 7-8-7"/><path d="M8 17h20a4 4 0 0 1 4 4v11a4 4 0 0 1-4 4H16l-8 7 1-7H8a4 4 0 0 1-4-4V21a4 4 0 0 1 4-4Z"/><path d="M12 26.5h.01M18 26.5h.01M24 26.5h.01"/></svg>`;

/** The dotted lattice on a card's back: `--back` (its colour) and `--back-ink` (the dots). */
export const BACK_CSS =
  "background-color: var(--back); background-image: radial-gradient(var(--back-ink) 17%, transparent 19%); background-size: 26px 26px; background-position: center;";
