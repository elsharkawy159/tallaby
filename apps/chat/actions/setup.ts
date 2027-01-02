"use server";

import { after } from "next/server";
import { getLocale } from "next-intl/server";
import { addOutsideSite, checkInstall, ensureOutsideAccount, importProductFile, readChatSettings, readSiteNow, removeOutsideSite, saveChatSettings, startReading, suggestQuestions, type AddSiteResult, type ChatScope, type ImportResult, type InstallCheck } from "@workspace/chat-agent";
import { chatSettingsSchema } from "@workspace/chat-agent/settings";
import { logServerError } from "@workspace/db/log";
import { createSharedRateLimiter } from "@workspace/redis";
import { resolveLocale } from "@/i18n/routing";
import { asUser, go, onOwnSite, TEN_MINUTES, type Failed } from "@/lib/own-site-action.server";

/** What the setup pages do. */

/** Each one opens hundreds of pages of somebody's website. */
const readings = createSharedRateLimiter({ name: "chat-reading", limit: 6, windowMs: 6 * TEN_MINUTES });
const checks = createSharedRateLimiter({ name: "chat-check", limit: 20, windowMs: TEN_MINUTES });
/** An update of a store that already answers. Setup, where a first reading may fail, isn't counted. */
const updates = createSharedRateLimiter({ name: "chat-update", limit: 3, windowMs: 24 * 6 * TEN_MINUTES });

/** The first minutes right away; the job goes on with what is left. */
const readSoon = (scope: ChatScope) =>
  after(async () => {
    try {
      if ((await readSiteNow(scope)) === "ended") await suggestQuestions(scope);
    } catch (error) {
      logServerError("store-chat", "first reading failed", { ...scope }, error);
    }
  });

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

export async function readAgain(siteId: string): Promise<{ ok: true } | Failed<"updates_used">> {
  return onOwnSite(
    "reading again",
    siteId,
    async (scope, { ready }) => {
      if (ready && !(await updates.consume(scope.siteId)).ok) return { ok: false, error: "updates_used" } as const;
      if (await startReading(scope)) readSoon(scope);
      return { ok: true } as const;
    },
    readings,
  );
}

export async function changeLink(siteId: string): Promise<Failed> {
  return onOwnSite("changing the link", siteId, async (scope): Promise<Failed> => ((await removeOutsideSite(scope, true)) ? go("/start/new") : { ok: false, error: "not_found" }));
}

export async function importFile(siteId: string, file: unknown): Promise<ImportResult | Failed> {
  return onOwnSite("a product file", siteId, (scope) => importProductFile(scope, file));
}

const lookSchema = chatSettingsSchema.pick({ name: true, color: true, icon: true, side: true, theme: true }).extend({ welcome: chatSettingsSchema.shape.welcome.shape.ar, shape: chatSettingsSchema.shape.shape.optional(), buttonText: chatSettingsSchema.shape.buttonText.shape.ar.optional() });
export type LookInput = ReturnType<typeof lookSchema.parse>;

/** The choices of the look, over whatever else is saved. Words are for the language of the page. */
export async function saveLook(siteId: string, input: LookInput): Promise<{ ok: true } | Failed> {
  return onOwnSite("saving the look", siteId, async (scope) => {
    const look = lookSchema.safeParse(input);
    if (!look.success) return { ok: false, error: "generic" } as const;
    const { welcome, buttonText, shape, ...rest } = look.data;
    const locale = resolveLocale(await getLocale());
    const { settings } = await readChatSettings(scope);
    const saved = await saveChatSettings(scope, { ...settings, ...rest, ...(shape && { shape }), welcome: { ...settings.welcome, [locale]: welcome }, buttonText: { ...settings.buttonText, ...(buttonText !== undefined && { [locale]: buttonText }) } });
    return saved ? { ok: true } : ({ ok: false, error: "not_found" } as const);
  });
}

export async function checkSite(siteId: string): Promise<{ ok: true; found: InstallCheck } | Failed> {
  return onOwnSite("checking the code", siteId, async (scope) => ({ ok: true, found: await checkInstall(scope) }) as const, checks);
}
