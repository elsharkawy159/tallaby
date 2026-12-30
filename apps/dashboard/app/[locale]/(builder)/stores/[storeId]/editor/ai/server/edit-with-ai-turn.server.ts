import { chargeSiteTurn, createAiMeter, escalatedRunOptions, escalationOffer, runSiteEdit, createReplyDeltas, shouldEscalate, SITE_SURFACES, type AiMeter, type Emit } from "@workspace/agent/site";
import { aiConfigured, aiErrorKind } from "@workspace/ai";
import { parseStoreCurrency } from "@workspace/lib";
import { aiCreditCost } from "@workspace/lib/billing/credit-costs";
import { siteTranslateBatchCount, siteTranslateCredits } from "@workspace/lib/store-sites/ai-translate";
import { collectStoreSiteUntranslated, getStoreForEditor } from "@workspace/lib/store-sites/server";
import { contentWithThemeFiles, validatePageContent, type SectionInstance, type SiteLocale } from "@workspace/store-sections";
import {
  cleanAgentReply,
  cleanAgentSuggestions,
  serializeSiteOutline,
  stripReplyGreeting,
  siteOutline,
  siteOutlineEntry,
  type EditorAgentImage,
  type SiteOutlineEntry,
} from "@workspace/store-sections/agent-server";
import { CODE_SERVER_CHECKS } from "@workspace/store-sections/code-server";
import type { StaffPermission } from "@workspace/lib/staff";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { turnText, withTurnLog, type LoggedTurn } from "@/lib/ai-messages/log-turn.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { revalidateDashboardPath } from "@/lib/i18n/revalidate-dashboard-path.server";
import { createSharedRateLimiter } from "@workspace/redis";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { builderEnabled } from "@/app/[locale]/(main)/ai-builder/builder-access.server";
import { DRAG_DROP_AI_AVAILABLE, EDIT_WITH_AI_AVAILABLE } from "../../editor-entry.lib";
import { mediaImageCheck, mediaPathsIn, ownMediaImages, type AgentMediaImage } from "../../server/agent-images.server";
import { agentLookCheck } from "../../server/agent-look.server";
import { photoReply } from "../../server/agent-photos.lib";
import { isPhotoRequest, photoCard, photoCategories, photoSectionOf } from "../../server/agent-photos.server";
import { createAgentRenderCache, renderAgentCodePreviews } from "../../server/agent-previews.server";
import { loadCodePreviewStore } from "../../server/code-preview.data";
import {
  AI_BUILDER_HREF,
  editWithAiInputSchema,
  type EditWithAiCard,
  type EditWithAiError,
  type EditWithAiResult,
  type EditWithAiRoute,
  type EditWithAiTargetInput,
  type EditWithAiTurnView,
} from "./edit-with-ai.dto";
import {
  EDIT_WITH_AI_ADVICE_SYSTEM,
  EDIT_WITH_AI_ROUTER_SYSTEM,
  editWithAiAdviceSchema,
  editWithAiAdviceText,
  editWithAiRouterSchema,
  editWithAiRouterText,
  MAX_ADVICE_REPLY_LENGTH,
  isFollowUpByCode,
  outOfReach,
  pageByCode,
  pageFacts,
  pickTargetByCode,
  routeByCode,
  scopeByCode,
  wantsNewStore,
  wantsPublish,
  wantsSiteTranslate,
  type CodeTarget,
  type EditWithAiPageContext,
} from "./edit-with-ai.lib";
import { agentErrorKey, editWithAiContext, editWithAiRuntime, runStoreAgentTurn, storeTurnSummary, toProposalView } from "./edit-with-ai-agent.server";
import { loadSitePictures, verifyEditWithAiAttachments } from "./edit-with-ai-files.server";

