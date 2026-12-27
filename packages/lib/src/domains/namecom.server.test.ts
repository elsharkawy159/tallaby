import { beforeEach, describe, expect, it, vi } from "vitest";

import { createNamecomClient, namecomConfig, NamecomError, resetNamecomThrottleForTests } from "./namecom.server";

const config = { baseUrl: "https://api.dev.name.com", username: "tallaby-test", token: "tok" };

function reply(status: number, body?: unknown) {
  return new Response(body === undefined ? null : JSON.stringify(body), { status });
}

beforeEach(() => resetNamecomThrottleForTests());

describe("namecomConfig", () => {
  it("needs all three variables and a name.com host", () => {
    expect(() => namecomConfig({})).toThrow(NamecomError);
    expect(() =>
      namecomConfig({ NAMECOM_API_BASE: "https://evil.example", NAMECOM_USERNAME: "u", NAMECOM_API_TOKEN: "t" }),
    ).toThrow(/not name\.com/);
    expect(
      namecomConfig({ NAMECOM_API_BASE: "https://api.name.com/", NAMECOM_USERNAME: "u", NAMECOM_API_TOKEN: "t" }).baseUrl,
    ).toBe("https://api.name.com");
  });
});

describe("requests", () => {
  it("sends basic auth, JSON and a literal colon path", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(200, { results: [] }));
    await createNamecomClient(config, fetchMock).checkAvailability(["faster.com"]);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(String(url)).toBe("https://api.dev.name.com/core/v1/domains:checkAvailability");
    expect(init.method).toBe("POST");
    expect(init.headers.Authorization).toBe(`Basic ${Buffer.from("tallaby-test:tok").toString("base64")}`);
    expect(init.headers["Content-Type"]).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ domainNames: ["faster.com"], purchaseType: "registration" });
  });

  it("sends the idempotency key on create and joins the endings with commas", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(reply(200, { order: 1, totalPaid: 10.99, domain: { domainName: "faster.com" } }))
      .mockResolvedValueOnce(reply(200, { pricing: [] }));
    const client = createNamecomClient(config, fetchMock);
    const contact = { firstName: "A", lastName: "B", address1: "x", city: "c", state: "s", zip: "1", country: "EG", phone: "+201001234567", email: "a@b.co" };
    await client.createDomain(
      {
        domainName: "faster.com",
        contacts: { registrant: contact, admin: contact, tech: contact, billing: contact },
        privacyEnabled: true,
        autorenewEnabled: false,
        locked: true,
        years: 1,
        purchasePrice: 10.99,
      },
      "order-1",
    );
    expect(fetchMock.mock.calls[0]![1].headers["X-Idempotency-Key"]).toBe("order-1");
    await client.tldPricing(["com", "net"]);
    expect(new URL(String(fetchMock.mock.calls[1]![0])).searchParams.getAll("tlds")).toEqual(["com,net"]);
  });
});

describe("errors", () => {
  it("marks create refusals as definite", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(400, { message: "Purchase price does not match" }));
    const error = await createNamecomClient(config, fetchMock)
      .createDomain({} as never, "k")
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NamecomError);
    expect((error as NamecomError).code).toBe("price_changed");
    expect((error as NamecomError).definite).toBe(true);
  });

  it("marks 402 as no credit", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(402, { message: "Payment failed" }));
    const error = (await createNamecomClient(config, fetchMock).createDomain({} as never, "k").catch((e: unknown) => e)) as NamecomError;
    expect([error.code, error.definite]).toEqual(["no_credit", true]);
  });

  it("never marks 5xx, 429 or a timeout as definite", async () => {
    for (const status of [500, 503, 429]) {
      const fetchMock = vi.fn().mockResolvedValue(reply(status, { message: "x" }));
      const error = (await createNamecomClient(config, fetchMock).createDomain({} as never, "k").catch((e: unknown) => e)) as NamecomError;
      expect(error.definite).toBe(false);
    }
    const timeout = vi.fn().mockRejectedValue(Object.assign(new Error("t"), { name: "TimeoutError" }));
    const error = (await createNamecomClient(config, timeout).createDomain({} as never, "k").catch((e: unknown) => e)) as NamecomError;
    expect([error.code, error.definite]).toEqual(["timeout", false]);
  });

  it("separates an idempotency clash from other conflicts", async () => {
    const fetchMock = vi.fn().mockResolvedValue(reply(409, { message: "Idempotency key has been reused for a different request" }));
    const error = (await createNamecomClient(config, fetchMock).createDomain({} as never, "k").catch((e: unknown) => e)) as NamecomError;
    expect(error.code).toBe("idempotency_conflict");
    // The first request with this key may have bought the domain: never a refund.
    expect(error.definite).toBe(false);
  });
});
