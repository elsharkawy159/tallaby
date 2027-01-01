// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

vi.mock("@/i18n/navigation", () => ({ Link: ({ children, ...props }: React.ComponentProps<"a">) => <a {...props}>{children}</a> }));
import { TeamMerchantsTable, type MerchantItem } from "./merchants-table";

const merchant: MerchantItem = {
  name: "Hoda Shop", deleted: false, stage: "paying", industry: "fashion", registeredAt: "2026-12-01T10:00:00Z", source: "employee_link", payment: "counted", paidAt: "2026-12-05T10:00:00Z", paidWith: "top_up",
  plan: "free", published: true, products: 3, orders: 2, lastActivityAt: null, leadId: "lead-1", contact: { phone: "01012345678", phoneKey: "201012345678", email: "hoda@example.test" },
};
let root: Root;
beforeAll(() => void Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }));
beforeEach(() => void (root = createRoot(document.body.appendChild(document.createElement("div")))));
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});
const draw = (values: Partial<MerchantItem>, locale: "ar" | "en" = "en") =>
  act(async () => root.render(<NextIntlClientProvider locale={locale} timeZone="Africa/Cairo" messages={(locale === "ar" ? ar : en) as never}><TeamMerchantsTable rows={[{ ...merchant, ...values }]} /></NextIntlClientProvider>));
const say = () => document.body.textContent;
const links = () => [...document.querySelectorAll("a")].map((a) => a.getAttribute("href"));

it("opens the lead, WhatsApp, a call and an email", async () => {
  await draw({});
  expect(links()).toEqual(["/team/leads/lead-1", "https://wa.me/201012345678", "tel:+201012345678", "mailto:hoda@example.test"]);
  await draw({ leadId: null, contact: null });
  expect(links()).toEqual([]);
});

it.each([["en", "Deleted account", "Paid, not counted for you"], ["ar", "حساب محذوف", "دفع، ولا يُحتسب لك"]] as const)("says in %s that an account was deleted, and that a payment isn't theirs", async (locale, deleted, elsewhere) => {
  await draw({ deleted: true, name: "", stage: null, industry: null, leadId: null, contact: null, payment: "elsewhere", paidAt: null, paidWith: null }, locale);
  expect(document.body.textContent).toContain(deleted);
  expect(document.body.textContent).toContain(elsewhere);
  expect(links()).toEqual([]);
});

it.each([["en", "Paid, not approved for you", "Paid less than the amount that counts"], ["ar", "دفع، ولم يُعتمد لك", "دفع أقل من المبلغ الذي يُحتسب"]] as const)("never says in %s that a payment that arrived wasn't approved, or wasn't made", async (locale, rejected, below) => {
  await draw({ payment: "rejected" }, locale);
  expect(say()).toContain(rejected);
  await draw({ payment: "below", paidAt: null, paidWith: null }, locale);
  expect(say()).toContain(below);
});

it("says nothing of payments for a deleted account that none is known of", async () => {
  await draw({ deleted: true, name: "", stage: null, contact: null, payment: "none", paidAt: null, paidWith: null });
  expect(say()).not.toContain(en.team.merchants.payments.none);
});

it("names the lead's link when the store has no name", async () => {
  await draw({ name: "" });
  expect(document.querySelector('a[href="/team/leads/lead-1"]')!.getAttribute("aria-label")).toBe(`See the lead ${en.stages.unnamed}`);
});