/**
 * "Edit with AI" (owner request 2026-11-26): the chat of the website editor's
 * AI layout. One turn can change the site's DRAFTS (it returns validated ops
 * that the editor applies to its own drafts as one undo step; this action
 * writes nothing, and autosave saves them through the normal validated draft
 * save), propose store changes (products, settings, shipping, theme) as
 * confirm cards of the agent core, or turn an attached products file into a
 * card that opens the existing from-file import. Nothing is published: the
 * seller's Publish button calls the editor's existing `publish` action.
 *
 * A site turn reads the SAVED drafts: the editor saves its pending edits
 * before every turn, so they are what the canvas shows. The page and the
 * selected section come from the client as ids only and must exist in those
 * drafts.
 *
 * A follow-up that names nothing ("make it bigger") edits where the last
 * change went (`lastTarget`, ids checked like the selection); a request that
 * names another page ("on the About page") runs on that page, which the
 * editor then opens. The model sees up to 3 of the turn's photos.
 *
 * Order of checks: the store is the session seller's (or shared with them,
 * with `website.manage`; the owner's account pays) and writable, the
 * `editor_agent` switch, AI is set up, a burst limit, the input caps and the
 * attachments (uploaded, this seller's and store's, real type), the daily
 * cap, then 1 AI credit for a site turn (claimed before the edit call, given
 * back when no op applied or the answer came from the result cache).
 * A store-data turn costs its skill's price per message (`storeTurn`, F-136),
 * and confirming a card it proposed is free. Logs ids and counts only.
 *
 * Cost (docs/ai.md): code routes, picks the section and tells a page-wide
 * request when it can; else one `fast`, thinking-minimal router call on a
 * capped outline; then the editor agent's one `fast` call (one retry only
 * for a failed code op). A page-wide request shows the model the page's tree
 * sections within `MAX_PAGE_PROMPT_BYTES`, still in that one call.
 *
 * Two answers change nothing and cost no credit: "advice" (a question about
 * the website: one `fast` call on the capped outline and facts counted by
 * code; it counts toward the daily cap) and "help" (something this chat
 * can't do: code answers with a link to the page that does it, no model).
 */

const SURFACE = SITE_SURFACES.chat;
const ROUTER_OUTPUT_TOKENS = 300;
/** An advice answer is at most 900 characters and 3 short suggestions. */
const ADVICE_OUTPUT_TOKENS = 1000;

// Bursts only; the daily cap is the real, cross-instance limit.
const turnLimiter = createSharedRateLimiter({ name: "ai-edit-with-ai", limit: 10, windowMs: 60_000 });

export const fail = <T>(error: EditWithAiError): EditWithAiResult<T> => ({ success: false, error });

/** `sellerId` is the store owner's account (every query, cap and credit); `userId` is who is signed in, which for staff is someone else. */
export type Access = { sellerId: string; storeId: string; userId: string; storeName: string; permissions: readonly StaffPermission[] };

export async function access(storeId: unknown): Promise<Access | EditWithAiError> {
  try {
    const found = await requireStoreOrStaff(String(storeId ?? ""), "website.manage", { forWrite: true });
    return { sellerId: found.seller.sellerId, storeId: found.store.id, userId: found.actor.userId, storeName: found.store.name, permissions: found.actor.permissions };
  } catch (error) {
    if (!isAccessError(error)) throw error;
    return error.code === "store_read_only" ? "readOnly" : "notFound";
  }
}

/**
 * What each part of the chat needs beside `website.manage`, the same as its
 * dashboard page (F-09d). The website's own skills (theme, brand, pages) need
 * nothing more; a skill that isn't listed is refused to staff.
 */
const SKILL_PERMISSIONS: Record<string, readonly StaffPermission[]> = {
  // It adds, changes and deletes products.
  products: ["products.add", "products.edit", "products.delete"],
  settings: ["store.settings"],
  shipping: ["store.settings"],
  design: ["website.manage"],
  brand: ["website.manage"],
  pages: ["website.manage"],
};

/** Whether this person may use a skill in this store (the owner has every permission). Deny by default. */
export const canUseSkill = (who: Pick<Access, "permissions">, skill: string): boolean => {
  const needed = Object.hasOwn(SKILL_PERMISSIONS, skill) ? SKILL_PERMISSIONS[skill] : undefined;
  return needed !== undefined && needed.every((permission) => who.permissions.includes(permission));
};

/**
 * The platform kill switch (F-83c): a missing row means off. Edit with AI off
 * in code (`EDIT_WITH_AI_AVAILABLE`, owner 2026-12-01) is off too, so every
 * action below refuses before any AI call, upload or credit.
 */
export const switchOn = async () => EDIT_WITH_AI_AVAILABLE && (await isSwitchOn("editor_agent").catch(() => false));

function emptyView(route: EditWithAiRoute, reply: string): EditWithAiTurnView {
  return { reply, route, siteChanges: null, proposals: [], cards: [], suggestions: [], links: [], rejected: [], creditsUsed: 0, creditsRemaining: null };
}

