import { expect, it } from "vitest";
import { DASHBOARD_URL } from "@/lib/marketing/site.lib";
import { dashboardUrl, isThemesPath, useThemeHref } from "./themes-urls.lib";

it("links to the dashboard in the visitor's language", () => {
  expect(dashboardUrl("ar", "signup")).toBe(`${DASHBOARD_URL}signup`);
  expect(dashboardUrl("en", "login")).toBe(`${DASHBOARD_URL}en/login`);
});

it("\"Use this theme\" carries the theme and the edition its picture shows", () => {
  expect(useThemeHref("ar", { id: "techhub", edition: null })).toBe(`${DASHBOARD_URL}themes/use?theme=techhub`);
  expect(useThemeHref("en", { id: "karat", edition: "glasses" })).toBe(`${DASHBOARD_URL}en/themes/use?theme=karat&edition=glasses`);
});

it("tells the themes host's pages from tallaby.com's", () => {
  for (const path of ["/themes", "/themes/vella", "/themes?industry=fa", "/collections/fashion"]) expect(isThemesPath(path), path).toBe(true);
  for (const path of ["/", "/pricing", "/themes-x", "/features/themes", "/#themes"]) expect(isThemesPath(path), path).toBe(false);
});
