import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LeadErrorCode } from "@workspace/lib/sales/leads";

const now = vi.hoisted(() => ({ user: "login" as string | null, member: null as object | null }));
const calls = vi.hoisted(() => ({ createLead: vi.fn(), updateLead: vi.fn(), setLeadStatus: vi.fn(), logContact: vi.fn(), changeLeads: vi.fn(), assignLeads: vi.fn(), leadColumns: vi.fn(), listLeads: vi.fn(), getLead: vi.fn() }));
const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/session.server", () => ({ freshUserId: async () => now.user }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: log }));
vi.mock("@workspace/lib/sales/server", () => ({ getTeamMember: async () => now.member, ...calls }));

import { refresh } from "next/cache";
import { addLead, boardAgain, changeLeads, findCard, giveLeads, moreCards, moveLead, recordContact, saveLead, searchLeads, setLeadStatus } from "./leads";

const member = { id: "member-1", role: "specialist", status: "active", employed: true };
const viewer = { kind: "member", userId: "login" };
const leadId = "6f1c1c9e-8a53-4b7e-9d0e-2f3b1a4c5d6e";
/** Every action, as a page sends it. */
const ALL = {
  addLead: () => addLead({ businessName: "Hoda", phone: "01012345678" }),
  saveLead: () => saveLead({ leadId, seenAt: "x", city: "Giza" }),
  setLeadStatus: () => setLeadStatus({ leadId, from: "contacted", status: "interested" }),
  recordContact: () => recordContact({ leadId, kind: "call", entryKey: leadId }),
  searchLeads: () => searchLeads({ search: "Hoda", page: 1 }),
  moveLead: () => moveLead({ leadId, from: "new", status: "contacted" }),
  findCard: () => findCard({ leadId }),
  moreCards: () => moreCards({ status: "new", seen: [leadId], filters: { view: "all" } }),
  changeLeads: () => changeLeads({ leadIds: [leadId], status: "interested" }),
  boardAgain: () => boardAgain({ sizes: { new: 57 }, filters: {} }),
  giveLeads: () => giveLeads({ leadIds: [leadId], to: { memberId: "ali" } }),
};