const REPLIES = {
  import: { ar: "جهزت لك ملف المنتجات. اضغط على البطاقة عشان تراجع المنتجات قبل ما تضيفها.", en: "Your products file is ready. Open the card to review the products before adding them." },
  noTarget: { ar: "مش لاقي الجزء ده في الموقع. قولّي اسم القسم أو مكانه.", en: "I couldn't find that part of the site. Tell me the section's name or where it is." },
  none: { ar: "قولّي تحب تغيّر إيه في موقعك أو منتجاتك.", en: "Tell me what you'd like to change on your site or products." },
  help: { ar: "ده مش بيتعمل من المحادثة دي. هتلاقيه في الصفحة دي من لوحة التحكم:", en: "I can't do that from this chat. You'll find it on this page of your dashboard:" },
  builder: { ar: "المتجر الجديد بيتعمل من منشئ المتاجر بالذكاء الاصطناعي. افتحه من هنا:", en: "A new store is made with the AI Store Builder. Open it here:" },
  translate: { ar: "أقدر أترجم كل الكلام اللي ملوش ترجمة في موقعك. شوف التكلفة واضغط ترجم.", en: "I can translate all the text on your site that has no translation yet. Check the cost and tap Translate." },
  noPermission: { ar: "دورك في المتجر ده مش بيسمح بالتغيير ده. اطلبه من صاحب المتجر.", en: "Your role in this store can't change this. Ask the store owner." },
  translated: { ar: "كل الكلام في موقعك مترجم خلاص.", en: "All the text on your site is already translated." },
} as const;

/**
 * The site translation card's price, or null when the editor's AI translation
 * is off (`DRAG_DROP_AI_AVAILABLE`, the same gate `translateSiteWithAi` checks)
 * or the store can't be read: then the request goes on as an edit. Code only.
 */
async function siteTranslateOffer(sellerId: string, storeId: string): Promise<{ batches: number; credits: number } | null> {
  if (!DRAG_DROP_AI_AVAILABLE) return null;
  const collected = await collectStoreSiteUntranslated(sellerId, storeId).catch(() => null);
  if (!collected?.success) return null;
  const batches = siteTranslateBatchCount(collected.data.texts);
  return { batches, credits: siteTranslateCredits(batches) };
}


/** The turn, saved in the AI message log (0225): the reply, what it changed and the changes it asked to confirm. */
export async function runEditWithAiSurface(storeId: string, input: unknown, emit: Emit, abortSignal?: AbortSignal): Promise<EditWithAiResult<EditWithAiTurnView>> {
  return withTurnLog(SURFACE.feature, input, (log) => runTurn(storeId, input, emit, abortSignal, log), (view) => turnText(view.reply, [...(view.siteChanges?.applied ?? []), ...view.proposals.map((p) => p.tool)]));
}

