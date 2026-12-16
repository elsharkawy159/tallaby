import { afterEach, describe, expect, it, vi } from "vitest";
import { cookieDomainForHost } from "./cookie-domain.lib";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("cookieDomainForHost", () => {
  it("returns undefined in development", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(cookieDomainForHost("tallaby.com")).toBeUndefined();
  });

  it("shares the root domain on platform hosts", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(cookieDomainForHost("tallaby.com")).toBe(".tallaby.com");
    expect(cookieDomainForHost("glow.tallaby.com")).toBe(".tallaby.com");
  });

  it("uses host-only cookies on a custom domain", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(cookieDomainForHost("faster-eg.com")).toBeUndefined();
  });

  it("shares the store root on store hosts once stores have their own root", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "mytallaby.com");
    expect(cookieDomainForHost("glow.mytallaby.com")).toBe(".mytallaby.com");
    expect(cookieDomainForHost("mytallaby.com")).toBe(".mytallaby.com");
    expect(cookieDomainForHost("tallaby.com")).toBe(".tallaby.com");
    expect(cookieDomainForHost("account.tallaby.com")).toBe(".tallaby.com");
    expect(cookieDomainForHost("glow.tallaby.com")).toBe(".tallaby.com");
    expect(cookieDomainForHost("faster-eg.com")).toBeUndefined();
  });

  it("keeps the platform root when the store root is not set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_STORE_ROOT_DOMAIN", "");
    expect(cookieDomainForHost("glow.tallaby.com")).toBe(".tallaby.com");
  });

  it("returns undefined when the root domain is not set", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "");
    expect(cookieDomainForHost("tallaby.com")).toBeUndefined();
  });
});
