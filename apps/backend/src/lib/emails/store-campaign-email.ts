import { randomUUID } from "node:crypto";
import { createElement } from "react";
import { render } from "@react-email/render";
import { and, db, emailDeliveries, eq, gt, isNull, sql, stores, users } from "@workspace/db";
import { getEmailMessages, interpolate, resolveEmailLocale, StoreCampaignEmail, type EmailLocale } from "@workspace/emails";
import {
  campaignSendError,
  designFromText,
  emailUnsubscribeUrl,
  parseCampaignInput,
  parseWinbackSettings,
  readEmailDesign,
  type EmailDesign,
} from "@workspace/lib/email-campaigns";
import { isStoreEmailUnsubscribed } from "@workspace/lib/email-campaigns/server";
import { ORDERS_FROM_ADDRESS } from "../resend";
import { EMAIL_TYPES } from "../email-delivery";
import { sendOnce, type SendOnceResult } from "./send-once";
import { resolveCampaignDesign, type ResolvedDesign } from "./store-campaign-design";
import { loadStoreEmailContext, type StoreEmailContext } from "./store-brand";

/**
 * Store email campaigns (F-16a) and win-back emails (F-16e), 0129. The
 * ecommerce cron claims one recipient / win-back row and calls these once
 * per id; the email_deliveries claim (type + row id) makes a repeat a no-op.
 * Everything is re-checked right before sending: the campaign still sending,
 * the store live and the seller's, the address not unsubscribed. The seller's
 * text is rendered as React text (StoreCampaignEmail), never as HTML.
 * Never logs an email address.
 */

type Kind = "campaign" | "winback";

const skipped = (reason: string): SendOnceResult => ({ status: "skipped", reason });

/** Test sends per store per rolling 24 hours (campaign and win-back together). */
const TEST_SENDS_PER_STORE_PER_DAY = 10;

async function storeIsLive(storeId: string, sellerId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: stores.id })
    .from(stores)
    .where(
      and(
        eq(stores.id, storeId),
        eq(stores.sellerId, sellerId),
        isNull(stores.deletedAt),
        eq(stores.status, "active"),
        eq(stores.siteStatus, "published"),
      ),
    )
    .limit(1);
  return Boolean(row);
}

/** A win-back email, or a campaign from before the editor, as a design. */
function textDesign(locale: EmailLocale, kind: Kind, content: { subject: string; body: string; ctaLabel: string | null; productIds: readonly string[] }): EmailDesign {
  const messages = getEmailMessages(locale);
  const buttonLabel = content.ctaLabel?.trim() || (kind === "winback" ? messages.winback.shop : messages.storeCampaign.shop);
  return designFromText({ heading: content.subject, body: content.body, buttonLabel, productIds: content.productIds });
}

function buildEmail(params: { store: StoreEmailContext; locale: EmailLocale; kind: Kind; subject: string; email: ResolvedDesign; unsubscribeUrl: string; test?: boolean }) {
  return createElement(StoreCampaignEmail, {
    locale: params.locale,
    brand: params.store.brand,
    storeName: params.store.name,
    kind: params.kind,
    subject: params.subject,
    blocks: params.email.blocks,
    style: params.email.style,
    footer: params.email.footer,
    unsubscribeUrl: params.unsubscribeUrl,
    test: params.test ?? false,
  });
}

/** Win-back subject/body: the seller's text, or the default copy in the store's language. */
function winbackCopy(locale: EmailLocale, storeName: string, subject: string, body: string) {
  const copy = getEmailMessages(locale).winback;
  return {
    subject: subject.trim() || interpolate(copy.subject, { store: storeName }),
    body: body.trim() || interpolate(copy.body, { store: storeName }),
  };
}