async function runTurn(storeId: string, input: unknown, emit: Emit, abortSignal: AbortSignal | undefined, log: LoggedTurn): Promise<EditWithAiResult<EditWithAiTurnView>> {
  const who = await access(storeId);
  if (typeof who === "string") return fail(who);
  const { sellerId } = who;
  const ownStoreId = who.storeId;

  // Model calls a day for this feature (router + edit); x10 on Pro.
  const meter = createAiMeter({ sellerId, storeId: ownStoreId, feature: SURFACE.feature, dailyLimitEnv: SURFACE.dailyLimitEnv, ...(abortSignal && { abortSignal }) });
  /** A store-data turn runs on the agent core, not through the meter. */
  let agentModel: string | null = null;
  Object.assign(log, { sellerId, storeId: ownStoreId, model: () => agentModel ?? meter.modelId } satisfies LoggedTurn);

  try {
    if (!(await switchOn())) return fail("notFound");
    if (!aiConfigured()) return fail("aiUnavailable");
    if (!(await turnLimiter.consume(`edit-ai:${sellerId}`)).ok) return fail("rateLimited");
    const parsed = editWithAiInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const turn = parsed.data;
    log.mediaCount = turn.attachments.length;

    const verified = turn.attachments.length ? await verifyEditWithAiAttachments(sellerId, ownStoreId, turn.attachments) : { ok: true as const, images: [], files: [], recorded: false };
    if (!verified.ok) return fail("attachmentInvalid");
    if (verified.recorded) revalidateDashboardPath(`/stores/${ownStoreId}/website/media`);

    emit({ type: "step", key: "reading" });
    // Store media the seller linked in the message: paths only, checked as this store's before any use.
    const mentioned = mediaPathsIn(turn.message).filter((p) => !verified.images.some((i) => i.path === p));
    const code = routeByCode({ message: turn.message, hasFile: verified.files.length > 0, imageCount: verified.images.length + mentioned.length });
    /** This turn's uploads, and the store's own media the seller linked. */
    const turnMedia = async (): Promise<AgentMediaImage[]> => [...verified.images, ...(mentioned.length ? await ownMediaImages(sellerId, ownStoreId, mentioned) : [])];

    // Staff: refused before any model call, cap or credit (the router's own pick is checked below too).
    const refused = (route: string) => {
      const skill = route === "import" ? "products" : route;
      return Object.hasOwn(SKILL_PERMISSIONS, skill) && !canUseSkill(who, skill);
    };
    if (code && refused(code.route)) return { success: true, data: emptyView("help", REPLIES.noPermission[turn.uiLocale]) };

    // A products file never runs a model: the card opens the existing import with it.
    if (code?.route === "import") {
      const cards: EditWithAiCard[] = verified.files.map((file) => ({
        kind: "import_products",
        fileRef: file.path,
        fileName: file.name,
        href: `/stores/${ownStoreId}/products/add/from-file?aiFile=${encodeURIComponent(file.path)}`,
      }));
      console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "import", files: cards.length });
      return { success: true, data: { ...emptyView("import", REPLIES.import[turn.uiLocale]), cards } };
    }

    // Two cards code answers on its own (no model, no cap, nothing charged by the message).
    // A new store is the AI Store Builder's job: a link there, never a second build here.
    if (code?.route !== "advice" && wantsNewStore(turn.message) && builderEnabled()) {
      console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "builder" });
      return { success: true, data: { ...emptyView("builder", REPLIES.builder[turn.uiLocale]), cards: [{ kind: "open_builder", href: AI_BUILDER_HREF }] } };
    }
    // The whole site's missing language: the editor's own AI translation, priced per batch, run when the seller taps the card.
    if (code?.route !== "advice" && wantsSiteTranslate(turn.message)) {
      const offer = await siteTranslateOffer(sellerId, ownStoreId);
      if (offer) {
        console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "translate", batches: offer.batches });
        return offer.batches > 0
          ? { success: true, data: { ...emptyView("translate", REPLIES.translate[turn.uiLocale]), cards: [{ kind: "translate_site", ...offer }] } }
          : { success: true, data: emptyView("translate", REPLIES.translated[turn.uiLocale]) };
      }
    }

    // Something this chat can't do, said plainly: code answers with the page that does it (no model, no cap).
    // A website edit that only mentions such a thing ("write cash on delivery in the banner") goes on as an edit,
    // and so do a question (advice), a product request and the store's brand and pages.
    if (code?.route !== "advice" && code?.route !== "products" && code?.route !== "brand" && code?.route !== "pages") {
      const help = outOfReach(turn.message, ownStoreId, { strongOnly: true }).filter((link) => code?.route !== "site" || link.key === "pages");
      if (help.length) {
        console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "help", links: help.length });
        return { success: true, data: { ...emptyView("help", REPLIES.help[turn.uiLocale]), links: help } };
      }
    }

    const opened = await meter.open();
    if (!opened.ok) return fail(opened.error);

    const [editor, row, allowCode] = await Promise.all([
      getStoreForEditor(sellerId, ownStoreId),
      loadCodePreviewStore(sellerId, ownStoreId, undefined),
      isSwitchOn("code_sections").catch(() => false),
    ]);
    if (!editor || !row) return fail("notFound");
    const defaultLocale: SiteLocale = editor.store.defaultLocale === "en" ? "en" : "ar";
    const locales = (editor.store.supportedLocales ?? []).filter((l): l is SiteLocale => l === "ar" || l === "en");
    // The language the canvas shows, only when it is one of the store's.
    const contentLocale: SiteLocale = turn.contentLocale && (turn.contentLocale === defaultLocale || locales.includes(turn.contentLocale)) ? turn.contentLocale : defaultLocale;
    const openPage = turn.pageId ? editor.pages.find((p) => p.id === turn.pageId) : (editor.pages.find((p) => p.isHome) ?? editor.pages[0]);
    if (!openPage) return fail("notFound");
    // "Change the title on the About page": that page, when nothing is selected on the open one.
    const namedPageId = !turn.target && (!code || code.route === "site" || code.route === "advice") ? pageByCode(turn.message, editor.pages) : null;
    const page = (namedPageId && editor.pages.find((p) => p.id === namedPageId)) || openPage;
    const checkedPage = validatePageContent(page.draftContent ?? { sections: [] }, { serverChecks: CODE_SERVER_CHECKS, ...(editor.theme && { theme: editor.theme }) });
    if (!checkedPage.success) return fail("generic");
    const pageContent = { data: contentWithThemeFiles(checkedPage.data, editor.theme) };
    const header = validChrome(editor.store.sharedHeader);
    const footer = validChrome(editor.store.sharedFooter);
    const outline = siteOutline(pageContent.data.sections, defaultLocale);
    const pageContext: EditWithAiPageContext = { name: pageName(page.name, defaultLocale), kind: page.kind === "product" ? "product" : page.isHome ? "home" : "page" };
    const outlineText = () => serializeSiteOutline({ page: outline, header: header ? siteOutlineEntry(header, defaultLocale) : null, footer: footer ? siteOutlineEntry(footer, defaultLocale) : null });
    // The canvas selection: ids only, used only when they are in the loaded drafts.
    const selected = selectedTarget(turn.target, pageContent.data.sections, !!header, !!footer);
    // Where the previous turn's change went, checked the same way.
    const last = selectedTarget(turn.lastTarget, pageContent.data.sections, !!header, !!footer);
    const withCredits = async (view: EditWithAiTurnView): Promise<EditWithAiTurnView> => ({ ...view, creditsRemaining: await meter.creditsLeft() });

    // Route and section: code first, else one cheap router call on the outline.
    let route: Exclude<EditWithAiRoute, "import" | "help"> | null = code ? code.route : null;
    let target: CodeTarget | null = null;
    /** A site turn about the whole page: the model reads the page's sections, not one. */
    let pageScope = false;
    const routerCall = () =>
      meter.model({
        schema: editWithAiRouterSchema,
        system: EDIT_WITH_AI_ROUTER_SYSTEM,
        text: editWithAiRouterText({ outlineText: outlineText(), message: turn.message, imageCount: verified.images.length, page: pageContext, selected: !!selected, history: turn.history, last }),
        maxOutputTokens: ROUTER_OUTPUT_TOKENS,
      });

    // "Make it bigger": the selected section, else where the last change went. Every word is a look or a pronoun, so no router call.
    // "Change the photo" with a section selected is about that section too (a product's own photo is the products skill's).
    const wantsPhoto = isPhotoRequest(turn.message) && !/منتج|\bproducts?\b/i.test(turn.message);
    const followUp = route !== null ? null : isFollowUpByCode(turn.message) ? (selected ?? last) : wantsPhoto ? selected : null;
    if (followUp) {
      route = "site";
      target = followUp;
    } else if (route === null || route === "site") {
      // A selected section is the target; else code picks it when it can.
      target = route === "site" ? (selected ?? pickTargetByCode({ message: turn.message, outline, hasHeader: !!header, hasFooter: !!footer })) : null;
      // "A new photo for this section" adds no section.
      if (wantsPhoto && target?.kind === "page" && target.add) target = null;
      // "غير صور الأقسام": the one section that lists the store's categories, or the one the request names.
      const photoSection = wantsPhoto && !target && !selected ? photoSectionOf(turn.message, pageContent.data.sections) : null;
      if (photoSection) {
        route = "site";
        target = { kind: "page", sectionId: photoSection };
      }
      // Code can tell the request is about the whole page: no router call.
      if (route === "site" && !target && scopeByCode(turn.message) === "page") {
        target = { kind: "page" };
        pageScope = true;
      }
      if (!target) {
        let routed: Awaited<ReturnType<typeof routerCall>>;
        try {
          emit({ type: "step", key: "routing" });
          routed = await routerCall();
        } catch (error) {
          console.error("[edit-with-ai] router failed", { storeId: ownStoreId, kind: aiErrorKind(error) });
          return fail("aiFailed");
        }
        if (route === null) route = routed.route;
        if (route === "none") {
          console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "none", calls: meter.calls });
          return { success: true, data: await withCredits({ ...emptyView("none", stripReplyGreeting((routed.reply ?? "").trim()).slice(0, 300) || REPLIES.none[turn.uiLocale]), links: outOfReach(turn.message, ownStoreId) }) };
        }
        if (route === "site") {
          target = selected ?? targetFromRouter(routed, outline, !!header, !!footer);
          // The whole page, when the router (or code, when the router left the scope out) says so and nothing is selected.
          if (!selected && target?.kind === "page" && !target.sectionId && (routed.scope === "page" || (routed.scope == null && scopeByCode(turn.message) === "page") || isPhotoRequest(turn.message))) {
            target = { kind: "page" };
            pageScope = true;
          }
        }
      }
    }

    // ---- A question about the website: an answer and follow-ups, no ops and no credit ----
    if (route === "advice") {
      let advice: { reply: string; suggestions: string[] | null };
      const nextDelta = createReplyDeltas();
      try {
        // The facts are counted by code and the answer is short copy, so no reasoning budget (docs/ai.md rule 5).
        advice = await meter.model({
          schema: editWithAiAdviceSchema,
          system: EDIT_WITH_AI_ADVICE_SYSTEM,
          text: editWithAiAdviceText({
            outlineText: outlineText(),
            message: turn.message,
            facts: pageFacts(pageContent.data.sections, outline),
            page: pageContext,
            selected: !!selected,
            locales: locales.length ? locales : [defaultLocale],
            history: turn.history,
          }),
          maxOutputTokens: ADVICE_OUTPUT_TOKENS,
          onPartial: (partial) => {
            const text = nextDelta((partial as { reply?: unknown } | null)?.reply as string | undefined);
            if (text) emit({ type: "reply_delta", text });
          },
        });
      } catch (error) {
        console.error("[edit-with-ai] advice failed", { storeId: ownStoreId, kind: aiErrorKind(error) });
        return fail("aiFailed");
      }
      const suggestions = cleanAgentSuggestions(advice.suggestions);
      console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "advice", calls: meter.calls, suggestions: suggestions.length });
      return {
        success: true,
        data: await withCredits({ ...emptyView("advice", cleanAgentReply(advice.reply, MAX_ADVICE_REPLY_LENGTH) || REPLIES.none[turn.uiLocale]), suggestions }),
      };
    }

    if (route !== "site" && refused(route!)) return { success: true, data: await withCredits(emptyView("help", REPLIES.noPermission[turn.uiLocale])) };

    if (route !== "site") {
      emit({ type: "step", key: "proposing" });
      const answered = await storeTurn({
        who,
        route: route as StoreRoute,
        message: turn.message,
        uiLocale: turn.uiLocale,
        history: turn.history,
        // The brand skill takes photos by media path: this store's verified media only (never a signed link).
        images: route === "brand" ? await turnMedia() : verified.images,
        currency: parseStoreCurrency(row.settings).currency,
        meter,
        abortSignal,
        onModel: (modelId) => {
          agentModel = modelId;
        },
      });
      if (!answered.success) return answered;
      const data = await withCredits(answered.data);
      if (abortSignal?.aborted) {
        await meter.refund();
        return fail("stopped");
      }
      return { success: true, data };
    }

    // ---- A site turn ----
    const noTarget = async () => ({ success: true as const, data: await withCredits({ ...emptyView("site", REPLIES.noTarget[turn.uiLocale]), links: outOfReach(turn.message, ownStoreId) }) });
    if (!target) return await noTarget();
    const chrome = target.kind === "header" ? header : target.kind === "footer" ? footer : null;
    if (target.kind !== "page" && !chrome) return await noTarget();
    const sectionId = target.kind === "page" ? target.sectionId : undefined;
    const section = target.kind === "page" ? (sectionId ? (pageContent.data.sections.find((s) => s.id === sectionId) ?? null) : null) : chrome;
    if (target.kind === "page" && sectionId && !section) return await noTarget();

    // Photos: this turn's uploads, and the store's media the seller linked in the message.
    const media = await turnMedia();
    const images: EditorAgentImage[] = media.map(({ src, label }) => ({ src, label }));
    // The model looks at them too (content to use, or a look to follow); one that can't be read is only listed.
    const pictures = await loadSitePictures(sellerId, ownStoreId, media);

    // Page scope only with nothing targeted: the core checks it again and marks the target it returns.
    const pageSections = pageScope && target.kind === "page" && !sectionId ? pageContent.data.sections : undefined;
    // A section that lists the store's categories: their photos can be changed from here. On a page turn only for a photo request.
    const listed = section ? [section] : pageSections && isPhotoRequest(turn.message) ? pageSections : [];
    const categories = listed.length ? await photoCategories(sellerId, ownStoreId, listed) : [];
    // The price comes from the credit table (F-136); a free feature takes nothing.
    // "Try with the stronger AI" (F-142i): only with the smart tier set up and code on; else a normal turn at the normal price.
    const escalated = shouldEscalate(turn.escalate, allowCode);
    const charged = await chargeSiteTurn(meter, escalated);
    if (!charged.ok) return fail(charged.error);

    const agentTarget = target.kind === "page" ? { kind: "page" as const, ...(sectionId && { sectionId }) } : { kind: target.kind };
    // Settled by the runner: a turn that changed nothing, or came back from the cache, is free.
    // One cache per turn: the look check's render is reused for the final previews.
    const renderCache = createAgentRenderCache();
    const outcome = await runSiteEdit(meter, opened.remaining, {
      message: turn.message,
      uiLocale: turn.uiLocale,
      contentLocale,
      target: agentTarget,
      section,
      outline: outline.map(({ id, name, kind }) => ({ id, name, kind })),
      history: turn.history,
      store: { name: row.name, defaultLocale, locales: locales.length ? locales : [defaultLocale], colors: asRecord(row.colors), typography: asRecord(row.typography) },
      allowCode,
      theme: editor.theme,
      // The saved drafts (the editor saved its pending edits before the turn): the page, or the header or footer alone.
      content: target.kind === "page" ? { sections: pageContent.data.sections } : { sections: [chrome!] },
      page: pageContext,
      ...(pageSections && { pageSections }),
      images,
      ...(pictures.length && { pictures }),
      allowImage: mediaImageCheck(media),
      photos: true,
      categories,
      // The code it writes is drawn and checked for looks; problems join the one retry (F-142h).
      checkRendered: agentLookCheck(sellerId, ownStoreId, { ...row, pageKind: page.kind ?? null }, contentLocale, defaultLocale, renderCache),
      suggestions: true,
      ...escalatedRunOptions(escalated),
    }, undefined, emit);
    if (!outcome.ok) {
      console.error("[edit-with-ai] model call failed", { storeId: ownStoreId, kind: outcome.kind });
      return fail("aiFailed");
    }
    const { result, pointsUsed } = outcome;
    // Stopped after the model answered: the editor applies nothing, so the point goes back.
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }

    // Places the seller wants a photo in: real photos to tap, under the reply.
    const photos = result.photoAsks.length
      ? await photoCard({ sellerId, storeId: ownStoreId, asks: result.photoAsks, part: target.kind, pageId: page.id, attached: media, permissions: who.permissions })
      : null;
    const photoCards: EditWithAiCard[] = photos ? [{ kind: "pick_photos", photos }] : [];
    const reply = photoReply(result, photos, turn.message, turn.uiLocale);
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }

    const rejected = result.rejected.map(({ index, code: reason }) => ({ index, code: reason }));
    if (result.applied.length === 0) {
      const escalate = escalationOffer(result, { allowCode, escalated });
      if (photos) {
        console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "site", target: target.kind, photos: photos.places.length, calls: meter.calls });
        return { success: true, data: await withCredits({ ...emptyView("site", reply), cards: photoCards, rejected, creditsUsed: pointsUsed }) };
      }
      // Places this role may not change: nothing to tap, so the message is free.
      if (result.photoAsks.length) await meter.refund();
      return { success: true, data: await withCredits({ ...emptyView("site", reply), suggestions: result.suggestions, links: outOfReach(turn.message, ownStoreId), rejected, ...(escalate && { escalate }) }) };
    }

    // Nothing is written here: the editor applies the ops to its drafts (one undo step) and autosave saves them.
    // A turn that came back from the result cache is free (settled by the runner).
    const creditsUsed = pointsUsed;
    // The code elements the ops wrote, rendered for the canvas exactly as the editor's own agent does.
    const previews = result.codeNodes.length
      ? await withinPreviewTime(renderAgentCodePreviews(sellerId, ownStoreId, { ...row, pageKind: page.kind ?? null }, contentLocale, defaultLocale, result.codeNodes.slice(0, MAX_TURN_PREVIEWS), renderCache))
      : {};

    console.info("[edit-with-ai] turn", { storeId: ownStoreId, route: "site", target: target.kind, scope: result.target.scope ?? "section", applied: result.applied.length, rejected: rejected.length, calls: meter.calls, retried: result.retried, code: allowCode, escalated, images: images.length, pictures: pictures.length, otherPage: page.id !== openPage.id });
    const creditsRemaining = await meter.creditsLeft();
    if (abortSignal?.aborted) {
      await meter.refund();
      return fail("stopped");
    }
    return {
      success: true,
      data: {
        reply,
        route: "site",
        // The target the core checked the ops against (page scope marked), so the editor applies them the same way.
        siteChanges: { pageId: page.id, target: result.target, changed: changedPlace(result), ops: result.ops, applied: result.summary, previews, contentLocale },
        proposals: [],
        cards: photoCards,
        suggestions: result.suggestions,
        links: [],
        rejected,
        creditsUsed,
        creditsRemaining,
      },
    };
  } catch (error) {
    await meter.refund();
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    // Ids only: never the message, the files or the code.
    console.error("[edit-with-ai] failed", { storeId: ownStoreId });
    return fail("generic");
  }
}

