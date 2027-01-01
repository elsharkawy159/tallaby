// @vitest-environment jsdom
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

/** The forms of a lead in a page: what stays in them, what they say, and where the focus is. The server is stubbed. */
const actions = vi.hoisted(() => ({ addLead: vi.fn(), saveLead: vi.fn(), setLeadStatus: vi.fn(), recordContact: vi.fn(), giveLeads: vi.fn(), changeLeads: vi.fn() }));
vi.mock("@/actions/leads", () => actions);
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>, useRouter: () => ({ push: vi.fn() }) }));
const toast = vi.hoisted(() => ({ success: vi.fn(), info: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

import { AddLead } from "./add-lead.client";
import { ManyLeads, PickLead } from "./bulk.client";
import { LeadDetails } from "./lead-details.client";
import { LeadStatusForm } from "./lead-status.client";
import { RecordContact } from "./record-contact.client";
import type { LeadFacts } from "./leads.lib";

const today = "2027-01-10";
const lead: LeadFacts = {
  id: "1", businessName: "Hoda Shop", contactName: null, email: "hoda@example.test", phone: null, phoneKey: null, industry: null, city: null, status: "interested", nextFollowUp: null, merchant: null, forgotten: false, mine: true, owner: null,
  score: null, website: null, socialLinks: [], source: null, note: null, phoneOfMerchant: false, inviteState: null, lastContactedAt: null, createdAt: "2027-01-01T10:00:00Z", updatedAt: "1",
};
let root: Root;

beforeAll(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  Element.prototype.scrollIntoView = () => {};
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never;
});
beforeEach(() => {
  vi.clearAllMocks();
  root = createRoot(document.body.appendChild(document.createElement("div")));
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});

const draw = (page: ReactElement, locale: "ar" | "en" = "en") =>
  act(async () => root.render(<NextIntlClientProvider locale={locale} timeZone="Africa/Cairo" messages={(locale === "ar" ? ar : en) as never}>{page}</NextIntlClientProvider>));
const field = (name: string) => document.querySelector<HTMLInputElement>(`[name="${name}"]`)!;
const button = (words: string) => [...document.querySelectorAll("button")].find((one) => one.textContent?.trim() === words)!;
const press = (element: HTMLElement) => act(async () => element.click());
const say = () => document.body.textContent!;
/** As typing does: React listens to the input's own event. */
const type = (name: string, value: string) =>
  act(async () => {
    const element = field(name);
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), "value")!.set!.call(element, value);
    element.dispatchEvent(new Event(element.tagName === "SELECT" ? "change" : "input", { bubbles: true }));
  });
const contact = (values: Partial<LeadFacts> = {}, kind: "call" | "note" = "call") => <RecordContact lead={{ ...lead, ...values }} today={today} kind={kind} opened={false} onClose={() => {}} />;
const sent = () => actions.recordContact.mock.calls.map(([input]) => input);

describe("recording a contact", () => {
  beforeEach(() => actions.recordContact.mockResolvedValue({ error: "generic" }));

  it("says what happens to a follow-up that is due, by kind of contact, in both languages (ruling L-25)", async () => {
    for (const [locale, { team }] of [["en", en], ["ar", ar]] as const) {
      const words = team.leads.contact;
      const start = (text: string) => text.split("{date}")[0]!;
      for (const nextFollowUp of ["2027-01-08", today]) {
        await draw(contact({ nextFollowUp }), locale);
        await type("kind", "call");
        expect(say()).toContain(start(words.dueContact));
        expect(say()).not.toContain(words.nextNote);
        await type("kind", "note");
        expect(say()).toContain(start(words.dueNote));
        expect(say()).not.toContain(start(words.dueContact));
        expect(say()).not.toContain(words.nextNote);
      }
      for (const nextFollowUp of [null, "2027-01-12"]) {
        await draw(contact({ nextFollowUp }), locale);
        expect(say()).toContain(words.nextNote);
      }
    }
  });

  it("a day nobody touched isn't sent, also when the page comes again with another one", async () => {
    await draw(contact({ nextFollowUp: "2027-01-12" }));
    expect(field("nextFollowUp").value).toBe("2027-01-12");
    await draw(contact({ nextFollowUp: "2027-01-17", updatedAt: "2" }));
    expect(field("nextFollowUp").value, "as it is saved now").toBe("2027-01-17");
    await press(button("Save the contact"));
    expect(sent()[0]).not.toHaveProperty("nextFollowUp");
    await type("nextFollowUp", "");
    await press(button("Save the contact"));
    expect(sent()[1]).toMatchObject({ nextFollowUp: null });
    await type("nextFollowUp", "2027-01-20");
    await press(button("Save the contact"));
    expect(sent()[2]).toMatchObject({ nextFollowUp: "2027-01-20" });
  });

  it("a day that was picked and cleared again is no change, so a manager's new day stays", async () => {
    await draw(contact());
    await type("nextFollowUp", "2027-01-20");
    await type("nextFollowUp", "");
    await draw(contact({ nextFollowUp: "2027-01-17", updatedAt: "2" }));
    expect(field("nextFollowUp").value).toBe("2027-01-17");
    await press(button("Save the contact"));
    expect(sent()[0]).not.toHaveProperty("nextFollowUp");
    // Seen and cleared, it goes.
    await type("nextFollowUp", "");
    await press(button("Save the contact"));
    expect(sent()[1]).toMatchObject({ nextFollowUp: null });
  });

  it("the same when the manager's day came while another one was picked", async () => {
    await draw(contact());
    await type("nextFollowUp", "2027-01-20");
    await draw(contact({ nextFollowUp: "2027-01-17", updatedAt: "2" }));
    expect(field("nextFollowUp").value, "what was picked stays").toBe("2027-01-20");
    await type("nextFollowUp", "");
    expect(field("nextFollowUp").value).toBe("2027-01-17");
    await press(button("Save the contact"));
    expect(sent()[0]).not.toHaveProperty("nextFollowUp");
  });

  it("sent again unchanged it has the same key; changed, it is another contact", async () => {
    await draw(contact());
    await type("text", "Spoke");
    for (let n = 0; n < 2; n++) await press(button("Save the contact"));
    await type("text", "Spoke twice");
    await press(button("Save the contact"));
    const [first, again, other] = sent().map(({ entryKey }) => entryKey);
    expect(first).toMatch(/^[0-9a-f-]{36}$/);
    expect(again).toBe(first);
    expect(other).not.toBe(first);
  });

  it("what was typed is still there after every refusal", async () => {
    await draw(contact());
    await type("text", "Asks for a price");
    await type("nextFollowUp", "2027-01-20");
    for (const error of ["not_found", "busy", "generic", "invalid"]) {
      actions.recordContact.mockResolvedValue({ error });
      await press(button("Save the contact"));
      expect(document.querySelector("[role=alert]")).not.toBeNull();
      expect([field("text").value, field("nextFollowUp").value], error).toEqual(["Asks for a price", "2027-01-20"]);
    }
  });
});

