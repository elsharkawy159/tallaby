// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import en from "@/messages/en.json";

/** The menu at the bottom of a phone, with what has no room behind "More". */
const at = vi.hoisted(() => ({ path: "/team" }));
vi.mock("@/i18n/navigation", () => ({
  Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a>,
  usePathname: () => at.path,
}));

import { BottomNav, GuideLink } from "./nav.client";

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

const draw = (path: string, role?: "specialist" | "manager") => {
  at.path = path;
  return act(async () => root.render(<NextIntlClientProvider locale="en" timeZone="Africa/Cairo" messages={en as never}><BottomNav role={role} /></NextIntlClientProvider>));
};
const more = () => document.querySelector<HTMLButtonElement>("nav button");
const press = (key: string) => act(async () => void document.activeElement!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const current = () => [...document.querySelectorAll("[aria-current]")].map((one) => [one.textContent, one.getAttribute("aria-current")]);

it.each([["en", ""], ["ar", "/ar"]])("the guide opens the docs in %s, in a new tab", async (locale, path) => {
  vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
  await act(async () => root.render(<NextIntlClientProvider locale={locale} timeZone="Africa/Cairo" messages={en as never}><GuideLink /></NextIntlClientProvider>));
  const link = document.querySelector("a")!;
  expect([link.textContent, link.getAttribute("href"), link.target]).toEqual(["Tallaby Guidance", `https://docs.tallaby.com${path}`, "_blank"]);
  vi.unstubAllEnvs();
});

it("a partner has five places and no More", async () => {
  await draw("/merchants");
  expect(document.querySelectorAll("nav a")).toHaveLength(5);
  expect(more()).toBeNull();
});

it("opens by keyboard, and closing it gives the focus back", async () => {
  await draw("/team", "specialist");
  expect(more()!.textContent).toBe(en.team.nav.more);
  more()!.focus();
  await press("Enter");
  const items = [...document.querySelectorAll<HTMLAnchorElement>('[role="menuitem"]')];
  expect(items.map((item) => item.getAttribute("href"))).toEqual(["/team/invites", "/team/requests", "/team/settings"]);
  expect(items).toContain(document.activeElement);
  await press("Escape");
  await vi.waitFor(() => expect(document.activeElement).toBe(more()));
  expect(document.querySelector('[role="menuitem"]')).toBeNull();
});

it("marks More when the page is one of those behind it, and the page itself once it is open", async () => {
  await draw("/team/requests", "manager");
  expect(current()).toEqual([[en.team.nav.more, "true"]]);
  more()!.focus();
  await press("Enter");
  expect(current()).toContainEqual([en.team.nav.requests, "page"]);
});

it("doesn't mark More for a page that has its own place", async () => {
  await draw("/team/merchants", "manager");
  expect(current()).toEqual([[en.team.nav.merchants, "page"]]);
});
