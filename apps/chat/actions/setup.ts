"use server";

import { after } from "next/server";
import { unstable_rethrow } from "next/navigation";
import { getLocale } from "next-intl/server";
import { addOutsideSite, checkInstall, ensureOutsideAccount, importProductFile, openOwnSite, readChatSettings, readSiteNow, removeOutsideSite, saveChatSettings, startReading, type AddSiteResult, type ChatScope, type ImportResult, type InstallCheck } from "@workspace/chat-agent";
import { chatSettingsSchema } from "@workspace/chat-agent/settings";
import { logServerError } from "@workspace/db/log";
import { createSharedRateLimiter } from "@workspace/redis";
import { redirect } from "@/i18n/navigation";
import { resolveLocale } from "@/i18n/routing";
import { sessionUserId } from "@/lib/auth/session.server";
import { AuthUnreachable } from "@/lib/auth/unreachable.lib";

/**
 * What the setup pages do. The person comes from the session, and a website's
 * id from the page is only looked up among their own (`openOwnSite`).
 */

type Common = "signed_out" | "rate_limited" | "unavailable" | "not_found" | "generic";
type Failed<E = never> = { ok: false; error: Common | E };

const TEN_MINUTES = 10 * 60_000;
const actions = createSharedRateLimiter({ name: "chat-setup", limit: 120, windowMs: TEN_MINUTES });
/** Each one opens hundreds of pages of somebody's website. */
const readings = createSharedRateLimiter({ name: "chat-reading", limit: 6, windowMs: 6 * TEN_MINUTES });
const checks = createSharedRateLimiter({ name: "chat-check", limit: 20, windowMs: TEN_MINUTES });

async function asUser<T>(what: string, work: (userId: string) => Promise<T>, more?: typeof actions): Promise<T | Failed> {
  try {
    const userId = await sessionUserId();
    if (!userId) return { ok: false, error: "signed_out" };
    if (!(await actions.consume(userId)).ok || (more && !(await more.consume(userId)).ok)) return { ok: false, error: "rate_limited" };
    return await work(userId);
  } catch (error) {
    unstable_rethrow(error);
    logServerError("store-chat", `${what} failed`, {}, error);
    return { ok: false, error: error instanceof AuthUnreachable ? "unavailable" : "generic" };
  }
}

const onOwnSite = <T>(what: string, siteId: string, work: (scope: ChatScope) => Promise<T>, more?: typeof actions) =>
  asUser(
    what,
    async (userId): Promise<T | Failed> => {
      const site = await openOwnSite(userId, String(siteId));
      return site ? work(site.scope) : { ok: false, error: "not_found" };
    },
    more,
  );

/** The first minutes right away; the job goes on with what is left. */
const readSoon = (scope: ChatScope) =>
  after(() => readSiteNow(scope).catch((error: unknown) => logServerError("store-chat", "first reading failed", { ...scope }, error)));

const go = async (href: string) => redirect({ href, locale: await getLocale() });

type AddError = Extract<AddSiteResult, { ok: false }>["error"] | "own";

export async function addSite(address: string, own: boolean): Promise<Failed<AddError>> {
  return asUser(
    "adding a website",
    async (userId): Promise<Failed<AddError>> => {
      if (own !== true) return { ok: false, error: "own" };
      const accountId = await ensureOutsideAccount(userId, resolveLocale(await getLocale()));
      const site = await addOutsideSite(accountId, String(address).slice(0, 300));
      if (!site.ok) return site;
      const scope = { accountId, siteId: site.siteId };
      await startReading(scope);
      readSoon(scope);
      return go(`/start/${site.siteId}`);
    },
    readings,
  );
}

export async function readAgain(siteId: string): Promise<{ ok: true } | Failed> {
  return onOwnSite(
    "reading again",
    siteId,
    async (scope) => {
      if (await startReading(scope)) readSoon(scope);
      return { ok: true } as const;
    },
    readings,
  );
}

export async function changeLink(siteId: string): Promise<Failed> {
  return onOwnSite("changing the link", siteId, async (scope): Promise<Failed> => ((await removeOutsideSite(scope)) ? go("/start") : { ok: false, error: "not_found" }));
}

export async function importFile(siteId: string, file: unknown): Promise<ImportResult | Failed> {
  return onOwnSite("a product file", siteId, (scope) => importProductFile(scope, file));
}

const lookSchema = chatSettingsSchema.pick({ name: true, color: true, icon: true, side: true, theme: true }).extend({ welcome: chatSettingsSchema.shape.welcome.shape.ar });
export type LookInput = ReturnType<typeof lookSchema.parse>;

/** The few choices of the setup, over whatever else is saved. */
export async function saveLook(siteId: string, input: LookInput): Promise<{ ok: true } | Failed> {
  return onOwnSite("saving the look", siteId, async (scope) => {
    const look = lookSchema.safeParse(input);
    if (!look.success) return { ok: false, error: "generic" } as const;
    const { welcome, ...rest } = look.data;
    const { settings } = await readChatSettings(scope);
    const saved = await saveChatSettings(scope, { ...settings, ...rest, welcome: { ...settings.welcome, [resolveLocale(await getLocale())]: welcome } });
    return saved ? { ok: true } : ({ ok: false, error: "not_found" } as const);
  });
}

export async function checkSite(siteId: string): Promise<{ ok: true; found: InstallCheck } | Failed> {
  return onOwnSite("checking the code", siteId, async (scope) => ({ ok: true, found: await checkInstall(scope) }) as const, checks);
}
