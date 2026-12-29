/**
 * Tallaby's code templates ↔ the active provider (docs/whatsapp.md §6
 * Templates). Backend only, behind Admin's guard (through the internal API).
 *
 * Meta (`provider = 'meta'`):
 * - `submitWhatsAppTemplates`: creates each code template × language that Meta
 *   doesn't have yet (`POST /{WABA_ID}/message_templates`), and records the
 *   answer in whatsapp_templates. A template Meta already has is left alone:
 *   an approved template's text can't be changed in place (use a `_v2` name).
 * - `syncWhatsAppTemplates`: reads Meta's list and mirrors status, category,
 *   rejection reason and quality for the code templates.
 *
 * Twilio (`provider = 'twilio'`): the same two actions through the Content API
 * (create the content, ask for WhatsApp approval, read the approval state);
 * the content SID is kept in `content_sid`. Each provider only touches its own
 * rows.
 */
import { and, db, eq, sql, whatsappTemplates } from "@workspace/db";
import { getTwilioConfig, type TwilioConfig } from "./config.server";
import { WHATSAPP_LOCALES, type WhatsAppLocale, type WhatsAppProvider } from "./events.lib";
import { createMetaTemplate, getWhatsAppConfig, listMetaTemplates, type MetaTemplateInfo } from "./graph.server";
import { getWhatsAppSettings } from "./settings.server";
import { toMetaTemplateDefinition, toTwilioContentDefinition, WHATSAPP_TEMPLATE_LIST } from "./templates.lib";
import { createTwilioContent, getTwilioApproval, requestTwilioApproval } from "./twilio.server";

const STATUSES = new Set(["pending", "approved", "rejected", "paused", "disabled"]);

/** Meta's template status in our vocabulary; anything else (`in_appeal`, …) reads as pending. */
export function normalizeTemplateStatus(status: string | null | undefined): string {
  const s = (status ?? "").toLowerCase();
  return STATUSES.has(s) ? s : "pending";
}

const TWILIO_STATUSES = new Set(["approved", "rejected", "paused", "disabled"]);

/** Twilio's WhatsApp approval status in our vocabulary: `received`, `pending`, … read as pending. */
export function normalizeTwilioApprovalStatus(status: string | null | undefined): string {
  const s = (status ?? "").trim().toLowerCase();
  if (s === "unsubmitted") return "not_submitted";
  return TWILIO_STATUSES.has(s) ? s : "pending";
}

/** What a Twilio submit does for one template × language, from its stored row. */
export function twilioSubmitStep(
  row: { contentSid: string | null; status: string } | null | undefined
): "create" | "approve" | "skip" {
  if (!row?.contentSid) return "create";
  return row.status === "not_submitted" ? "approve" : "skip";
}

/**
 * What a send does with a Twilio template, from its stored row and, for a
 * pending one, Twilio's live answer (`undefined` = not asked yet, null = it
 * could not be read): `check` = ask Twilio, `wait` = still in review.
 */
export function twilioContentStep(
  row: { contentSid: string | null; status: string } | null | undefined,
  live?: string | null
): "send" | "check" | "wait" | "fail" {
  if (!row?.contentSid) return "fail";
  if (row.status === "approved") return "send";
  if (row.status !== "pending") return "fail";
  if (live === undefined) return "check";
  if (live === null) return "wait";
  const status = normalizeTwilioApprovalStatus(live);
  if (status === "approved") return "send";
  return status === "pending" ? "wait" : "fail";
}

/**
 * The content SID a Twilio template is sent with. A pending template is
 * checked with Twilio and its new state stored, so Meta's approval takes
 * effect at the next send without Admin pressing Sync.
 */
export async function resolveTwilioContent(
  config: TwilioConfig,
  name: string,
  language: string
): Promise<{ step: "send"; contentSid: string } | { step: "wait" | "fail" }> {
  const where = and(
    eq(whatsappTemplates.provider, "twilio"),
    eq(whatsappTemplates.name, name),
    eq(whatsappTemplates.language, language)
  );
  const [row] = await db
    .select({ contentSid: whatsappTemplates.contentSid, status: whatsappTemplates.status })
    .from(whatsappTemplates)
    .where(where)
    .limit(1);
  let step = twilioContentStep(row);
  if (step === "check" && row?.contentSid) {
    const approval = await getTwilioApproval(config, row.contentSid);
    step = twilioContentStep(row, approval.ok ? approval.data.status : null);
    if (approval.ok && step !== "wait") {
      const status = normalizeTwilioApprovalStatus(approval.data.status);
      await db
        .update(whatsappTemplates)
        .set({
          status,
          ...(approval.data.category ? { category: approval.data.category } : {}),
          rejectedReason: status === "rejected" ? approval.data.rejectionReason : null,
          syncedAt: sql`now()`,
        })
        .where(and(where, eq(whatsappTemplates.status, "pending")));
    }
  }
  if (step === "send" && row?.contentSid) return { step, contentSid: row.contentSid };
  return { step: step === "wait" ? "wait" : "fail" };
}