/** One campaign recipient (store_email_campaign_recipients.id). */
export async function sendStoreCampaign(recipientId: string): Promise<SendOnceResult> {
  const recipient = await db.query.storeEmailCampaignRecipients.findFirst({
    where: (r, { eq: equals }) => equals(r.id, recipientId),
    with: { campaign: true },
  });
  if (!recipient || !recipient.campaign) return skipped("not_found");
  const campaign = recipient.campaign;
  if (campaign.status !== "sending") return skipped("not_sending");
  if (recipient.storeId !== campaign.storeId) return skipped("not_found");
  const design = readEmailDesign(campaign.design);
  if (campaignSendError({ ...campaign, design })) return skipped("invalid_content");
  if (!(await storeIsLive(campaign.storeId, campaign.sellerId))) return skipped("store_offline");
  if (await isStoreEmailUnsubscribed(campaign.storeId, recipient.email)) return skipped("unsubscribed");

  const locale = resolveEmailLocale(campaign.locale);
  const store = await loadStoreEmailContext(campaign.storeId, locale);
  if (!store || store.sellerId !== campaign.sellerId) return skipped("no_store");
  const email = await resolveCampaignDesign(design ?? textDesign(locale, "campaign", campaign), store, locale);
  // "Use this code" without a code that works is worse than no email.
  if (email.missingCoupon) return skipped("coupon_ended");

  return sendOnce({
    emailType: EMAIL_TYPES.storeCampaign,
    referenceId: recipient.id,
    recipient: recipient.email,
    subject: campaign.subject,
    content: buildEmail({
      store,
      locale,
      kind: "campaign",
      subject: campaign.subject,
      email,
      unsubscribeUrl: emailUnsubscribeUrl(store.url, recipient.unsubscribeToken),
    }),
    from: ORDERS_FROM_ADDRESS,
    fromName: store.name,
    metadata: { storeId: campaign.storeId, campaignId: campaign.id },
  });
}

/** One planned win-back email (store_winback_sends.id). */
export async function sendStoreWinback(sendId: string): Promise<SendOnceResult> {
  const row = await db.query.storeWinbackSends.findFirst({ where: (w, { eq: equals }) => equals(w.id, sendId) });
  if (!row) return skipped("not_found");
  const [storeRow] = await db
    .select({ settings: stores.settings })
    .from(stores)
    .where(and(eq(stores.id, row.storeId), eq(stores.sellerId, row.sellerId)))
    .limit(1);
  if (!storeRow) return skipped("no_store");
  const settings = parseWinbackSettings(storeRow.settings);
  if (!settings.enabled) return skipped("disabled");
  if (!(await storeIsLive(row.storeId, row.sellerId))) return skipped("store_offline");
  if (await isStoreEmailUnsubscribed(row.storeId, row.email)) return skipped("unsubscribed");

  const locale = resolveEmailLocale(row.locale);
  const store = await loadStoreEmailContext(row.storeId, locale);
  if (!store || store.sellerId !== row.sellerId) return skipped("no_store");
  const copy = winbackCopy(locale, store.name, settings.subject, settings.body);

  return sendOnce({
    emailType: EMAIL_TYPES.storeWinback,
    referenceId: row.id,
    recipient: row.email,
    subject: copy.subject,
    content: buildEmail({
      store,
      locale,
      kind: "winback",
      subject: copy.subject,
      email: await resolveCampaignDesign(textDesign(locale, "winback", { ...copy, ctaLabel: null, productIds: [] }), store, locale),
      unsubscribeUrl: emailUnsubscribeUrl(store.url, row.unsubscribeToken),
    }),
    from: ORDERS_FROM_ADDRESS,
    fromName: store.name,
    metadata: { storeId: row.storeId, kind: "winback" },
  });
}

export type CampaignDraftInput = {
  sellerId: string;
  storeId: string;
  kind: "campaign" | "winback";
  draft: { subject: string; body: string; ctaLabel: string | null; productIds: string[]; design?: Record<string, unknown> | null | undefined; locale: "ar" | "en" };
};

type Prepared =
  | { ok: true; store: StoreEmailContext; locale: EmailLocale; subject: string; email: ResolvedDesign }
  | { ok: false; error: string };

