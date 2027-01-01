import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LeadErrorCode } from "@workspace/lib/sales/leads";

const now = vi.hoisted(() => ({ user: "login" as string | null, member: null as object | null }));
const calls = vi.hoisted(() => ({ createLead: vi.fn(), updateLead: vi.fn(), setLeadStatus: vi.fn(), logContact: vi.fn(), listLeads: vi.fn(), getLead: vi.fn() }));
const log = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth/session.server", () => ({ freshUserId: async () => now.user }));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: log }));
vi.mock("@workspace/lib/sales/server", () => ({ getTeamMember: async () => now.member, ...calls }));

import { refresh } from "next/cache";
import { addLead, recordContact, saveLead, searchLeads, setLeadStatus } from "./leads";

const member = { id: "member-1", role: "specialist", status: "active" };
const viewer = { kind: "member", userId: "login" };
const leadId = "6f1c1c9e-8a53-4b7e-9d0e-2f3b1a4c5d6e";
/** Every action, as a page sends it. */
const ALL = {
  addLead: () => addLead({ businessName: "Hoda", phone: "01012345678" }),
  saveLead: () => saveLead({ leadId, seenAt: "x", city: "Giza" }),
  setLeadStatus: () => setLeadStatus({ leadId, status: "interested" }),
  recordContact: () => recordContact({ leadId, kind: "call" }),
  searchLeads: () => searchLeads({ search: "Hoda", page: 1 }),
};

describe("an employee's leads", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    calls.createLead.mockResolvedValue({ ok: true, leadId, updatedAt: "y", phoneOfMerchant: false });
    for (const call of [calls.updateLead, calls.setLeadStatus, calls.logContact]) call.mockResolvedValue({ ok: true, updatedAt: "y", status: "contacted" });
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
    expect(refresh, "a search changes no page").toHaveBeenCalledTimes(4);
  });

  it.each([
    ["signed_out", { user: null }],
    ["team_closed", { member: null }],
    ["team_closed", { member: { ...member, status: "ended" } }],
    ["team_paused", { member: { ...member, status: "paused" } }],
  ])("%s: nothing runs", async (error, state) => {
    Object.assign(now, state);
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
    for (const run of Object.values(ALL)) expect(await run()).toEqual({ error: "generic" });
    expect(log).toHaveBeenCalledTimes(5);
    for (const secret of ["Hoda", "01012345678", "Giza"]) expect(JSON.stringify(log.mock.calls)).not.toContain(secret);
  });
});
