import { afterEach, describe, expect, it, vi } from "vitest";
import {
  accountOrigin,
  appsOrigin,
  docsOrigin,
  mainSiteOrigin,
  partnersOrigin,
  talentOrigin,
  isAccountHost,
  isAppsHost,
  isDocsHost,
  isSouqAliasHost,
  isSouqHost,
  isTemplatePreviewHost,
  isThemesHost,
  souqOrigin,
  templatePreviewOrigin,
  themesOrigin,
} from "./platform-hosts.lib";
import { isMarketplaceHost, isPlatformHost, storeSubdomainFromHost } from "./index";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("platform host origins", () => {
  it("uses https subdomains of the production root", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(accountOrigin()).toBe("https://account.tallaby.com");
    expect(templatePreviewOrigin()).toBe("https://preview.tallaby.com");
  });

  it("normalizes a root written as a URL or with www", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(accountOrigin()).toBe("https://account.tallaby.com");
  });

  it("uses http *.localhost with the port in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(accountOrigin()).toBe("http://account.localhost:3000");
    expect(templatePreviewOrigin()).toBe("http://preview.localhost:3000");
  });

  it("falls back to tallaby.com when the root is not set", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "");
    expect(accountOrigin()).toBe("https://account.tallaby.com");
    expect(templatePreviewOrigin()).toBe("https://preview.tallaby.com");
  });
});

describe("platform host checks", () => {
  it("matches only the exact subdomain of the root", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(isAccountHost("account.tallaby.com")).toBe(true);
    expect(isAccountHost("Account.Tallaby.com:443")).toBe(true);
    expect(isTemplatePreviewHost("preview.tallaby.com")).toBe(true);
    for (const host of ["tallaby.com", "www.tallaby.com", "glow.tallaby.com", "preview.tallaby.com", "account.faster-eg.com", "x.account.tallaby.com", "", null, undefined]) {
      expect(isAccountHost(host)).toBe(false);
    }
    expect(isTemplatePreviewHost("account.tallaby.com")).toBe(false);
    expect(isTemplatePreviewHost("preview.localhost:3000")).toBe(false);
  });

  it("matches *.localhost in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(isAccountHost("account.localhost:3000")).toBe(true);
    expect(isTemplatePreviewHost("preview.localhost:3000")).toBe(true);
    expect(isAccountHost("localhost:3000")).toBe(false);
  });

  it("are platform hosts and never a store", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    for (const host of ["account.tallaby.com", "preview.tallaby.com"]) {
      expect(storeSubdomainFromHost(host)).toBeNull();
      expect(isPlatformHost(host)).toBe(true);
      expect(isMarketplaceHost(host)).toBe(true);
    }
  });
});

describe("Souq hosts (F-118c)", () => {
  it("matches souq.<root> and the souk alias only", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(isSouqHost("souq.tallaby.com")).toBe(true);
    expect(isSouqHost("SOUQ.tallaby.com:443")).toBe(true);
    expect(isSouqHost("souq.evil.com")).toBe(false);
    expect(isSouqHost("tallaby.com")).toBe(false);
    expect(isSouqHost("souk.tallaby.com")).toBe(false);
    expect(isSouqHost(null)).toBe(false);
    expect(isSouqAliasHost("souk.tallaby.com")).toBe(true);
    expect(isSouqAliasHost("souq.tallaby.com")).toBe(false);
    expect(isSouqAliasHost(undefined)).toBe(false);
  });

  it("builds the origin from the root", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(souqOrigin()).toBe("https://souq.tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(souqOrigin()).toBe("http://souq.localhost:3000");
  });
});

describe("docs host (F-123)", () => {
  it("matches docs.<root> only, never a store", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(isDocsHost("docs.tallaby.com")).toBe(true);
    expect(isDocsHost("Docs.Tallaby.com:443")).toBe(true);
    for (const host of ["tallaby.com", "www.tallaby.com", "x.docs.tallaby.com", "docs.evil.com", "docs.localhost:3004", "", null, undefined]) {
      expect(isDocsHost(host)).toBe(false);
    }
    expect(storeSubdomainFromHost("docs.tallaby.com")).toBeNull();
    expect(isPlatformHost("docs.tallaby.com")).toBe(true);
  });

  it("builds the origin from the root, on the marketing app's port in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(docsOrigin()).toBe("https://docs.tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(docsOrigin()).toBe("http://docs.localhost:3004");
    expect(isDocsHost("docs.localhost:3004")).toBe(true);
  });
});

describe("themes host (F-122)", () => {
  it("matches themes.<root> only, never a store", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(isThemesHost("themes.tallaby.com")).toBe(true);
    expect(isThemesHost("Themes.Tallaby.com:443")).toBe(true);
    for (const host of ["tallaby.com", "www.tallaby.com", "theme.tallaby.com", "docs.tallaby.com", "x.themes.tallaby.com", "themes.evil.com", "themes.localhost:3004", "", null, undefined]) {
      expect(isThemesHost(host)).toBe(false);
    }
    for (const host of ["themes.tallaby.com", "theme.tallaby.com"]) {
      expect(storeSubdomainFromHost(host)).toBeNull();
      expect(isPlatformHost(host)).toBe(true);
    }
  });

  it("builds the origin from the root, on the marketing app's port in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(themesOrigin()).toBe("https://themes.tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(themesOrigin()).toBe("http://themes.localhost:3004");
    expect(isThemesHost("themes.localhost:3004")).toBe(true);
  });
});

describe("apps host (F-124)", () => {
  it("matches apps.<root> only, never a store", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(isAppsHost("apps.tallaby.com")).toBe(true);
    expect(isAppsHost("Apps.Tallaby.com:443")).toBe(true);
    for (const host of ["tallaby.com", "app.tallaby.com", "themes.tallaby.com", "x.apps.tallaby.com", "apps.evil.com", "", null, undefined]) {
      expect(isAppsHost(host)).toBe(false);
    }
    expect(storeSubdomainFromHost("apps.tallaby.com")).toBeNull();
    expect(isPlatformHost("apps.tallaby.com")).toBe(true);
  });

  it("builds the origin from the root, on the marketing app's port in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(appsOrigin()).toBe("https://apps.tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(appsOrigin()).toBe("http://apps.localhost:3004");
    expect(isAppsHost("apps.localhost:3004")).toBe(true);
  });
});

describe("Tallaby Talent (F-189)", () => {
  it("is never a store", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(storeSubdomainFromHost("talent.tallaby.com")).toBeNull();
    expect(isPlatformHost("talent.tallaby.com")).toBe(true);
  });

  it("builds the origin from the root, on its own app's port in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(talentOrigin()).toBe("https://talent.tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(talentOrigin()).toBe("http://localhost:3005");
  });
});

describe("Tallaby Partners (F-202)", () => {
  it("is never a store", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "tallaby.com");
    expect(storeSubdomainFromHost("partners.tallaby.com")).toBeNull();
    expect(isPlatformHost("partners.tallaby.com")).toBe(true);
  });

  it("builds the origin from the root, on its own app's port in development", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(partnersOrigin()).toBe("https://partners.tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(partnersOrigin()).toBe("http://localhost:3006");
  });

  it("tallaby.com itself never comes from a request", () => {
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "https://www.tallaby.com/");
    expect(mainSiteOrigin()).toBe("https://tallaby.com");
    vi.stubEnv("NEXT_PUBLIC_ROOT_DOMAIN", "localhost:3000");
    expect(mainSiteOrigin()).toBe("http://localhost:3004");
  });
});
