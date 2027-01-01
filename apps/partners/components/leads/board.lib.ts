/** The board of leads without the browser (ROADMAP.md F-202d): what a move does to it until the server answers. */
import { BOARD_COLUMN_MAX, BOARD_PAGE_SIZE, HAND_STATUSES, LEAD_STATUSES, type LeadStatus } from "@workspace/lib/sales/leads";
import type { LeadItem } from "./leads.lib";

/** What a card shows. Phones and emails are on the lead's page. */
export type LeadCard = Pick<LeadItem, "id" | "businessName" | "contactName" | "status" | "nextFollowUp" | "merchant" | "forgotten" | "mine" | "owner">;
export type BoardColumn = { cards: LeadCard[]; total: number };
export type BoardData = Record<LeadStatus, BoardColumn>;
export type BoardSizes = Partial<Record<LeadStatus, number>>;

export const isHandStatus = (status: LeadStatus) => HAND_STATUSES.includes(status);
/** The system's statuses give no card away. */
export const mayMove = ({ status, forgotten }: Pick<LeadCard, "status" | "forgotten">) => !forgotten && isHandStatus(status);

/** A card that was moved and isn't saved yet, with where it was. */
type Moving = { before: LeadCard; at: number; to: LeadStatus };
/** `put`: cards this person moved, as they were saved. A column with more than it shows may not hold them when the page comes again. */
export type BoardState = { board: BoardData; moving: Record<string, Moving>; put: Record<string, LeadCard> };
export const boardState = (board: BoardData): BoardState => ({ board, moving: {}, put: {} });

export type BoardAction =
  | { type: "move"; id: string; to: LeadStatus }
  | { type: "saved"; id: string }
  /** `now`: the card as it is saved; null: this person doesn't reach it any more; left out: nobody knows yet. */
  | { type: "refused"; id: string; now?: LeadCard | null }
  | { type: "more"; status: LeadStatus; column: BoardColumn }
  /** The board as the server has it now. Nothing of before stays but what this person moved. */
  | { type: "fresh"; data: BoardData };

const find = (board: BoardData, id: string) => LEAD_STATUSES.flatMap((status) => board[status].cards).find((card) => card.id === id);

function remove(board: BoardData, id: string): BoardData {
  const from = find(board, id)?.status;
  return from ? { ...board, [from]: { cards: board[from].cards.filter((card) => card.id !== id), total: Math.max(0, board[from].total - 1) } } : board;
}

/** The card in the column of its status, and in no other. */
function place(board: BoardData, card: LeadCard, at = 0): BoardData {
  const rest = remove(board, card.id);
  const { cards, total } = rest[card.status];
  return { ...rest, [card.status]: { cards: [...cards.slice(0, at), card, ...cards.slice(at)], total: total + 1 } };
}

const putMoving = (board: BoardData, moving: BoardState["moving"]) =>
  Object.entries(moving).reduce((now, [id, { before, to }]) => {
    const card = find(now, id);
    if (!card) return onTop(now, { ...before, status: to });
    return card.status !== to ? place(now, { ...card, status: to }) : now;
  }, board);

/** A card the page doesn't hold, above the others of its column: it is among those not shown, and counted there. Where all are shown it isn't there. */
function onTop(board: BoardData, card: LeadCard): BoardData {
  const { cards, total } = board[card.status];
  return !find(board, card.id) && cards.length < total ? { ...board, [card.status]: { cards: [card, ...cards], total } } : board;
}
const without = <T,>(all: Record<string, T>, id: string) => Object.fromEntries(Object.entries(all).filter(([key]) => key !== id));

/**
 * How many cards of each status to ask for when the page came again with only the first ones:
 * as many as were shown. Null when the page holds enough. `loading`: the column whose next cards
 * are on their way.
 */
export function sizesOf(shown: BoardData, page: BoardData, loading?: LeadStatus | null): BoardSizes | null {
  const sizes: BoardSizes = {};
  for (const status of LEAD_STATUSES) {
    const { cards, total } = page[status];
    const wanted = Math.min(BOARD_COLUMN_MAX, shown[status].cards.length + (status === loading ? BOARD_PAGE_SIZE : 0));
    if (cards.length < total && wanted > cards.length) sizes[status] = wanted;
  }
  return Object.keys(sizes).length ? sizes : null;
}

export function reduceBoard(state: BoardState, action: BoardAction): BoardState {
  const { board, moving, put } = state;
  switch (action.type) {
    case "move": {
      const card = find(board, action.id);
      if (!card || moving[card.id] || !mayMove(card) || !isHandStatus(action.to) || card.status === action.to) return state;
      const at = board[card.status].cards.indexOf(card);
      return { board: place(board, { ...card, status: action.to }), moving: { ...moving, [card.id]: { before: card, at, to: action.to } }, put: without(put, card.id) };
    }
    case "saved": {
      const was = moving[action.id];
      return { board, moving: without(moving, action.id), put: was ? { ...put, [action.id]: { ...was.before, status: was.to } } : put };
    }
    case "refused": {
      const was = moving[action.id];
      const others = { moving: without(moving, action.id), put: without(put, action.id) };
      const now = action.now === undefined ? was?.before : action.now;
      if (!now) return { board: remove(board, action.id), ...others };
      const isBack = was?.before.status === now.status;
      const at = isBack ? was.at : board[now.status].cards.findIndex(({ id }) => id === now.id);
      return { board: place(board, now, Math.max(0, at)), ...others, put: isBack ? others.put : { ...others.put, [now.id]: now } };
    }
    case "more": {
      const { status, column } = action;
      const own = board[status].cards;
      const added = column.cards.filter(({ id }) => !find(board, id));
      const leaving = Object.values(moving).filter(({ before, to }) => before.status === status && to !== status).length;
      const coming = Object.values(moving).filter(({ before, to }) => before.status !== status && to === status).length;
      return { board: { ...board, [status]: { cards: [...own, ...added], total: column.total - leaving + coming } }, moving, put };
    }
    case "fresh": {
      const withPut = Object.values(put).reduce(onTop, action.data);
      // One that the page holds itself, or that is in a column shown whole, needs no more keeping.
      const kept = Object.values(put).filter(({ id }) => !find(action.data, id) && find(withPut, id));
      return { board: putMoving(withPut, moving), moving, put: Object.fromEntries(kept.map((card) => [card.id, card])) };
    }
  }
}

/** Where the keyboard takes a held card: to the next status as it is seen, so from right to left in Arabic. Null: no further. */
export function nextStatus(from: LeadStatus, key: string, rtl: boolean): LeadStatus | null {
  const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[key];
  return (step && HAND_STATUSES[HAND_STATUSES.indexOf(from) + step]) || null;
}

/** A held card on a phone: small, and so far above the finger that the target under it can be read. */
export const CHIP = { width: 200, height: 40, gap: 32, edge: 8 };
/** Where it is drawn: over the finger, but never off the screen. */
export const chipPlace = (finger: { x: number; y: number }, screenWidth: number) => ({
  x: Math.min(Math.max(finger.x - CHIP.width / 2, CHIP.edge), screenWidth - CHIP.edge - CHIP.width),
  y: Math.max(finger.y - CHIP.gap - CHIP.height, CHIP.edge),
});
