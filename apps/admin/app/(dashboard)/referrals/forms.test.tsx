// @vitest-environment jsdom
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

/** The dialogs about a partner in a page: what an admin is asked first, and what stays when no answer comes. The server is stubbed. */
const actions = vi.hoisted(() => ({ previewPartnerTermsAction: vi.fn(), setPartnerTermsAction: vi.fn(), previewPartnerReopeningAction: vi.fn(), setPartnerStatusAction: vi.fn() }));
const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("./referrals.server", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn(), replace: vi.fn() }), usePathname: () => "/referrals", useSearchParams: () => new URLSearchParams() }));
vi.mock("sonner", () => ({ toast }));

import { PartnerStatusAction } from "./referrals.client";
import { PartnerTermsForm } from "./terms-form.client";

const NO_ANSWER = "Something went wrong. Check your connection and try again.";
const cut = () => Promise.reject(new TypeError("Failed to fetch"));
let root: Root;

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Element.prototype.scrollIntoView = () => {};
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
});
beforeEach(() => {
  vi.resetAllMocks();
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const draw = (page: ReactElement) => act(async () => root.render(page));
const buttons = (words: string) => [...document.querySelectorAll("button")].filter((one) => one.textContent?.trim() === words);
const press = (element: HTMLElement | null | undefined) => act(async () => element!.click());
const tick = () => document.querySelector<HTMLElement>('[role="checkbox"]');
const say = () => document.body.textContent!;
const write = (value: string) =>
  act(async () => {
    const element = [...document.querySelectorAll("textarea")].at(-1)!;
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(element, value);
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });

describe("reopening a closed partner", () => {
  const closed = <PartnerStatusAction partnerId="p" name="Omar" status="closed" />;
  const confirm = () => buttons("Reopen").at(-1)!;
  const shared = (rewardsBoth: number, rewardKey: string | null) => ({ success: true, preview: { rewardsBoth, rewardKey } });

  it("asks for a yes to the merchants that also count for an employee, and sends back exactly what it showed", async () => {
    actions.previewPartnerReopeningAction.mockResolvedValue(shared(2, "key"));
    actions.setPartnerStatusAction.mockResolvedValue({ success: true, message: "Partner reopened" });
    await draw(closed);
    await press(buttons("Reopen")[0]);
    expect(say()).toContain("This partner would earn again from 2 merchants that also count for an employee.");
    await write("They asked");
    expect(confirm().disabled).toBe(true);
    await press(tick());
    await press(confirm());
    expect(actions.setPartnerStatusAction).toHaveBeenCalledExactlyOnceWith({ partnerId: "p", status: "active", reason: "They asked", rewardBoth: "key" });
  });

  it("asks nothing when there are none, and never for a suspended one", async () => {
    actions.previewPartnerReopeningAction.mockResolvedValue(shared(0, null));
    await draw(closed);
    await press(buttons("Reopen")[0]);
    await write("They asked");
    expect([tick(), confirm().disabled]).toEqual([null, false]);

    actions.previewPartnerReopeningAction.mockClear();
    await draw(<PartnerStatusAction key="2" partnerId="p" name="Omar" status="suspended" />);
    await press(buttons("Reopen")[0]);
    await write("They asked");
    expect([tick(), confirm().disabled]).toEqual([null, false]);
    expect(actions.previewPartnerReopeningAction).not.toHaveBeenCalled();
  });

  it("counts again after a refusal, and the old yes is gone", async () => {
    actions.previewPartnerReopeningAction.mockResolvedValueOnce(shared(1, "old")).mockResolvedValueOnce(shared(3, "new"));
    actions.setPartnerStatusAction.mockResolvedValue({ success: false, error: "Nothing was saved" });
    await draw(closed);
    await press(buttons("Reopen")[0]);
    await write("They asked");
    await press(tick());
    await press(confirm());
    expect(say()).toContain("3 merchants");
    expect([tick()!.getAttribute("aria-checked"), confirm().disabled]).toEqual(["false", true]);
  });

  it("without a connection nothing can be saved blindly, and the reason stays", async () => {
    actions.previewPartnerReopeningAction.mockImplementationOnce(cut).mockResolvedValue(shared(0, null));
    actions.setPartnerStatusAction.mockImplementation(cut);
    await draw(closed);
    await press(buttons("Reopen")[0]);
    await write("They asked");
    expect(confirm().disabled).toBe(true);
    await press(buttons("Try again")[0]);
    await press(confirm());
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(NO_ANSWER);
    expect(document.querySelector("textarea")!.value).toBe("They asked");
  });
});

describe("a partner's terms", () => {
  const preview = { success: true, preview: { touched: 2, stops: 0, starts: 1, rewardsBoth: 1, rewardKey: "key" } };

  it("a cut connection keeps the dialog, the yes and the form's id, so the same form is sent again", async () => {
    actions.previewPartnerTermsAction.mockImplementationOnce(cut).mockResolvedValue(preview);
    actions.setPartnerTermsAction.mockImplementationOnce(cut).mockResolvedValue({ success: true, message: "Commission changed" });
    await draw(<PartnerTermsForm partnerId="p" name="Omar" terms={{ percent: 20, months: 12 }} />);
    await write("Agreed by phone");
    await press(buttons("Review and save")[0]);
    expect(toast.error).toHaveBeenLastCalledWith(NO_ANSWER);
    expect(document.querySelector("textarea")!.value).toBe("Agreed by phone");

    await press(buttons("Review and save")[0]);
    await press(tick());
    await press(buttons("Save")[0]);
    expect(toast.error).toHaveBeenCalledTimes(2);
    expect([tick()!.getAttribute("aria-checked"), actions.previewPartnerTermsAction.mock.calls.length]).toEqual(["true", 2]);
    await press(buttons("Save")[0]);
    const [first, second] = actions.setPartnerTermsAction.mock.calls.map(([input]) => input);
    expect(first).toMatchObject({ rewardBoth: "key", note: "Agreed by phone" });
    expect(second).toEqual(first);
    expect(buttons("Save")).toEqual([]);
  });

  it("an error that stays is said once, though the merchants are counted again", async () => {
    const gone = { success: false, error: "This partner no longer exists." };
    actions.previewPartnerTermsAction.mockResolvedValueOnce({ success: true, preview: { touched: 0, stops: 0, starts: 0, rewardsBoth: 0, rewardKey: null } }).mockResolvedValue(gone);
    actions.setPartnerTermsAction.mockResolvedValue(gone);
    await draw(<PartnerTermsForm partnerId="p" name="Omar" terms={{ percent: 20, months: 12 }} />);
    await write("Agreed by phone");
    await press(buttons("Review and save")[0]);
    await press(buttons("Save")[0]);
    expect(actions.previewPartnerTermsAction).toHaveBeenCalledTimes(2);
    expect(toast.error).toHaveBeenCalledExactlyOnceWith(gone.error);
  });
});
