import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthUnreachable } from "@/lib/auth/unreachable.lib";

const now = vi.hoisted(() => ({ user: "a" as string | null, outage: false, partner: {} as object | null, answer: {} as object, throws: false }));
const calls = vi.hoisted(() => ({ submitIdentityCheck: vi.fn(), signIdentityUploads: vi.fn(), logServerError: vi.fn() }));
vi.mock("@/lib/auth/session.server", () => ({
  sessionUserId: async () => "only the token was read",
  freshUserId: async () => {
    if (now.outage) throw new AuthUnreachable();
    return now.user;
  },
}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
vi.mock("@workspace/db/log", () => ({ logServerError: calls.logServerError }));
vi.mock("@workspace/lib/partners/server", () => ({ getPartner: async () => now.partner }));
vi.mock("@workspace/lib/identity/server", () => ({
  signIdentityUploads: calls.signIdentityUploads,
  submitIdentityCheck: calls.submitIdentityCheck.mockImplementation(async () => {
    if (now.throws) throw new Error("database");
    return now.answer;
  }),
}));

import { signIdPhotos, submitId } from "./identity";

const active = { status: "active", termsAccepted: true };
const CHECK = "0b0e7c1a-6a53-4f0e-9d52-3f2f5a1c9e10";
const INPUT = { checkId: CHECK, legalName: "Mona Said", idType: "national_id", photos: { front: "image/jpeg", back: "image/jpeg" } } as const;
const PHOTOS = { idType: "passport", photos: { front: { type: "image/jpeg", size: 1000 } } } as const;
let person = 0;

describe("submitId", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.clearAllMocks();
    Object.assign(now, { user: `p${++person}`, outage: false, partner: active, answer: { success: true }, throws: false });
  });

  it("sends the ID of the partner of the session, whatever the page sends along", async () => {
    expect(await submitId({ ...INPUT, partnerId: "someone-else" } as typeof INPUT)).toEqual({ error: null });
    expect(calls.submitIdentityCheck).toHaveBeenCalledExactlyOnceWith(now.user, "partners", expect.anything());
  });

  it.each([
    ["signed_out", { user: null }],
    ["suspended", { partner: { ...active, status: "suspended" } }],
    ["closed", { partner: { ...active, status: "closed" } }],
    ["unavailable", { outage: true }],
  ])("answers %s and sends nothing", async (error, state) => {
    Object.assign(now, state);
    expect(await submitId(INPUT)).toEqual({ error });
    expect(calls.submitIdentityCheck).not.toHaveBeenCalled();
    expect(await signIdPhotos(PHOTOS)).toEqual({ error });
    expect(calls.signIdentityUploads).not.toHaveBeenCalled();
  });

  it.each([
    ["invalid_input", "invalid_input"],
    ["pending", "id_pending"],
    ["verified", "id_verified"],
    ["photo_missing", "upload_failed"],
    ["photo_invalid", "photo_type"],
  ])("says %s as %s", async (error, expected) => {
    now.answer = { success: false, error };
    expect(await submitId(INPUT)).toEqual({ error: expected });
  });

  it("neither answers with the name nor logs it", async () => {
    now.throws = true;
    const answers = [await submitId(INPUT)];
    now.throws = false;
    answers.push(await submitId(INPUT));
    expect(answers).toEqual([{ error: "generic" }, { error: null }]);
    expect(calls.logServerError).toHaveBeenCalledOnce();
    expect(JSON.stringify([answers, calls.logServerError.mock.calls])).not.toMatch(/Mona/);
  });

  it("gives upload addresses in the folder of the partner of the session", async () => {
    calls.signIdentityUploads.mockResolvedValue({ success: true, checkId: CHECK, uploads: [] });
    expect(await signIdPhotos(PHOTOS)).toEqual({ error: null, checkId: CHECK, uploads: [] });
    expect(calls.signIdentityUploads).toHaveBeenCalledExactlyOnceWith(now.user, PHOTOS);
    calls.signIdentityUploads.mockResolvedValue({ success: false, error: "upload_failed" });
    expect(await signIdPhotos(PHOTOS)).toEqual({ error: "upload_failed" });
  });

  it("stops after five tries", async () => {
    for (let i = 0; i < 5; i++) expect(await submitId(INPUT)).toEqual({ error: null });
    expect(await submitId(INPUT)).toEqual({ error: "rate_limited" });
  });
});
