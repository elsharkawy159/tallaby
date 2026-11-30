import { describe, expect, it, vi } from "vitest";
import { readAuthClaimsUser } from "./claims-user.lib";

type GetClaimsResult = Awaited<ReturnType<Parameters<typeof readAuthClaimsUser>[0]["auth"]["getClaims"]>>;

function clientReturning(result: unknown) {
  const getClaims = vi.fn(async () => result as GetClaimsResult);
  return { client: { auth: { getClaims } }, getClaims };
}

const claims = {
  sub: "11111111-1111-4111-8111-111111111111",
  email: "buyer@example.com",
  phone: "201000000000",
  role: "authenticated",
  aal: "aal1",
  session_id: "22222222-2222-4222-8222-222222222222",
  is_anonymous: false,
  app_metadata: { provider: "email" },
  user_metadata: { full_name: "Buyer", is_seller: true },
};

describe("readAuthClaimsUser", () => {
  it("maps verified claims to the user shape", async () => {
    const { client } = clientReturning({ data: { claims, header: {}, signature: new Uint8Array() }, error: null });
    await expect(readAuthClaimsUser(client)).resolves.toEqual({
      id: claims.sub,
      email: claims.email,
      phone: claims.phone,
      role: "authenticated",
      aal: "aal1",
      session_id: claims.session_id,
      is_anonymous: false,
      app_metadata: { provider: "email" },
      user_metadata: { full_name: "Buyer", is_seller: true },
    });
  });

  it("keeps anonymous users signed in and flags them", async () => {
    const { client } = clientReturning({
      data: { claims: { sub: claims.sub, role: "authenticated", is_anonymous: true }, header: {}, signature: new Uint8Array() },
      error: null,
    });
    const user = await readAuthClaimsUser(client);
    expect(user?.id).toBe(claims.sub);
    expect(user?.is_anonymous).toBe(true);
    expect(user?.email).toBeUndefined();
    expect(user?.user_metadata).toEqual({});
    expect(user?.app_metadata).toEqual({});
  });

  it("reads an error result as signed out", async () => {
    const { client } = clientReturning({ data: null, error: new Error("invalid JWT") });
    await expect(readAuthClaimsUser(client)).resolves.toBeNull();
  });

  it("reads no session as signed out", async () => {
    const { client } = clientReturning({ data: null, error: null });
    await expect(readAuthClaimsUser(client)).resolves.toBeNull();
  });

  it("reads a thrown error (e.g. a failed JWKS fetch) as signed out", async () => {
    const getClaims = vi.fn(async () => {
      throw new Error("fetch failed");
    });
    await expect(readAuthClaimsUser({ auth: { getClaims } } as never)).resolves.toBeNull();
  });

  it.each([undefined, "", 42, null])("reads a missing or empty subject (%s) as signed out", async (sub) => {
    const { client } = clientReturning({
      data: { claims: { ...claims, sub }, header: {}, signature: new Uint8Array() },
      error: null,
    });
    await expect(readAuthClaimsUser(client)).resolves.toBeNull();
  });

  it("drops metadata that is not an object", async () => {
    const { client } = clientReturning({
      data: { claims: { ...claims, user_metadata: "x", app_metadata: [1] }, header: {}, signature: new Uint8Array() },
      error: null,
    });
    const user = await readAuthClaimsUser(client);
    expect(user?.user_metadata).toEqual({});
    expect(user?.app_metadata).toEqual({});
  });
});