/** A page-wide turn can change many code sections: the first ones are drawn here, the canvas draws the rest itself, as after a reload. */
const MAX_TURN_PREVIEWS = 8;
const PREVIEWS_TIMEOUT_MS = 6_000;

/** Previews are a head start for the canvas, never a reason to lose or hold a finished answer. */
async function withinPreviewTime<T extends object>(work: Promise<T>): Promise<T | Record<string, never>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<Record<string, never>>((resolve) => (timer = setTimeout(() => resolve({}), PREVIEWS_TIMEOUT_MS)));
  return Promise.race([work.catch(() => ({})), late]).finally(() => clearTimeout(timer));
}

/** The one place a turn's ops changed, for the next message ("make it bigger"); null for several places or a section that is gone. */
function changedPlace(result: { target: { kind: "page" | "header" | "footer" }; applied: readonly { sectionId: string }[]; content: { sections: readonly SectionInstance[] } }): EditWithAiTargetInput | null {
  if (result.target.kind !== "page") return { kind: result.target.kind };
  const [sectionId, ...others] = new Set(result.applied.map((a) => a.sectionId));
  return sectionId && !others.length && result.content.sections.some((s) => s.id === sectionId) ? { kind: "page", sectionId } : null;
}

type StoreRoute = "products" | "settings" | "shipping" | "design" | "brand" | "pages";