describe("an employee's leads", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    calls.createLead.mockResolvedValue({ ok: true, leadId, updatedAt: "y", phoneOfMerchant: false });
    for (const call of [calls.updateLead, calls.setLeadStatus, calls.logContact]) call.mockResolvedValue({ ok: true, updatedAt: "y", status: "contacted" });
    calls.changeLeads.mockResolvedValue({ ok: true, changed: 1, refused: [] });
    calls.assignLeads.mockResolvedValue({ ok: true, moved: 1, skipped: 0 });
    calls.leadColumns.mockResolvedValue({ new: { rows: [], total: 0 } });
    calls.getLead.mockResolvedValue(null);
    calls.listLeads.mockResolvedValue({ rows: [], total: 0, counts: {} });
    Object.assign(now, { user: "login", member });
  });

  it("each function hears the login of the session, and the page only what it needs", async () => {
    expect(await ALL.addLead()).toEqual({ error: null, leadId });
    expect(await ALL.saveLead()).toEqual({ error: null, updatedAt: "y" });
    expect(await ALL.setLeadStatus()).toEqual({ error: null });
    expect(await ALL.recordContact()).toEqual({ error: null });
    expect(await ALL.searchLeads()).toEqual({ error: null, rows: [], total: 0, page: 1, pages: 1 });
    for (const call of [calls.createLead, calls.updateLead, calls.setLeadStatus, calls.logContact, calls.listLeads]) expect(call.mock.calls.map(([who]) => who)).toEqual([viewer]);
    expect(calls.setLeadStatus, "with the status the page showed").toHaveBeenCalledWith(viewer, { leadId, from: "contacted", status: "interested" });
    expect(refresh, "a search changes no page").toHaveBeenCalledTimes(4);
  });

  it("a move, many at once and giving leads run as the same login, never as one the browser names", async () => {
    expect(await ALL.moveLead()).toEqual({ error: null });
    expect(await ALL.changeLeads()).toEqual({ error: null, changed: 1, refused: [] });
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(await ALL.findCard()).toEqual({ error: null, card: null });
    expect(await ALL.moreCards()).toEqual({ error: null, cards: [], total: 0 });
    expect(refresh, "reading changes no page").toHaveBeenCalledTimes(2);
    for (const call of [calls.setLeadStatus, calls.changeLeads, calls.getLead, calls.leadColumns]) expect(call.mock.calls.map(([who]) => who)).toEqual([viewer]);
    expect(calls.setLeadStatus.mock.calls[0]![1]).toEqual({ leadId, from: "new", status: "contacted" });
    expect(calls.leadColumns.mock.calls[0]![1], "their own, unless they ask for the team").toMatchObject({ ownerId: "member-1", status: "new", seen: [leadId] });
  });

  it("only a manager gives leads, and their team's are the ones of their own record", async () => {
    expect(await ALL.giveLeads()).toEqual({ error: "not_allowed" });
    expect(calls.assignLeads).not.toHaveBeenCalled();
    now.member = { ...member, role: "manager" };
    expect(await ALL.giveLeads()).toEqual({ error: null, moved: 1, skipped: 0 });
    await giveLeads({ leadIds: [leadId], to: "team" });
    await giveLeads({ leadIds: [leadId], to: { evenly: ["ali", "mona"] } });
    expect(calls.assignLeads.mock.calls).toEqual([{ memberId: "ali" }, { teamManagerId: "member-1" }, { evenly: ["ali", "mona"] }].map((to) => [viewer, { leadIds: [leadId], to }]));
  });

  it("no more than 100 different leads are given at once, whatever the page sends", async () => {
    now.member = { ...member, role: "manager" };
    const ids = Array.from({ length: 101 }, (_, n) => `lead-${n}`);
    for (const to of [{ memberId: "ali" }, { evenly: ["ali", "mona"] }, "team" as const]) expect(await giveLeads({ leadIds: ids, to })).toEqual({ error: "too_many" });
    expect(calls.assignLeads).not.toHaveBeenCalled();
    expect(await giveLeads({ leadIds: [...ids.slice(1), ids[1]!], to: "team" }), "100, one of them twice").toMatchObject({ error: null });
  });

  it("the board read again asks for as many as were shown, and brings no page", async () => {
    calls.leadColumns.mockResolvedValue({ new: { rows: [], total: 0 } });
    expect(await ALL.boardAgain()).toEqual({ error: null, board: { new: { cards: [], total: 0 } } });
    expect(calls.leadColumns.mock.calls).toEqual([[viewer, expect.objectContaining({ ownerId: "member-1", sizes: { new: 57 } })]]);
    expect(refresh).not.toHaveBeenCalled();
  });

  it("a refused move answers the card as it is saved now, and brings the page again", async () => {
    calls.getLead.mockResolvedValue({ id: leadId, businessName: "Hoda", contactName: null, status: "interested", nextFollowUp: null, merchant: null, forgotten: false, owner: { id: "member-1", name: "Me" }, email: "hoda@example.test", phone: "01012345678", phoneKey: "201012345678", history: [] });
    calls.setLeadStatus.mockResolvedValue({ ok: false, error: "changed" });
    const card = { id: leadId, businessName: "Hoda", contactName: null, status: "interested", nextFollowUp: null, merchant: null, forgotten: false, mine: true, owner: null };
    expect(await ALL.moveLead(), "without a contact").toEqual({ error: "changed", card });
    calls.setLeadStatus.mockResolvedValue({ ok: false, error: "is_lead", whose: "another" });
    expect(await ALL.moveLead()).toEqual({ error: "is_lead", card });
    calls.getLead.mockResolvedValue(null);
    calls.setLeadStatus.mockResolvedValue({ ok: false, error: "not_found" });
    expect(await ALL.moveLead()).toEqual({ error: "not_found", card: null });
    expect(refresh).toHaveBeenCalledTimes(3);
  });

  it.each([
    ["signed_out", { user: null }],
    ["team_closed", { member: null }],
    ["team_closed", { member: { ...member, status: "ended" } }],
    ["team_paused", { member: { ...member, status: "paused" } }],
  ])("%s: nothing runs", async (error, state) => {
    Object.assign(now, state);
    if (now.member) Object.assign(now.member, { role: "manager" });
    for (const run of Object.values(ALL)) expect(await run()).toEqual({ error });
    expect(Object.values(calls).flatMap((call) => call.mock.calls)).toEqual([]);
  });

  it("a refusal says why and takes no page away; only one changed by somebody else brings the page again", async () => {
    for (const error of ["not_found", "invalid", "is_lead", "is_merchant", "busy", "system_status", "daily_limit"] satisfies LeadErrorCode[]) {
      calls.updateLead.mockResolvedValue({ ok: false, error, fields: ["phone"], whose: "another" });
      expect(await ALL.saveLead()).toEqual({ error, fields: ["phone"] });
    }
    calls.createLead.mockResolvedValue({ ok: false, error: "is_lead", whose: "yours", leadId });
    expect(await ALL.addLead()).toEqual({ error: "is_lead", leadId });
    expect(refresh).not.toHaveBeenCalled();
    calls.updateLead.mockResolvedValue({ ok: false, error: "changed" });
    expect(await ALL.saveLead()).toEqual({ error: "changed" });
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("adding and editing share a hundred tries a day, saved or not, each person by themselves", async () => {
    now.user = "many";
    calls.updateLead.mockResolvedValue({ ok: false, error: "is_lead" });
    for (let index = 0; index < 50; index++) expect([(await ALL.addLead()).error, (await ALL.saveLead()).error]).toEqual([null, "is_lead"]);
    expect([await ALL.addLead(), await ALL.saveLead()]).toEqual([{ error: "rate_limited" }, { error: "rate_limited" }]);
    expect(calls.createLead.mock.calls.length + calls.updateLead.mock.calls.length).toBe(100);
    expect(await ALL.recordContact(), "their work goes on").toEqual({ error: null });
    now.user = "other";
    expect(await ALL.addLead()).toMatchObject({ error: null });
  });

  it("what fails is logged without what was typed or searched", async () => {
    for (const call of Object.values(calls)) call.mockRejectedValue(new Error("database"));
    now.member = { ...member, role: "manager" };
    for (const run of Object.values(ALL)) expect(await run()).toEqual({ error: "generic" });
    expect(log).toHaveBeenCalledTimes(Object.keys(ALL).length);
    for (const secret of ["Hoda", "01012345678", "Giza"]) expect(JSON.stringify(log.mock.calls)).not.toContain(secret);
  });
});
