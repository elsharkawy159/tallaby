import { beforeEach, expect, it, vi } from "vitest";

/** When a page of leads comes again after an action. The database is stubbed. */
const calls = vi.hoisted(() => ({ hasGrant: vi.fn(), setLeadStatus: vi.fn(), updateLead: vi.fn() }));
const revalidatePath = vi.hoisted(() => vi.fn());
vi.mock("next/cache", () => ({ revalidatePath }));
vi.mock("@workspace/db", () => ({ db: {} }));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));
vi.mock("@workspace/lib/sales/server", () => calls);
vi.mock("../../_lib/saas-admin.server", () => ({ adminActorId: async () => "admin" }));

import { setLeadStatusAction } from "./leads.server";

beforeEach(() => {
  vi.clearAllMocks();
  calls.hasGrant.mockResolvedValue(true);
});

it("comes again when it was saved, and when somebody else was first", async () => {
  const input = { leadId: "1", from: "interested", status: "contacted" } as const;
  for (const [answer, times] of [[{ ok: true, updatedAt: "2" }, 1], [{ ok: false, error: "changed" }, 1], [{ ok: false, error: "busy" }, 0]] as const) {
    revalidatePath.mockClear();
    calls.setLeadStatus.mockResolvedValue(answer);
    expect(await setLeadStatusAction(input)).toEqual(answer);
    expect(calls.setLeadStatus).toHaveBeenLastCalledWith({ kind: "admin", userId: "admin" }, input);
    expect(revalidatePath).toHaveBeenCalledTimes(times);
  }
});
