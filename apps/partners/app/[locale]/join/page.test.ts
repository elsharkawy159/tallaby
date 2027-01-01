import { createElement, type ReactNode } from "react";
import { renderToReadableStream } from "react-dom/server.edge";
import { createTranslator } from "next-intl";
import { expect, it, vi } from "vitest";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";

/** What a person reads beside the accept box: their own terms when an admin set some, else the program's. */
const fake = vi.hoisted(() => ({ locale: "en" as "ar" | "en", partner: null as object | null }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next-intl/server", () => ({
  getLocale: async () => fake.locale,
  getTranslations: async (namespace: "join") => createTranslator({ locale: fake.locale, messages: fake.locale === "ar" ? (ar as unknown as typeof en) : en, namespace }),
}));
vi.mock("@workspace/lib/partners/server", () => ({ canJoinPartners: async () => true }));
vi.mock("@/lib/auth/session.server", () => ({ requireJoining: async () => ({ userId: "u1", partner: fake.partner }) }));
vi.mock("@/components/shell/single-frame", () => ({ SingleFrame: ({ children }: { children: ReactNode }) => children }));
vi.mock("./join-form.client", () => ({ JoinForm: ({ terms }: { terms: ReactNode }) => terms }));

import JoinPage from "./page";

async function render(partner: object | null, locale: "ar" | "en" = "en") {
  Object.assign(fake, { partner, locale });
  const errors: unknown[] = [];
  const stream = await renderToReadableStream(createElement(JoinPage as never), { onError: (error: unknown) => void errors.push(error) });
  await stream.allReady;
  if (errors.length) throw errors[0];
  return new Response(stream).text();
}
const partner = { status: "active", needsDetails: false, termsAccepted: false };

it("shows a signed-in person's own terms, and the program's to everybody else", async () => {
  expect(await render(null)).toMatch(/You earn 20% .* for 12 months/);
  expect(await render({ ...partner, terms: { percent: 20, months: 12 } })).toMatch(/You earn 20% .* for 12 months/);
  const own = await render({ ...partner, terms: { percent: 35, months: 24 } });
  expect(own).toMatch(/You earn 35% .* for 24 months/);
  expect(own).not.toMatch(/20%|12 months/);
  expect(await render({ ...partner, terms: { percent: 35, months: 24 } }, "ar")).toMatch(/35%.*24 شهرًا/);
});
