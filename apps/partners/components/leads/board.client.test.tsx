// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { LEAD_STATUSES, type LeadStatus } from "@workspace/lib/sales/leads";
import en from "@/messages/en.json";

/** The board in a page: what the keyboard holds when the page comes again. The server is stubbed. */
vi.mock("@/actions/leads", () => ({ boardAgain: vi.fn(), findCard: vi.fn(), moreCards: vi.fn(), moveLead: vi.fn() }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), info: vi.fn(), error: vi.fn() } }));

import { Board } from "./board.client";
import type { BoardData, LeadCard } from "./board.lib";

const card = (id: string, status: LeadStatus = "new"): LeadCard => ({ id, status, businessName: id, contactName: null, nextFollowUp: null, merchant: null, forgotten: false, mine: true, owner: null });
const data = (...cards: LeadCard[]) =>
  Object.fromEntries(LEAD_STATUSES.map((status) => [status, { cards: cards.filter((one) => one.status === status), total: cards.filter((one) => one.status === status).length }])) as BoardData;
let root: Root;

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Element.prototype.scrollIntoView = () => {};
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
});
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const draw = (board: BoardData) =>
  act(async () =>
    root.render(
      <NextIntlClientProvider locale="en" timeZone="Africa/Cairo" messages={en as never}>
        <Board data={board} filters={{}} today="2027-01-10" withOwner={false} first="new" />
      </NextIntlClientProvider>,
    ),
  );
const handle = (id: string) => document.querySelector<HTMLElement>(`[data-lead="${id}"] [data-part="hold"]`)!;
const key = (element: HTMLElement, name: string) => act(async () => void element.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })));
/** While a card is held, the system's columns are dimmed. */
const isHolding = () => document.querySelector('[data-column="paid"]')!.className.includes("opacity-60");

it.each([
  ["is taken away", data(card("b"))],
  ["is in another column now", data(card("a", "interested"), card("b"))],
])("a held card that %s is held no more", async (_, next) => {
  await draw(data(card("a"), card("b")));
  handle("a").focus();
  await key(handle("a"), " ");
  expect(isHolding()).toBe(true);
  await draw(data(card("a"), card("b"), card("c")));
  expect(isHolding(), "another card came").toBe(true);
  await draw(next);
  expect(isHolding()).toBe(false);
  handle("b").focus();
  await key(handle("b"), " ");
  expect([isHolding(), handle("b").getAttribute("aria-pressed")]).toEqual([true, "true"]);
});
