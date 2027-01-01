import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const jobs = vi.hoisted(() => ({ repair: vi.fn(), origins: vi.fn(), payments: vi.fn(), leads: vi.fn(), credits: vi.fn(), empty: vi.fn(), trials: vi.fn(), invites: vi.fn(), mails: vi.fn(), chat: vi.fn(), housekeeping: vi.fn(), souq: vi.fn(), log: vi.fn() }));
vi.mock("@workspace/lib/webhooks/worker", () => ({ dispatchWebhookEvents: vi.fn(), purgeOldWebhookEvents: vi.fn() }));
vi.mock("@workspace/lib/whatsapp/server", () => ({ anyWhatsAppProviderConfigured: () => false, dispatchWhatsAppMessages: vi.fn() }));
vi.mock("@workspace/lib/partners/server", () => ({ repairMissingCommissions: jobs.repair, ringEndingTrials: jobs.trials }));
vi.mock("@workspace/lib/sales/server", () => ({ repairAcquisitions: jobs.origins, repairFirstPayments: jobs.payments, repairLeads: jobs.leads, approveDueCredits: jobs.credits, emptyOldInvites: jobs.empty }));
vi.mock("@workspace/db/log", () => ({ logServerError: jobs.log }));
vi.mock("../lib/emails/careers-email", () => ({ sendCareersEmails: async () => undefined }));
vi.mock("../lib/emails/merchant-invites", () => ({ sendInviteEmails: jobs.invites, checkInviteSettings: () => undefined }));
vi.mock("../lib/emails/partner-email", () => ({ sendPartnerEmails: jobs.mails }));
vi.mock("../lib/emails/talent-unread-email", () => ({ sendUnreadChatEmails: jobs.chat }));
vi.mock("../lib/outside-chat", () => ({ runOutsideChat: async () => undefined, runSiteReadings: async () => undefined }));
vi.mock("../lib/housekeeping", () => ({ runHousekeeping: jobs.housekeeping }));
vi.mock("../lib/souq-listing", () => ({ runSouqListingRefresh: jobs.souq }));

const { startBackgroundLoops } = await import("./loops");
const MINUTE = 60_000;

describe("background loops: Tallaby Partners", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  let loops: ReturnType<typeof startBackgroundLoops>;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("WHATSAPP_WORKER", "");
    vi.stubEnv("WEBHOOKS_WORKER", "");
    for (const job of Object.values(jobs)) job.mockReset().mockResolvedValue(undefined);
    jobs.repair.mockResolvedValue({ posted: 0 });
    jobs.origins.mockResolvedValue(0);
    jobs.payments.mockResolvedValue(0);
    jobs.leads.mockResolvedValue(0);
    jobs.credits.mockResolvedValue(0);
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    loops = startBackgroundLoops();
  });
  afterEach(async () => {
    await loops.stop();
    warn.mockRestore();
    vi.unstubAllEnvs();
    vi.useRealTimers();
  });

  it("emails every minute; the commission check 5 minutes after a start, then once a day", async () => {
    await vi.advanceTimersByTimeAsync(5 * MINUTE - 1);
    expect(jobs.mails).toHaveBeenCalledTimes(4);
    expect(jobs.invites).toHaveBeenCalledTimes(4);
    expect(jobs.repair).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(jobs.repair).toHaveBeenCalledOnce();
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE - 5 * MINUTE);
    expect(jobs.repair).toHaveBeenCalledTimes(2);
  });

  it("warns with the count only when a missed commission was added", async () => {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(warn).not.toHaveBeenCalled();
    jobs.repair.mockResolvedValue({ posted: 3 });
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE);
    expect(warn).toHaveBeenCalledExactlyOnceWith("[referrals] missed commissions added", { posted: 3 });
  });

  it("a failing check is logged and stops neither itself nor the others", async () => {
    jobs.repair.mockRejectedValue(new Error("db down"));
    jobs.mails.mockRejectedValue(new Error("db down"));
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE);
    expect(jobs.repair).toHaveBeenCalledTimes(2);
    expect(jobs.log).toHaveBeenCalledWith("referrals", "commission check failed", {}, expect.any(Error));
    expect(jobs.mails.mock.calls.length).toBeGreaterThan(1000);
    expect(jobs.housekeeping).toHaveBeenCalled();
    expect(jobs.souq).toHaveBeenCalled();
  });

  it("saves where merchants came from in the same daily check, also when the commissions fail", async () => {
    jobs.repair.mockRejectedValue(new Error("db down"));
    jobs.origins.mockResolvedValue(2);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(jobs.origins).toHaveBeenCalledOnce();
    expect(warn).toHaveBeenCalledExactlyOnceWith("[sales] missed merchant origins saved", { saved: 2 });
    jobs.origins.mockRejectedValue(new Error("db down"));
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE);
    expect(jobs.log).toHaveBeenCalledWith("sales", "merchant origin check failed", {}, expect.any(Error));
    expect(jobs.repair).toHaveBeenCalledTimes(2);
  });

  it("origins, commissions, first payments, credits, old invites, ending trials: in that order, whatever failed before", async () => {
    const order: string[] = [];
    // A partner found late has the merchant before the commissions are looked for.
    jobs.repair.mockImplementation(async () => (order.push("commissions"), { posted: 0 }));
    jobs.origins.mockImplementation(async () => void order.push("origins"));
    jobs.payments.mockImplementation(async () => order.push("payments"));
    jobs.credits.mockImplementation(async () => order.push("credits"));
    jobs.empty.mockImplementation(async () => order.push("invites"));
    jobs.trials.mockImplementation(async () => order.push("trials"));
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(order).toEqual(["origins", "commissions", "payments", "credits", "invites", "trials"]);
    expect(warn).toHaveBeenCalledExactlyOnceWith("[sales] missed first payments saved", { saved: 3 });
    for (const job of [jobs.origins, jobs.payments, jobs.credits, jobs.empty, jobs.trials]) job.mockRejectedValue(new Error("db down"));
    await vi.advanceTimersByTimeAsync(24 * 60 * MINUTE);
    expect(jobs.empty).toHaveBeenCalledTimes(2);
    expect(jobs.log).toHaveBeenCalledWith("sales", "emptying old invites failed", {}, expect.any(Error));
    expect(jobs.log).toHaveBeenCalledWith("referrals", "the bells of ending trials failed", {}, expect.any(Error));
    expect(jobs.credits).toHaveBeenCalledTimes(2);
    expect(jobs.log).toHaveBeenCalledWith("sales", "first payment check failed", {}, expect.any(Error));
    expect(jobs.log).toHaveBeenCalledWith("sales", "credit approval run failed", {}, expect.any(Error));
  });
});