describe("the details of a lead", () => {
  const page = (values: Partial<LeadFacts> = {}) => (
    <>
      <button id="outside">Outside</button>
      <LeadDetails lead={{ ...lead, ...values }} today={today} editing="email" onEdit={() => {}} />
    </>
  );

  it("starts at its field, and a save elsewhere on the page takes the focus nowhere", async () => {
    await draw(page());
    expect(document.activeElement).toBe(field("email"));
    document.getElementById("outside")!.focus();
    await draw(page({ updatedAt: "2", status: "contacted" }));
    expect(document.activeElement?.id).toBe("outside");
  });

  it("what was typed is still there after a refusal, and when somebody else saved", async () => {
    await draw(page());
    await type("note", "Likes calls");
    for (const error of ["not_found", "is_lead", "busy", "rate_limited", "generic", "changed"]) {
      actions.saveLead.mockResolvedValue({ error });
      await press(button(en.team.leads.lead.save));
      expect(document.querySelector("[role=alert]"), error).not.toBeNull();
      expect(field("note").value, error).toBe("Likes calls");
    }
    await draw(page({ updatedAt: "2", city: "Tanta", note: "Theirs" }));
    expect([field("note").value, field("city").value]).toEqual(["Likes calls", "Tanta"]);
  });

  it("a name or a contact that was emptied, and a day that passed, are refused before the server hears of it", async () => {
    await draw(page());
    for (const [name, value, back] of [["businessName", "", "Hoda Shop"], ["email", "", "hoda@example.test"], ["nextFollowUp", "2027-01-09", ""]] as const) {
      await type(name, value);
      await press(button(en.team.leads.lead.save));
      expect(field(name).getAttribute("aria-invalid"), name).toBe("true");
      await type(name, back);
    }
    expect(actions.saveLead).not.toHaveBeenCalled();
    await draw(page({ nextFollowUp: "2027-01-05", updatedAt: "2" }));
    await type("city", "Giza");
    actions.saveLead.mockResolvedValue({ error: "busy" });
    await press(button(en.team.leads.lead.save));
    expect(actions.saveLead, "a late day the lead has may stay").toHaveBeenCalledTimes(1);
  });
});