/**
 * The dashboard's draft, re-cleaned (links refused) and scoped to the seller's
 * own store. A preview shows an unfinished design without its empty parts; a
 * test send must be ready, like a real one.
 */
async function prepareDraft(input: CampaignDraftInput, { complete }: { complete: boolean }): Promise<Prepared> {
  const parsed = parseCampaignInput(input.draft);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const locale = resolveEmailLocale(input.draft.locale);
  const store = await loadStoreEmailContext(input.storeId, locale);
  if (!store || store.sellerId !== input.sellerId) return { ok: false, error: "not_found" };
  if (input.kind === "winback") {
    const copy = winbackCopy(locale, store.name, parsed.value.subject, parsed.value.body);
    const design = textDesign(locale, "winback", { ...copy, ctaLabel: null, productIds: [] });
    return { ok: true, store, locale, subject: copy.subject, email: await resolveCampaignDesign(design, store, locale) };
  }
  const { design } = parsed.value;
  const contentError = complete || !design ? campaignSendError(parsed.value) : null;
  if (contentError) return { ok: false, error: contentError };
  const email = await resolveCampaignDesign(design ?? textDesign(locale, "campaign", parsed.value), store, locale);
  if (complete && email.missingCoupon) return { ok: false, error: "couponEnded" };
  return { ok: true, store, locale, subject: parsed.value.subject, email };
}

/** The email as customers would see it (the unsubscribe link is a dummy). */
export async function renderStoreCampaignPreview(input: CampaignDraftInput): Promise<{ ok: true; subject: string; html: string } | { ok: false; error: string }> {
  const prepared = await prepareDraft(input, { complete: false });
  if (!prepared.ok) return prepared;
  const html = await render(
    buildEmail({ ...prepared, kind: input.kind, unsubscribeUrl: emailUnsubscribeUrl(prepared.store.url, "0".repeat(32)) }),
  );
  return { ok: true, subject: prepared.subject, html };
}

/**
 * A test send to the seller's own account email (looked up here; the browser
 * never picks it), at most TEST_SENDS_PER_STORE_PER_DAY per store. Logged in
 * email_deliveries (fresh reference id) so the daily count can be read back.
 */
export async function sendStoreCampaignTest(input: CampaignDraftInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const prepared = await prepareDraft(input, { complete: true });
  if (!prepared.ok) return prepared;
  const [user] = await db.select({ email: users.email }).from(users).where(eq(users.id, input.sellerId)).limit(1);
  const to = user?.email?.trim().toLowerCase();
  if (!to || to.endsWith("@temp.local")) return { ok: false, error: "no_email" };

  const [count] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(emailDeliveries)
    .where(
      and(
        eq(emailDeliveries.emailType, EMAIL_TYPES.storeCampaignTest),
        sql`${emailDeliveries.metadata} ->> 'storeId' = ${input.storeId}`,
        gt(emailDeliveries.createdAt, sql`now() - interval '24 hours'`),
      ),
    );
  if ((count?.n ?? 0) >= TEST_SENDS_PER_STORE_PER_DAY) return { ok: false, error: "test_limit" };

  const subject = interpolate(getEmailMessages(prepared.locale).storeCampaign.testSubject, { subject: prepared.subject });
  const content = buildEmail({
    ...prepared,
    kind: input.kind,
    test: true,
    unsubscribeUrl: emailUnsubscribeUrl(prepared.store.url, "0".repeat(32)),
  });
  const referenceId = randomUUID();
  const result = await sendOnce({
    emailType: EMAIL_TYPES.storeCampaignTest,
    referenceId,
    recipient: to,
    subject,
    content,
    from: ORDERS_FROM_ADDRESS,
    fromName: prepared.store.name,
    metadata: { storeId: input.storeId, kind: input.kind },
  });
  return result.status === "sent" ? { ok: true } : { ok: false, error: "send_failed" };
}
