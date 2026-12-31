import type { Messages } from "./merge-messages.lib";

/**
 * What each route group sends to the browser through NextIntlClientProvider.
 * Server components read every string through i18n/request.ts, so only the
 * namespaces that client components pass to `useTranslations` go here.
 *
 * - Root layout (every page, store hosts included): only the cookie banner.
 * - tallaby.com ((marketing)/layout.tsx): the namespaces its client components
 *   use, picked from the base and marketing strings, instead of all of
 *   ar.json plus 17 marketing groups (~350 KB per page before).
 * - (shop), (dev-library), (template-preview): every base string, as before.
 *
 * client-messages.lib.test.ts walks the imports of each route tree and fails
 * when a client component uses a namespace that is not listed here. Add the
 * namespace (dotted paths pick a part of one) when it does.
 *
 * Strings only one page's client components need (the FAQ answers, the legal
 * contents labels) are passed to them as props by that page instead, so they
 * are not sent with every page.
 */
export const ROOT_CLIENT_NAMESPACES = ["trackingConsent"] as const;

export const MARKETING_CLIENT_NAMESPACES = [
  "blog.article",
  "blog.categories",
  "blog.index",
  "blog.post",
  "careers",
  "common",
  "contact",
  "home.hero.live",
  "nav",
  "pricing.estimate",
  "signup",
  "site",
  "templates",
  "toolPages.profit-margin-calculator.calculator",
  "toolPages.store-cost-calculator.calculator",
  "trackingConsent",
] as const;

/** The page a merchant opens from an invite email (app/[locale]/invite, F-202d), with the sign-up's own fields. */
export const INVITE_CLIENT_NAMESPACES = ["common", "invite", "signup"] as const;

/** docs.tallaby.com (app/[locale]/docs-site): its own client components only. */
export const DOCS_CLIENT_NAMESPACES = ["docs.nav", "docs.search", "docs.copy"] as const;

/** themes.tallaby.com (app/[locale]/themes-site): the list page, its filters and the demo on a theme's page. */
export const THEMES_CLIENT_NAMESPACES = [
  "themes.list",
  "themes.filters",
  "themes.industries",
  "themes.styles",
  "themes.colors",
  "themes.features",
  "themes.demo",
] as const;

const isObject = (value: unknown): value is Messages =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** apps.tallaby.com (app/[locale]/apps-site): the list page. */
export const APPS_CLIENT_NAMESPACES = ["apps.list", "apps.categories"] as const;

/**
 * Only the given namespaces of `messages`, nested as they are there. A dotted
 * namespace ("home.demo") keeps that part only; a missing one is skipped.
 */
export function pickMessages(messages: Messages, namespaces: readonly string[]): Messages {
  const out: Messages = {};
  // A namespace inside another listed one is already there (and writing into
  // that branch would change the loaded messages themselves).
  const wanted = namespaces.filter((ns) => !namespaces.some((other) => other !== ns && ns.startsWith(`${other}.`)));
  for (const namespace of wanted) {
    const keys = namespace.split(".");
    let source: Messages | string | undefined = messages;
    for (const key of keys) source = isObject(source) ? source[key] : undefined;
    if (source === undefined) continue;
    let target = out;
    keys.slice(0, -1).forEach((key) => {
      if (!isObject(target[key])) target[key] = {};
      target = target[key] as Messages;
    });
    target[keys[keys.length - 1]!] = source;
  }
  return out;
}

/** Whether `namespace` is sent by a list: listed itself, or inside a listed namespace. */
export function namespaceCovered(namespace: string, list: readonly string[]): boolean {
  return list.some((listed) => namespace === listed || namespace.startsWith(`${listed}.`));
}
