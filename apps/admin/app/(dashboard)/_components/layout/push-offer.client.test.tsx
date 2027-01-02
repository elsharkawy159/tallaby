// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PushDevice } from "@/lib/push/push-device.client";

const mocks = vi.hoisted(() => ({ usePushDevice: vi.fn(), turnOnAlerts: vi.fn(), online: null as number | null }));
vi.mock("@/lib/push/push-device.client", () => ({
  usePushDevice: mocks.usePushDevice,
  turnOnAlerts: mocks.turnOnAlerts,
  useKeepDeviceSaved: vi.fn(),
}));
vi.mock("./notifications-live.client", () => ({ useLiveNotifications: () => ({ online: mocks.online }) }));

const { PushOfferCard, PushOfferRow } = await import("./push-offer.client");
const { OnlineNow } = await import("./online-now.client");

const ready = (on: boolean, permission: NotificationPermission): PushDevice => ({ kind: "ready", on, permission, endpoint: on ? "https://push" : null });

let root: Root;
let box: HTMLElement;
const show = async (node: React.ReactNode) => {
  await act(async () => root.render(node));
  return box.textContent;
};
const click = (label: string) =>
  act(async () => [...box.querySelectorAll("button")].find((button) => button.textContent === label)!.click());

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const saved = new Map<string, string>();
  vi.stubGlobal("localStorage", { getItem: (key: string) => saved.get(key) ?? null, setItem: (key: string, value: string) => saved.set(key, value) });
  box = document.createElement("div");
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  vi.unstubAllGlobals();
});

describe("turning on alerts (F-215g)", () => {
  it("is offered only while alerts are off and can be turned on", async () => {
    for (const [device, offered] of [
      [{ kind: "checking" }, false],
      [{ kind: "unsupported" }, false],
      [ready(true, "granted"), false],
      [ready(false, "denied"), false],
      [ready(false, "default"), true],
      [ready(false, "granted"), true],
    ] as [PushDevice, boolean][]) {
      mocks.usePushDevice.mockReturnValue(device);
      expect(Boolean(await show(<PushOfferCard publicKey="key" />))).toBe(offered);
      expect(Boolean(await show(<PushOfferRow publicKey="key" />))).toBe(offered);
    }
  });

  it("starts from the card's button, and Not now hides the card on this device", async () => {
    mocks.usePushDevice.mockReturnValue(ready(false, "default"));
    mocks.turnOnAlerts.mockResolvedValue({ ok: true });
    await show(<PushOfferCard publicKey="key" />);
    await click("Turn on alerts");
    expect(mocks.turnOnAlerts).toHaveBeenCalledExactlyOnceWith("key");
    await click("Not now");
    expect(box.textContent).toBe("");
    expect(await show(<PushOfferCard key="next visit" publicKey="key" />)).toBe("");
  });
});

describe("people online (F-215h)", () => {
  it("shows a number only when it is known", async () => {
    mocks.online = null;
    expect(await show(<OnlineNow />)).toBe("");
    mocks.online = 1;
    await show(<OnlineNow key="one" />);
    expect(box.querySelector("[role=status]")!.getAttribute("aria-label")).toBe("1 person on dashboard.tallaby.com now");
  });
});