/**
 * A store-data turn on the agent core: confirm cards only, nothing written.
 * Credits (F-136): the message costs `aiCreditCost("agent_<skill>")` (products
 * 3, the others 1), claimed before the agent runs once credits are live and
 * given back when the turn fails or the model answered nothing; confirming a
 * card it proposed is free (`chargeWrites: false` on the runtime).
 */
async function storeTurn(input: {
  who: Access;
  route: StoreRoute;
  message: string;
  uiLocale: "ar" | "en";
  history: readonly { role: "user" | "assistant"; text: string }[];
  images: readonly { src: string; path?: string }[];
  currency: string;
  meter: AiMeter;
  abortSignal?: AbortSignal;
  /** The model that answered, for the message log. */
  onModel: (modelId: string | null) => void;
}): Promise<EditWithAiResult<EditWithAiTurnView>> {
  const { sellerId, storeId } = input.who;
  const feature = `agent_${input.route}` as const;
  const price = aiCreditCost(feature);
  // The agent core makes its own model calls (not through the meter), so the point is claimed and refunded here.
  const charged = await input.meter.charge(price, feature);
  if (!charged.ok) return fail(charged.error);
  let held = input.meter.billingLive && price > 0;
  const refund = async () => {
    if (held) await input.meter.refund();
    held = false;
  };
  const publishProducts = input.route === "products" && wantsPublish(input.message);
  const ctx = editWithAiContext({ sellerId, storeId, userId: input.who.userId, locale: input.uiLocale, publishProducts });
  const runtime = editWithAiRuntime(sellerId, storeId);
  try {
    const result = await runStoreAgentTurn(runtime, ctx, {
      skillId: input.route,
      message: input.message,
      stateSummary: storeTurnSummary({ route: input.route, images: input.images, currency: input.currency, publishProducts, history: input.history }),
    }, input.abortSignal ? { abortSignal: input.abortSignal } : {});
    input.onModel(result.modelId ?? null);
    // Stopped: the seller never sees the answer or its cards, so the skill price goes back.
    if (input.abortSignal?.aborted) {
      await refund();
      return fail("stopped");
    }
    // No answer and no card: the seller got nothing, so the message is free.
    if (!result.text.trim() && result.proposals.length === 0) await refund();
    const creditsUsed = held ? price : 0;
    console.info("[edit-with-ai] turn", { storeId, route: input.route, proposals: result.proposals.length, rejected: result.rejected.length, steps: result.steps, credits: creditsUsed });
    return {
      success: true,
      data: {
        ...emptyView(input.route, stripReplyGreeting(result.text)),
        proposals: result.proposals.map(toProposalView),
        // Nothing proposed: when the request names something done elsewhere, say where.
        links: result.proposals.length ? [] : outOfReach(input.message, storeId),
        rejected: result.rejected.map(({ tool, code }) => ({ tool, code })),
        creditsUsed,
      },
    };
  } catch (error) {
    await refund();
    if (input.abortSignal?.aborted) return fail("stopped");
    const key = agentErrorKey(error);
    console.error("[edit-with-ai] agent turn failed", { storeId: input.who.storeId, route: input.route, error: key });
    return fail(key === "actionFailed" ? "aiFailed" : key);
  }
}