describe("adding a lead", () => {
  const words = en.team.leads.add;
  const isWrong = (name: string) => field(name).getAttribute("aria-invalid") === "true";
  const open = async () => {
    await draw(<AddLead today={today} />);
    await press(button(words.open));
  };

  it("an empty one never reaches the server, where it would use one of the day's tries", async () => {
    await open();
    await press(button(words.save));
    for (const name of ["businessName", "contactName", "phone", "email"]) expect(field(name).getAttribute("aria-invalid"), name).toBe("true");
    await type("contactName", "Hoda");
    expect(field("businessName").getAttribute("aria-invalid"), "one name is enough").not.toBe("true");
    await press(button(words.save));
    await type("email", "hoda@example.test");
    await type("nextFollowUp", "2027-01-09");
    await press(button(words.save));
    expect(field("nextFollowUp").getAttribute("aria-invalid")).toBe("true");
    expect(actions.addLead).not.toHaveBeenCalled();
    await type("nextFollowUp", today);
    actions.addLead.mockResolvedValue({ error: "busy" });
    await press(button(words.save));
    expect(actions.addLead).toHaveBeenCalledTimes(1);
  });

  it("one of a pair makes up for the other only where nothing was typed: a wrong email stays marked", async () => {
    await open();
    await type("businessName", "Glow");
    await type("email", "hoda@");
    await type("phone", "12");
    await press(button(words.save));
    expect([isWrong("phone"), isWrong("email")]).toEqual([true, true]);
    await type("phone", "01012345678");
    expect([isWrong("phone"), isWrong("email")]).toEqual([false, true]);
  });

  it("who can't open the lead in the way asks their manager; who can, opens it", async () => {
    await open();
    await type("businessName", "Glow");
    await type("phone", "01012345678");
    for (const leadId of [undefined, "other"]) {
      actions.addLead.mockResolvedValue({ error: "is_lead", leadId });
      await press(button(words.save));
      const alert = document.querySelector("[role=alert]")!;
      expect(alert.textContent!.includes("Ask your manager.")).toBe(!leadId);
      expect(alert.querySelector("a")?.getAttribute("href")).toBe(leadId && "/team/leads/other");
    }
  });

  it("what was typed is still there after every refusal", async () => {
    await open();
    await type("businessName", "Glow");
    await type("phone", "01012345678");
    for (const error of ["is_lead", "is_merchant", "daily_limit", "rate_limited", "invalid", "generic"]) {
      actions.addLead.mockResolvedValue({ error, ...(error === "invalid" && { fields: ["phone"] }) });
      await press(button(words.save));
      expect([field("businessName").value, field("phone").value], error).toEqual(["Glow", "01012345678"]);
    }
  });
});

it("a refused status speaks of no typed text", async () => {
  for (const [locale, { team }] of [["en", en], ["ar", ar]] as const) {
    await draw(<LeadStatusForm lead={lead} />, locale);
    for (const error of ["not_found", "busy", "system_status", "is_lead"] as const) {
      actions.setLeadStatus.mockResolvedValue({ error });
      await type("status", "contacted");
      await press(button(team.leads.status.save));
      expect(document.querySelector("[role=alert]")!.textContent!.trim()).toBe(team.leads.refused[error]);
    }
    expect(say()).not.toMatch(/typed|كتبت/);
    await type("status", "interested");
  }
});

it("a status is sent with the one the page showed, and one that is the same says so (M-5)", async () => {
  actions.setLeadStatus.mockResolvedValue({ error: "changed" });
  for (const [locale, { team }] of [["en", en], ["ar", ar]] as const) {
    vi.clearAllMocks();
    await draw(<LeadStatusForm lead={lead} />, locale);
    await type("status", "interested");
    await press(button(team.leads.status.save));
    expect(actions.setLeadStatus).not.toHaveBeenCalled();
    expect(toast.info).toHaveBeenCalledExactlyOnceWith(team.leads.status.same);
    await type("status", "contacted");
    await press(button(team.leads.status.save));
    expect(actions.setLeadStatus.mock.calls[0]![0]).toEqual({ leadId: "1", from: "interested", status: "contacted" });
    expect(document.querySelector("[role=alert]")!.textContent!.trim()).toBe(team.leads.refused.changed);
  }
});

it("a saved status leaves the focus on its button, and the menu shows it", async () => {
  await draw(<LeadStatusForm lead={lead} />);
  button(en.team.leads.status.save).focus();
  await draw(<LeadStatusForm lead={{ ...lead, status: "contacted" }} />);
  expect(document.activeElement).toBe(button(en.team.leads.status.save));
  expect(field("status").value).toBe("contacted");
});

it("giving leads evenly starts with who works now: not the manager, and nobody who starts later (ruling L-26)", async () => {
  const receiver = { open: 0, overdue: 0, startsOn: null, you: false };
  const people = [{ ...receiver, id: "me", name: "Manager", you: true }, { ...receiver, id: "mona", name: "Mona" }, { ...receiver, id: "later", name: "Later", startsOn: "2027-02-01" }];
  await draw(
    <ManyLeads rows={[lead]} people={people} today={today}>
      <PickLead lead={lead}>Hoda Shop</PickLead>
    </ManyLeads>,
  );
  await press(document.querySelector<HTMLElement>("label [role=checkbox]")!);
  await press(button(en.team.leads.assign.windowOpen));
  await press(document.querySelectorAll<HTMLElement>("input[type=radio]")[1]!);
  const ticked = [...document.querySelectorAll("fieldset label")].filter((label) => label.querySelector("[role=checkbox]")).map((label) => [label.querySelector("bdi")!.textContent!, label.querySelector("[role=checkbox]")!.getAttribute("aria-checked")]);
  expect(ticked.map(([, on]) => on)).toEqual(["false", "true", "false"]);
  actions.giveLeads.mockResolvedValue({ error: "busy" });
  await press(document.querySelector<HTMLElement>("form [type=submit]")!);
  expect(actions.giveLeads.mock.calls[0]![0]).toEqual({ leadIds: ["1"], to: { evenly: ["mona"] } });
});