export type TemplateFailure = { ok: false; error: "not_configured" | "graph_error"; detail?: string | null };

export type TemplateSubmitResult =
  | {
      ok: true;
      provider: WhatsAppProvider;
      submitted: number;
      skipped: number;
      failed: { name: string; language: WhatsAppLocale; error: string }[];
    }
  | TemplateFailure;

/** `updated`: code templates the provider has (mirrored); `skipped`: not there yet. */
export type TemplateSyncResult =
  | { ok: true; provider: WhatsAppProvider; updated: number; skipped: number; total: number }
  | TemplateFailure;

/** The active provider; Meta while the settings table is unreadable (before migration 0194). */
async function activeProvider(): Promise<WhatsAppProvider> {
  return (await getWhatsAppSettings())?.provider ?? "meta";
}

async function upsertTemplateRow(row: {
  provider: WhatsAppProvider;
  contentSid?: string | null;
  name: string;
  language: WhatsAppLocale;
  metaTemplateId: string | null;
  category: string | null;
  status: string;
  rejectedReason: string | null;
  quality: string | null;
}) {
  await db
    .insert(whatsappTemplates)
    .values({ ...row, syncedAt: sql`now()` })
    .onConflictDoUpdate({
      target: [whatsappTemplates.provider, whatsappTemplates.name, whatsappTemplates.language],
      set: {
        contentSid: sql`coalesce(excluded.content_sid, ${whatsappTemplates.contentSid})`,
        metaTemplateId: sql`coalesce(excluded.meta_template_id, ${whatsappTemplates.metaTemplateId})`,
        category: sql`coalesce(excluded.category, ${whatsappTemplates.category})`,
        status: row.status,
        rejectedReason: row.rejectedReason,
        quality: sql`coalesce(excluded.quality, ${whatsappTemplates.quality})`,
        syncedAt: sql`now()`,
      },
    });
}

function key(name: string, language: string) {
  return `${name}:${language}`;
}

// ── Meta ─────────────────────────────────────────────────────────────────

async function metaTemplates(): Promise<{ ok: true; byKey: Map<string, MetaTemplateInfo> } | { ok: false; detail: string | null }> {
  const config = getWhatsAppConfig();
  if (!config) return { ok: false, detail: null };
  const listed = await listMetaTemplates(config);
  if (!listed.ok) return { ok: false, detail: listed.error.title };
  return { ok: true, byKey: new Map(listed.data.map((t) => [key(t.name, t.language), t])) };
}

/** Mirrors Meta's state of every code template × language. */
async function syncMetaTemplates(): Promise<TemplateSyncResult> {
  if (!getWhatsAppConfig()) return { ok: false, error: "not_configured" };
  const meta = await metaTemplates();
  if (!meta.ok) return { ok: false, error: "graph_error", detail: meta.detail };
  let updated = 0;
  let skipped = 0;
  for (const template of WHATSAPP_TEMPLATE_LIST) {
    for (const language of WHATSAPP_LOCALES) {
      const info = meta.byKey.get(key(template.name, language));
      if (!info) {
        skipped += 1;
        continue;
      }
      await upsertTemplateRow({
        provider: "meta",
        name: template.name,
        language,
        metaTemplateId: info.id,
        category: info.category,
        status: normalizeTemplateStatus(info.status),
        rejectedReason: info.rejectedReason,
        quality: info.quality,
      });
      updated += 1;
    }
  }
  return { ok: true, provider: "meta", updated, skipped, total: updated + skipped };
}

/** Creates the code templates Meta doesn't have yet. */
async function submitMetaTemplates(): Promise<TemplateSubmitResult> {
  const config = getWhatsAppConfig();
  if (!config) return { ok: false, error: "not_configured" };
  const meta = await metaTemplates();
  if (!meta.ok) return { ok: false, error: "graph_error", detail: meta.detail };
  let submitted = 0;
  let skipped = 0;
  const failed: { name: string; language: WhatsAppLocale; error: string }[] = [];
  for (const template of WHATSAPP_TEMPLATE_LIST) {
    for (const language of WHATSAPP_LOCALES) {
      if (meta.byKey.has(key(template.name, language))) {
        skipped += 1;
        continue;
      }
      const created = await createMetaTemplate(config, toMetaTemplateDefinition(template, language));
      if (!created.ok) {
        failed.push({ name: template.name, language, error: created.error.title ?? "graph_error" });
        continue;
      }
      await upsertTemplateRow({
        provider: "meta",
        name: template.name,
        language,
        metaTemplateId: created.data.id,
        category: created.data.category,
        status: normalizeTemplateStatus(created.data.status),
        rejectedReason: null,
        quality: null,
      });
      submitted += 1;
    }
  }
  return { ok: true, provider: "meta", submitted, skipped, failed };
}