/** A page's name for the prompt, in the store's default language (names may be stored per language). */
function pageName(name: unknown, locale: SiteLocale): string {
  if (typeof name === "string") return name;
  const bag = asRecord(name);
  const value = bag?.[locale] ?? bag?.ar ?? bag?.en;
  return typeof value === "string" ? value : "";
}

function targetFromRouter(routed: { target: "page" | "header" | "footer" | null; sectionId: string | null }, outline: readonly SiteOutlineEntry[], hasHeader: boolean, hasFooter: boolean): CodeTarget | null {
  if (routed.target === "header") return hasHeader ? { kind: "header" } : null;
  if (routed.target === "footer") return hasFooter ? { kind: "footer" } : null;
  if (!routed.sectionId) return { kind: "page", add: true };
  // Only an id of the outline: a made-up one picks nothing.
  return outline.some((entry) => entry.id === routed.sectionId) ? { kind: "page", sectionId: routed.sectionId } : null;
}

/** The client's selection as a target, only when the saved drafts have it; anything else is no selection. */
function selectedTarget(input: EditWithAiTargetInput | undefined, sections: readonly SectionInstance[], hasHeader: boolean, hasFooter: boolean): CodeTarget | null {
  if (!input) return null;
  if (input.kind !== "page") return (input.kind === "header" ? hasHeader : hasFooter) ? { kind: input.kind } : null;
  return sections.some((section) => section.id === input.sectionId) ? { kind: "page", sectionId: input.sectionId } : null;
}

function validChrome(value: unknown): SectionInstance | null {
  if (!value) return null;
  const checked = validatePageContent({ sections: [value] }, { serverChecks: CODE_SERVER_CHECKS });
  return checked.success ? (checked.data.sections[0] ?? null) : null;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value != null && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

