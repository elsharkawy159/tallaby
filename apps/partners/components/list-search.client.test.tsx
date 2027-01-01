// @vitest-environment jsdom
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { NextIntlClientProvider } from "next-intl";
import { afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

/** Both lists search with one form: each says in its own words that its list has ended. The server is stubbed. */
const answer = vi.hoisted(() => vi.fn());
vi.mock("@/actions/leads", () => ({ searchLeads: answer }));
vi.mock("@/actions/team-merchants", () => ({ searchTeamMerchants: answer }));
vi.mock("@/i18n/navigation", () => ({ Link: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>, useRouter: () => ({ push: vi.fn() }) }));
import { LeadsSearch } from "./leads/leads-search.client";
import { TeamMerchantsSearch } from "./team-merchants/merchants-search.client";

let root: Root;
beforeAll(() => void Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true }));
beforeEach(() => void (root = createRoot(document.body.appendChild(document.createElement("div")))));
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.replaceChildren();
});
async function search(page: ReactElement, locale: "ar" | "en") {
  await act(async () => root.render(<NextIntlClientProvider locale={locale} timeZone="Africa/Cairo" messages={(locale === "ar" ? ar : en) as never}>{page}</NextIntlClientProvider>));
  document.querySelector<HTMLInputElement>("[name=search]")!.value = "Hoda";
  await act(async () => document.querySelector("form")!.requestSubmit());
  await vi.waitFor(() => expect(document.querySelector("[role=alert]")).not.toBeNull());
  return document.querySelector("[role=alert]")!.textContent;
}
const LISTS = {
  leads: <LeadsSearch today="2027-01-10">{null}</LeadsSearch>,
  merchants: <TeamMerchantsSearch>{null}</TeamMerchantsSearch>,
};

it.each([["leads", "en"], ["leads", "ar"], ["merchants", "en"], ["merchants", "ar"]] as const)("%s, %s: to who doesn't work here now it says the list isn't available, not that nothing can be added", async (list, locale) => {
  answer.mockResolvedValue({ error: "not_allowed" });
  expect(await search(LISTS[list], locale)).toBe((locale === "ar" ? ar : en).team[list].search.unavailable);
  answer.mockResolvedValue({ error: "team_paused" });
  expect(await search(LISTS[list], locale)).toBe((locale === "ar" ? ar : en).team.invites.errors.team_paused);
});

it.each([["leads", "en"], ["leads", "ar"], ["merchants", "en"], ["merchants", "ar"]] as const)("%s, %s: a search from one person's list stays within that person, and says whose it is", async (list, locale) => {
  answer.mockResolvedValue({ error: "not_allowed" });
  const whose = "0f0e5a52-8a4e-4f4f-9a53-0a7f3f1b2c11";
  await search(list === "leads" ? <LeadsSearch whose={whose} person="Mona" today="2027-01-10">{null}</LeadsSearch> : <TeamMerchantsSearch whose={whose} person="Mona">{null}</TeamMerchantsSearch>, locale);
  expect(answer).toHaveBeenLastCalledWith({ search: "Hoda", page: 1, whose });
  expect(document.querySelector("[role=search]")!.getAttribute("aria-label")).toContain("Mona");
});