// ── Twilio (Content API) ─────────────────────────────────────────────────

async function twilioRows(): Promise<Map<string, { contentSid: string | null; status: string }>> {
  const rows = await db
    .select({
      name: whatsappTemplates.name,
      language: whatsappTemplates.language,
      contentSid: whatsappTemplates.contentSid,
      status: whatsappTemplates.status,
    })
    .from(whatsappTemplates)
    .where(eq(whatsappTemplates.provider, "twilio"));
  return new Map(rows.map((r) => [key(r.name, r.language), { contentSid: r.contentSid, status: r.status }]));
}

async function submitTwilioTemplates(config: TwilioConfig): Promise<TemplateSubmitResult> {
  const rows = await twilioRows();
  let submitted = 0;
  let skipped = 0;
  const failed: { name: string; language: WhatsAppLocale; error: string }[] = [];
  for (const template of WHATSAPP_TEMPLATE_LIST) {
    for (const language of WHATSAPP_LOCALES) {
      const row = rows.get(key(template.name, language)) ?? null;
      const step = twilioSubmitStep(row);
      if (step === "skip") {
        skipped += 1;
        continue;
      }
      let contentSid = row?.contentSid ?? null;
      if (step === "create") {
        const created = await createTwilioContent(config, toTwilioContentDefinition(template, language));
        if (!created.ok) {
          failed.push({ name: template.name, language, error: created.error.title ?? "twilio_error" });
          continue;
        }
        contentSid = created.data.sid;
        // Stored at once, so a failed approval request never creates the content twice.
        await upsertTemplateRow({
          provider: "twilio",
          contentSid,
          name: template.name,
          language,
          metaTemplateId: null,
          category: null,
          status: "not_submitted",
          rejectedReason: null,
          quality: null,
        });
      }
      if (!contentSid) continue;
      const approval = await requestTwilioApproval(config, contentSid, template.name, template.category);
      if (!approval.ok) {
        failed.push({ name: template.name, language, error: approval.error.title ?? "twilio_error" });
        continue;
      }
      await upsertTemplateRow({
        provider: "twilio",
        contentSid,
        name: template.name,
        language,
        metaTemplateId: null,
        category: null,
        status: normalizeTwilioApprovalStatus(approval.data.status),
        rejectedReason: null,
        quality: null,
      });
      submitted += 1;
    }
  }
  return { ok: true, provider: "twilio", submitted, skipped, failed };
}

async function syncTwilioTemplates(config: TwilioConfig): Promise<TemplateSyncResult> {
  const rows = await twilioRows();
  let updated = 0;
  let skipped = 0;
  for (const template of WHATSAPP_TEMPLATE_LIST) {
    for (const language of WHATSAPP_LOCALES) {
      const row = rows.get(key(template.name, language));
      if (!row?.contentSid) {
        skipped += 1;
        continue;
      }
      const approval = await getTwilioApproval(config, row.contentSid);
      if (!approval.ok) return { ok: false, error: "graph_error", detail: approval.error.title };
      // A content never submitted has no approval request yet: Twilio reports no status.
      const status = approval.data.status ? normalizeTwilioApprovalStatus(approval.data.status) : row.status;
      await upsertTemplateRow({
        provider: "twilio",
        contentSid: row.contentSid,
        name: template.name,
        language,
        metaTemplateId: null,
        category: approval.data.category,
        status,
        rejectedReason: status === "rejected" ? approval.data.rejectionReason : null,
        quality: null,
      });
      updated += 1;
    }
  }
  return { ok: true, provider: "twilio", updated, skipped, total: updated + skipped };
}

// ── Entry points: the active provider ────────────────────────────────────

/** Mirrors the active provider's state of every code template × language. */
export async function syncWhatsAppTemplates(): Promise<TemplateSyncResult> {
  if ((await activeProvider()) === "twilio") {
    const config = getTwilioConfig();
    return config ? syncTwilioTemplates(config) : { ok: false, error: "not_configured" };
  }
  return syncMetaTemplates();
}

/** Creates the code templates the active provider doesn't have yet (and asks for their approval). */
export async function submitWhatsAppTemplates(): Promise<TemplateSubmitResult> {
  if ((await activeProvider()) === "twilio") {
    const config = getTwilioConfig();
    return config ? submitTwilioTemplates(config) : { ok: false, error: "not_configured" };
  }
  return submitMetaTemplates();
}
