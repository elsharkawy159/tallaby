import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({ requireSeller: vi.fn(), contactFreelancer: vi.fn() }));

class FakeAccessError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

vi.mock("@/lib/auth/require-seller.server", () => ({
  requireSeller: mocks.requireSeller,
  isAccessError: (error: unknown) => error instanceof FakeAccessError,
}));
vi.mock("@workspace/lib/freelancers/server", () => ({ contactFreelancer: mocks.contactFreelancer }));

const { POST } = await import("./route");

const SELLER = "11111111-1111-4111-8111-111111111111";
const FREELANCER = "22222222-2222-4222-8222-222222222222";
const SERVICE = "33333333-3333-4333-8333-333333333333";
const WHATSAPP = "https://wa.me/201001234567?text=hi";

const fields = { channel: "whatsapp", freelancerId: FREELANCER, serviceId: SERVICE, message: "hi" };

function post(form: Record<string, string>, headers: Record<string, string> = { "sec-fetch-site": "same-origin" }) {
  return POST(
    new NextRequest("https://dashboard.tallaby.com/api/freelancers/contact", { method: "POST", body: new URLSearchParams(form), headers }),
  );
}

const pathOf = (response: Response) => {
  const url = new URL(response.headers.get("location")!);
  return url.pathname + url.search;
};

describe("POST /api/freelancers/contact", () => {
  let seller = 0;

  beforeEach(() => {
    vi.resetAllMocks();
    // A seller of its own for each test: the hourly limit is per seller.
    mocks.requireSeller.mockResolvedValue({ sellerId: `${SELLER}-${(seller += 1)}` });
    mocks.contactFreelancer.mockResolvedValue({ success: true, url: WHATSAPP });
  });

  it("opens WhatsApp for the signed-in seller and never the one the form names", async () => {
    mocks.requireSeller.mockResolvedValue({ sellerId: SELLER });
    const response = await post({ ...fields, sellerId: "44444444-4444-4444-8444-444444444444" });
    expect(response.status).toBe(303);
    expect(response.headers.get("location")).toBe(WHATSAPP);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(mocks.contactFreelancer).toHaveBeenCalledWith(SELLER, { freelancerId: FREELANCER, serviceId: SERVICE, channel: "whatsapp", message: "hi" });
  });

  it("contacts from a profile without a service", async () => {
    const { serviceId: _serviceId, ...profile } = fields;
    expect((await post(profile)).headers.get("location")).toBe(WHATSAPP);
    expect(mocks.contactFreelancer).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ serviceId: null }));
  });

  it("sends a signed-out visitor to the login page and a user without a store to sign-up", async () => {
    mocks.requireSeller.mockRejectedValue(new FakeAccessError("unauthorized"));
    const signedOut = await post(fields);
    expect([signedOut.status, pathOf(signedOut)]).toEqual([303, "/login"]);
    mocks.requireSeller.mockRejectedValue(new FakeAccessError("no_seller"));
    expect(pathOf(await post(fields))).toBe("/signup");
    expect(mocks.contactFreelancer).not.toHaveBeenCalled();
  });

  it.each(["phone", "email", "sms", ""])("refuses the channel %j", async (channel) => {
    expect((await post({ ...fields, channel })).status).toBe(400);
    expect(mocks.contactFreelancer).not.toHaveBeenCalled();
  });

  it("refuses a form from another site", async () => {
    expect((await post(fields, { "sec-fetch-site": "cross-site" })).status).toBe(403);
    expect(mocks.requireSeller).not.toHaveBeenCalled();
  });

  it("goes back to the list, in the seller's language, when the freelancer is gone", async () => {
    mocks.contactFreelancer.mockResolvedValue({ success: false, error: "not_found" });
    const response = await post(fields, { "sec-fetch-site": "same-origin", cookie: "locale=en" });
    expect([response.status, pathOf(response)]).toEqual([303, "/en/freelancers?notice=gone"]);
  });

  it("stops one seller from collecting every number", async () => {
    mocks.requireSeller.mockResolvedValue({ sellerId: SELLER });
    const answers = [];
    for (let i = 0; i < 40; i += 1) answers.push(await post(fields));
    expect(answers[5]!.headers.get("location")).toBe(WHATSAPP);
    expect(pathOf(answers.at(-1)!)).toBe("/freelancers?notice=busy");
    expect(mocks.contactFreelancer.mock.calls.length).toBeLessThan(40);
  });
});
