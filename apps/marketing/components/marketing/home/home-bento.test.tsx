import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTranslator, NextIntlClientProvider } from "next-intl";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { loadAllMessages } from "@/i18n/messages";
import { HomeBento } from "./home-bento";

const state = vi.hoisted(() => ({ locale: "ar", messages: {} as Record<string, unknown>, gated: false }));

function translator(namespace?: string) {
  return createTranslator({
    locale: state.locale,
    messages: state.messages as never,
    namespace: namespace as never,
    onError: (error: unknown) => {
      throw error;
    },
  });
}

vi.mock("next-intl/server", () => ({
  getLocale: async () => state.locale,
  getTranslations: async (arg?: string | { namespace?: string }) => translator(typeof arg === "string" ? arg : arg?.namespace),
}));
// Like the real Link, adds /en for English.
vi.mock("@/i18n/navigation", () => ({
  Link: ({ href, children, ...props }: React.ComponentProps<"a">) => (
    <a href={state.locale === "en" ? `/en${href}` : href} {...props}>
      {children}
    </a>
  ),
}));
// The real list depends on today's date (facts expire), so pin it: the built Shopify page, or none.
vi.mock("@/lib/marketing/compare.lib", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/marketing/compare.lib")>();
  return {
    ...actual,
    alternativesLinkTargets: () => (state.gated ? [] : actual.alternativeCompetitors().filter((competitor) => competitor.id === "shopify")),
  };
});

/** Stands in for the RSC renderer: awaits server components, and leaves hook users to the real renderer. */
async function resolve(node: React.ReactNode): Promise<React.ReactNode> {
  if (Array.isArray(node)) return Promise.all(node.map(resolve));
  if (!React.isValidElement(node)) return node;
  const { type, props } = node as React.ReactElement<Record<string, unknown>>;
  const resolvedProps: Record<string, unknown> = { ...props };
  for (const [key, value] of Object.entries(props)) {
    if (key === "children" ? typeof value !== "function" : React.isValidElement(value) || Array.isArray(value)) {
      resolvedProps[key] = await resolve(value as React.ReactNode);
    }
  }
  if (typeof type === "function") {
    try {
      return await resolve(await (type as (p: unknown) => React.ReactNode)(resolvedProps));
    } catch (error) {
      if (!/reading 'use|Invalid hook call|useContext|null \(reading|context from `NextIntlClientProvider`/.test(String(error))) throw error;
    }
  }
  return React.createElement(type as React.ElementType, { ...resolvedProps, key: node.key });
}

async function html(element: React.ReactNode): Promise<string> {
  return renderToStaticMarkup(
    <NextIntlClientProvider
      locale={state.locale}
      messages={state.messages as never}
      onError={(error) => {
        throw error;
      }}
    >
      {await resolve(element)}
    </NextIntlClientProvider>,
  );
}

describe.each([
  ["ar", 'href="/alternatives/shopify"', "قارن بدائل شوبيفاي"],
  ["en", 'href="/en/alternatives/shopify"', "Compare Shopify alternatives"],
])("HomeBento (%s)", (locale, href, label) => {
  beforeAll(async () => {
    state.locale = locale;
    state.messages = await loadAllMessages(locale);
    // The first provider render in a test file loses its context under this stand-in renderer.
    await html(<span />).catch(() => "");
  });

  it("links the import box to the public Shopify alternatives page in server HTML (#136)", async () => {
    state.gated = false;
    const out = await html(<HomeBento />);
    expect(out).not.toContain("MISSING_MESSAGE");
    expect(out).toContain(href);
    expect(out).toContain(label);
    expect(out.match(/alternatives\/shopify/g)).toHaveLength(1);
  });

  it("drops the link when the Shopify alternatives page is not linkable", async () => {
    state.gated = true;
    const out = await html(<HomeBento />);
    expect(out).not.toContain("alternatives/shopify");
    expect(out).not.toContain(label);
    state.gated = false;
  });
});
