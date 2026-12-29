import { describe, expect, it } from "vitest";
import { afterSignupPath, withQuery } from "./after-signup.lib";
import { safeNextPath } from "./safe-next.lib";

const ID = "4b6f2a1e-8c3d-4e5f-9a0b-1c2d3e4f5a6b";

describe("afterSignupPath", () => {
  it("allows the builder, with or without a hero intake", () => {
    expect(afterSignupPath("/ai-builder")).toBe("/ai-builder");
    expect(afterSignupPath(`/ai-builder?intake=${ID}`)).toBe(`/ai-builder?intake=${ID}`);
    expect(afterSignupPath(`/ai-builder?intake=${ID.toUpperCase()}`)).toBe(`/ai-builder?intake=${ID}`);
  });

  it("allows the Plans page (tallaby.com's Pro button)", () => {
    expect(afterSignupPath("/settings/plan")).toBe("/settings/plan");
    expect(withQuery("/settings/plan", { welcome: "1", signup: "google" })).toBe("/settings/plan?welcome=1&signup=google");
  });

  it("allows the link of a theme, only in its canonical form", () => {
    expect(afterSignupPath("/themes/use?theme=vella")).toBe("/themes/use?theme=vella");
    expect(afterSignupPath("/themes/use?theme=vella&edition=abayas")).toBe("/themes/use?theme=vella&edition=abayas");
    expect(withQuery("/themes/use?theme=vella", { welcome: "1", signup: "email" })).toBe("/themes/use?theme=vella&welcome=1&signup=email");
    for (const bad of [
      "/themes/use",
      "/themes/use?",
      "/themes/use?theme=",
      "/themes/use?theme=Vella",
      "/themes/use?theme=../x",
      "/themes/use?theme=%2F%2Fevil.com",
      "/themes/use?theme=vella&edition=A",
      "/themes/use?theme=vella&edition=",
      "/themes/use?theme=vella&theme=x",
      "/themes/use?theme=vella&next=//evil.com",
      "/themes/use?edition=abayas&theme=vella",
      "/themes/use?theme=vella#x",
      "/themes/use?theme=vella\n",
      "/themes/use/?theme=vella",
      "/themes/use/x?theme=vella",
      "/themes?theme=vella",
      "/en/themes/use?theme=vella",
      "//themes/use?theme=vella",
      "https://evil.com/themes/use?theme=vella",
    ]) {
      expect(afterSignupPath(bad), bad).toBeNull();
    }
  });

  it("allows the link of an app, only in its canonical form", () => {
    expect(afterSignupPath("/apps/install?app=size-chart")).toBe("/apps/install?app=size-chart");
    for (const bad of [
      "/apps/install",
      "/apps/install?",
      "/apps/install?app=",
      "/apps/install?app=size_chart",
      "/apps/install?app=../x",
      "/apps/install?app=%2F%2Fevil.com",
      "/apps/install?app=bosta&app=x",
      "/apps/install?app=bosta&next=//evil.com",
      "/apps/install?app=bosta#x",
      "/apps/install?app=bosta\n",
      "/apps/install/?app=bosta",
      "/en/apps/install?app=bosta",
      "//apps/install?app=bosta",
      "https://evil.com/apps/install?app=bosta",
    ]) {
      expect(afterSignupPath(bad), bad).toBeNull();
    }
  });

  it("allows a freelancer's profile or service, only in its canonical form", () => {
    expect(afterSignupPath(`/freelancers/${ID}`)).toBe(`/freelancers/${ID}`);
    expect(afterSignupPath(`/freelancers/services/${ID}`)).toBe(`/freelancers/services/${ID}`);
    expect(withQuery(`/freelancers/${ID}`, { welcome: "1", signup: "google" })).toBe(`/freelancers/${ID}?welcome=1&signup=google`);
    for (const bad of [
      "/freelancers",
      "/freelancers/",
      "/freelancers/services",
      "/freelancers/services/",
      "/freelancers/nope",
      "/freelancers/services/nope",
      `/freelancers/other/${ID}`,
      `/freelancers/${ID}/`,
      `/freelancers/${ID}/x`,
      `/freelancers/${ID}/../../wallet`,
      `/freelancers/${ID}?next=//evil.com`,
      `/freelancers/${ID}#x`,
      `/freelancers/${ID}\n`,
      `/freelancers/${ID.toUpperCase()}`,
      `/freelancers/%2F%2Fevil.com`,
      `/en/freelancers/${ID}`,
      `//freelancers/${ID}`,
      `/\\freelancers/${ID}`,
      `https://evil.com/freelancers/${ID}`,
    ]) {
      expect(afterSignupPath(bad), bad).toBeNull();
    }
  });

  it("refuses everything else", () => {
    for (const bad of [
      undefined,
      null,
      42,
      "/",
      "/products",
      "/settings/plan?x=1",
      "/settings/plan/",
      "/settings",
      "https://evil.com/ai-builder",
      "//evil.com",
      "/ai-builder?intake=nope",
      `/ai-builder?intake=${ID}&next=//evil.com`,
      `/ai-builder?intake=${ID}#x`,
      `/ai-builder/?intake=${ID}`,
      `/ai-builder?token=x&intake=${ID}`,
    ]) {
      expect(afterSignupPath(bad), String(bad)).toBeNull();
    }
  });

  it("survives the auth callback's next parameter", () => {
    const next = encodeURIComponent(`/ai-builder?intake=${ID}`);
    const read = new URLSearchParams(`next=${next}`).get("next");
    expect(afterSignupPath(safeNextPath(read))).toBe(`/ai-builder?intake=${ID}`);
    const theme = "/themes/use?theme=vella&edition=abayas";
    const readTheme = new URLSearchParams(`next=${encodeURIComponent(theme)}`).get("next");
    expect(afterSignupPath(safeNextPath(readTheme))).toBe(theme);
    const service = `/freelancers/services/${ID}`;
    const readService = new URLSearchParams(`next=${encodeURIComponent(service)}`).get("next");
    expect(afterSignupPath(safeNextPath(readService))).toBe(service);
  });
});

describe("withQuery", () => {
  it("adds parameters with ? or &", () => {
    expect(withQuery("/", { welcome: "1" })).toBe("/?welcome=1");
    expect(withQuery(`/ai-builder?intake=${ID}`, { welcome: "1", signup: "email" })).toBe(`/ai-builder?intake=${ID}&welcome=1&signup=email`);
    expect(withQuery("/ai-builder", { signup: undefined })).toBe("/ai-builder");
  });
});
