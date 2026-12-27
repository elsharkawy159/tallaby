import { beforeEach, describe, expect, it, vi } from "vitest";

const session = vi.hoisted(() => ({ userId: "a" as string | null }));
vi.mock("@/lib/auth/session.server", () => ({ sessionUserId: async () => session.userId }));
vi.mock("@workspace/lib/freelancers/server", () => ({
  signFreelancerUpload: async (userId: string) => ({ success: true, path: `${userId}/x.webp`, token: "signed" }),
}));
vi.mock("@workspace/db/log", () => ({ logServerError: vi.fn() }));

const photo = { type: "image/webp", size: 1000 };

describe("signImage", () => {
  beforeEach(() => {
    vi.stubEnv("REDIS_CACHE_URL", "");
    vi.useFakeTimers({ now: 1_000_000 });
    vi.resetModules();
    session.userId = "a";
  });

  it("stops one person after 100 pictures in a day, and says so", async () => {
    const { signImage } = await import("./images");
    for (let i = 0; i < 100; i++) expect((await signImage(photo)).error).toBeNull();
    expect(await signImage(photo)).toEqual({ error: "upload_limit" });
    vi.advanceTimersByTime(60 * 60_000);
    expect(await signImage(photo)).toEqual({ error: "upload_limit" });

    session.userId = "b";
    expect((await signImage(photo)).error).toBeNull();

    session.userId = "a";
    vi.advanceTimersByTime(23 * 60 * 60_000);
    expect((await signImage(photo)).error).toBeNull();
  });

  it("asks a signed-out visitor to sign in", async () => {
    session.userId = null;
    const { signImage } = await import("./images");
    expect(await signImage(photo)).toEqual({ error: "signed_out" });
  });
});
