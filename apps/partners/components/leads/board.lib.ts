/** The board of leads without the browser (ROADMAP.md F-202d): what a move does to it until the server answers. */
import { HAND_STATUSES, LEAD_STATUSES, type LeadStatus } from "@workspace/lib/sales/leads";
import type { LeadItem } from "./leads.lib";

/** What a card shows. Phones and emails are on the lead's page. */
export type LeadCard = Pick<LeadItem, "id" | "businessName" | "contactName" | "status" | "nextFollowUp" | "merchant" | "forgotten" | "mine" | "owner">;
export type BoardColumn = { cards: LeadCard[]; total: number };
export type BoardData = Record<LeadStatus, BoardColumn>;

export const isHandStatus = (status: LeadStatus) => HAND_STATUSES.includes(status);
/** The system's statuses give no card away. */
export const mayMove = ({ status, forgotten }: Pick<LeadCard, "status" | "forgotten">) => !forgotten && isHandStatus(status);

/** A card that was moved and isn't saved yet, with where it was. */
type Moving = { before: LeadCard; at: number; to: LeadStatus };
export type BoardState = { board: BoardData; moving: Record<string, Moving> };
export const boardState = (board: BoardData): BoardState => ({ board, moving: {} });

export type BoardAction =
  | { type: "move"; id: string; to: LeadStatus }
  | { type: "saved"; id: string }
  /** `now`: the card as it is saved; null: this person doesn't reach it any more; left out: nobody knows yet. */
  | { type: "refused"; id: string; now?: LeadCard | null }
  | { type: "more"; status: LeadStatus; column: BoardColumn }
  /** The page came again. */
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
  Object.entries(moving).reduce((now, [id, { to }]) => {
    const card = find(now, id);
    return card && card.status !== to ? place(now, { ...card, status: to }) : now;
  }, board);

/** The page's first cards, then those "Show more" had added, as far as there are so many. */
function refreshed(old: BoardData, fresh: BoardData): BoardData {
  const first = new Set(LEAD_STATUSES.flatMap((status) => fresh[status].cards.map(({ id }) => id)));
  return Object.fromEntries(
    LEAD_STATUSES.map((status) => {
      const { cards, total } = fresh[status];
      const added = cards.length < total && old[status].cards.length > cards.length ? old[status].cards.filter(({ id }) => !first.has(id)) : [];
      return [status, { cards: [...cards, ...added].slice(0, total), total }];
    }),
  ) as BoardData;
}

export function reduceBoard(state: BoardState, action: BoardAction): BoardState {
  const { board, moving } = state;
  switch (action.type) {
    case "move": {
      const card = find(board, action.id);
      if (!card || moving[card.id] || !mayMove(card) || !isHandStatus(action.to) || card.status === action.to) return state;
      const at = board[card.status].cards.indexOf(card);
      return { board: place(board, { ...card, status: action.to }), moving: { ...moving, [card.id]: { before: card, at, to: action.to } } };
    }
    case "saved": {
      const { [action.id]: _, ...others } = moving;
      return { board, moving: others };
    }
    case "refused": {
      const { [action.id]: was, ...others } = moving;
      const now = action.now === undefined ? was?.before : action.now;
      if (!now) return { board: remove(board, action.id), moving: others };
      const at = was?.before.status === now.status ? was.at : board[now.status].cards.findIndex(({ id }) => id === now.id);
      return { board: place(board, now, Math.max(0, at)), moving: others };
    }
    case "more": {
      const { status, column } = action;
      const own = board[status].cards;
      const added = column.cards.filter(({ id }) => !find(board, id));
      const leaving = Object.values(moving).filter(({ before, to }) => before.status === status && to !== status).length;
      const coming = Object.values(moving).filter(({ before, to }) => before.status !== status && to === status).length;
      return { board: { ...board, [status]: { cards: [...own, ...added], total: column.total - leaving + coming } }, moving };
    }
    case "fresh":
      return { board: putMoving(refreshed(board, action.data), moving), moving };
  }
}

/** Where the keyboard takes a held card: to the next status as it is seen, so from right to left in Arabic. Null: no further. */
export function nextStatus(from: LeadStatus, key: string, rtl: boolean): LeadStatus | null {
  const step = { ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1, ArrowDown: 1, ArrowUp: -1 }[key];
  return (step && HAND_STATUSES[HAND_STATUSES.indexOf(from) + step]) || null;
}
