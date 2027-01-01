// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";

/** The status of a lead in Admin: what is sent, and what is said when somebody else was first. The server is stubbed. */
const actions = vi.hoisted(() => ({ saveLeadAction: vi.fn(), setLeadStatusAction: vi.fn(), assignLeadsAction: vi.fn() }));
vi.mock("../leads.server", () => actions);
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }) }));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { LEADS_COPY } from "../../_lib/leads.copy";
import type { LeadPage } from "../_lib/leads-pages.server";
import { LeadRecord } from "./lead-record.client";

const page = {
  members: [],
  teams: [],
  lead: {
    id: "1", businessName: "Hoda Shop", contactName: null, email: "hoda@example.test", phone: null, phoneKey: null, industry: null, city: null, status: "interested", statusAt: "1", owner: null, team: null, nextFollowUp: null, merchant: null, forgotten: false,
    score: null, website: null, socialLinks: [], source: null, note: null, phoneOfMerchant: false, inviteId: null, inviteState: null, lastContactedAt: null, createdAt: "1", updatedAt: "1", history: [],
  },
} as unknown as LeadPage;
let root: Root;

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Object.assign(Element.prototype, { scrollIntoView() {}, hasPointerCapture: () => false, releasePointerCapture() {} });
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
});
beforeEach(() => {
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

it("a status is sent with the one the page showed, so a newer one isn't overwritten", async () => {
  actions.setLeadStatusAction.mockResolvedValue({ ok: false, error: "changed" });
  await act(async () => root.render(<LeadRecord page={page} />));
  const key = (element: Element, name: string) => act(async () => void element.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true })));
  await key(document.querySelector('[role="combobox"]')!, "Enter");
  await key([...document.querySelectorAll('[role="option"]')].find((one) => one.textContent === "Contacted")!, "Enter");
  expect(actions.setLeadStatusAction).toHaveBeenCalledExactlyOnceWith({ leadId: "1", from: "interested", status: "contacted" });
  expect(document.querySelector("[role=alert]")!.textContent, "the page came again by itself").toBe(LEADS_COPY.lead.statusChanged);
});
