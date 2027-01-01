// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

/** The steps of a person in the sales team: what is refused before the server hears of it. The server is stubbed. */
const actions = vi.hoisted(() => ({ personStepAction: vi.fn(), sendInvitationAction: vi.fn(), previewDaysAction: vi.fn() }));
vi.mock("../sales.server", () => actions);
vi.mock("./credit-change.client", () => ({ CreditChange: () => null }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import type { PersonPage } from "../_lib/sales-pages.server";
import { COPY } from "../_lib/sales.copy";
import { PersonSteps } from "./person-steps.client";

const page = { person: { id: "1", name: "Mona", email: "mona@example.test", status: "ended", joinedOn: "2026-01-01", endedOn: "2026-12-20" }, revision: "r", hasLogin: true, loginDeleted: false, teamSize: 0 } as unknown as PersonPage;
const text = COPY.actions.correct;
let root: Root;

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
});
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

it("counts an emoji of a reason as one character, as the server does", async () => {
  actions.personStepAction.mockResolvedValue({ ok: true });
  await act(async () => root.render(<PersonSteps page={page} today="2027-01-01" waiting={false} />));
  const press = (words: string) => act(async () => [...document.querySelectorAll("button")].filter((one) => one.textContent?.trim() === words).at(-1)!.click());
  const write = (value: string) =>
    act(async () => {
      const element = document.querySelector("textarea")!;
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(element, value);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    });
  await press(text.button);
  await write("🌸🌸");
  await press(text.button);
  expect(document.getElementById("step-reason-error")!.textContent).toBe(text.reasonShort);
  expect(actions.personStepAction).not.toHaveBeenCalled();
  await write("🌸🌸🌸");
  await press(text.button);
  expect(actions.personStepAction).toHaveBeenCalledTimes(1);
});
