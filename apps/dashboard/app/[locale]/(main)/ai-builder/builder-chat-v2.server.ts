import { createHash, randomUUID } from "node:crypto";
import { aiConfigured, aiErrorKind, generateStructured } from "@workspace/ai";
import { and, db, desc, eq, isNull, storeBuildIntakes, storeBuilds, stores, users } from "@workspace/db";
import { getServiceClient } from "@workspace/db/supabase/service";
import { PHOTO_EXTENSIONS } from "@workspace/lib/images";
import { shrinkStoredPhoto } from "@/lib/images/shrink-photo.server";
import { getBillingState } from "@workspace/lib/billing/server";
import { INTAKE_LIMITS, STORE_BUILD_INTAKE_BUCKET, intakeTypeFromName, isIntakeFileType, isIntakeId } from "@workspace/lib/store-builds";
import { STORE_INDUSTRIES } from "@workspace/store-editor/lib/industries.lib";
import { scoreTemplates, nextTemplates } from "@workspace/store-editor/lib/template-shortlist.lib";
import { formatPhone } from "@workspace/store-sections/social";
import { TEMPLATE_STYLES, type TemplateStyle } from "@workspace/store-sections/templates";
import { mapColumns } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file-run.server";
import { applyMapping, buildSheetModel, columnSamples, type SheetModel } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.lib";
import type { ColumnMapping, MappingSource } from "@/app/[locale]/(main)/stores/[storeId]/products/add/from-file/from-file.dto";
import {
  BUILDER_FEATURES,
  BUILDER_LIMITS,
  builderIntakeOutputSchema,
  builderIntakeWithMappingOutputSchema,
  builderIntakeWithShotsOutputSchema,
  type BuilderAnswerValue,
  type BuilderErrorCode,
  type BuilderIntakeOutput,
  type BuilderShotsOutput,
  type BuilderState,
} from "./builder.dto";
import { isAutoSubdomain, readSocialLinks, withSellerMessage } from "./builder.lib";
import { agentMessage, applyAgentActions, SETUP_AGENT_RULES, setupAgentOutputSchema, setupAgentText } from "./builder-agent.lib";
import { builderNiche } from "./builder-niche.lib";
import { applyIntakeReading, applyShotsReading, cleanIntakeReading, intakeWithoutModel, mergeModelMapping, readFileColumns, toFileRows } from "./builder-intake.lib";
import { MAX_TEMPLATES_SHOWN, answerSummary, applyCardAnswers, currentRound, withCard } from "./builder-questions.lib";
import { INTAKE_SHOTS_RULES, INTAKE_SYSTEM_RULES, intakeRequestText } from "./builder-prompts.lib";
import { pickBuildTarget, signupName, type BuildTarget } from "./builder-target.lib";
import { imageTypeOf } from "./builder-upload.lib";
import { boundStore } from "./builder-run.server";
import { toView, type ChatContext, type ChatResult } from "./builder-chat.server";
import {
  abandonBuild,
  checkModelCall,
  claimFreeBuild,
  loadBuild,
  loadOpenBuild,
  saveBuild,
  startBuild,
  type BuildRow,
  type ModelGate,
} from "./builder.store.server";

/**
 * The v2 conversation's server side (ROADMAP.md F-82e, F-82f; spec §3–5): a
 * build from the tallaby.com hero intake or a dashboard start, one intake
 * reading (`store_builder_intake`), then question cards answered whole, free
 * text read as edits (`store_builder_chat`), and the seller's product file. The
 * seller comes from the session in every function; no id from the client is
 * trusted beyond a lookup filtered by that seller. Cost rules: docs/ai.md.
 */

const RESULT_CACHE_MS = 10 * 60_000;

const gateError = (gate: Extract<ModelGate, { ok: false }>): BuilderErrorCode =>
  gate.reason === "budget" ? "budget" : gate.reason === "noCredits" ? "noCredits" : gate.reason === "dailyLimit" ? "dailyLimit" : "failed";

const fileKeyFor = (buildId: string) => createHash("sha256").update(`store-builder-file:${buildId}`).digest("hex").slice(0, 32);

/** The signup phone (users.phone), as the store's first contact number. */
async function signupPhone(sellerId: string): Promise<string | null> {
  const [row] = await db.select({ phone: users.phone }).from(users).where(eq(users.id, sellerId)).limit(1);
  return row?.phone ? formatPhone(row.phone) : null;
}

// ── Templates (spec §5) ─────────────────────────────────────────────────────

const STYLES = new Set<string>(TEMPLATE_STYLES);

const ANY_COUNT = 100;

function shortlistInput(state: BuilderState, seed: string) {
  return {
    // The store's niche, matched in code from what the seller gave (F-90); null changes nothing.
    nicheId: builderNiche(state),
    industryId: state.industryId,
    styleWords: state.brief?.styleWords ?? [],
    styles: state.styles.filter((style): style is TemplateStyle => STYLES.has(style)),
    // A landing page's home is its own (landingHome), so how many products and categories the theme's home needs doesn't count.
    productCount: state.storeType === "landing" ? ANY_COUNT : state.fileRows.length + state.products.length,
    categoryCount: state.storeType === "landing" ? ANY_COUNT : new Set(state.fileRows.flatMap((row) => (row.category ? [row.category] : []))).size,
    primaryColor: state.primaryColor,
    seed,
  };
}

/** The 3 templates, scored in code (no catalog in any prompt), once the design round comes. */
export function withShortlistV2(state: BuilderState, seed: string): BuilderState {
  if (currentRound(state) !== "design" || state.shortlist.length) return state;
  const input = shortlistInput(state, seed);
  const keys = scoreTemplates(input).map((template) => template.key);
  // The niche is saved with the list it ranked: the suggestions' editions are read from it (`suggestionEdition`).
  return { ...state, shortlist: keys, nicheId: input.nicheId, templatesShown: [...new Set([...state.templatesShown, ...keys])] };
}

/** "Show 3 more": the next 3 by score, never one shown already. Free. */
export async function moreTemplates(ctx: ChatContext, build: BuildRow): Promise<ChatResult> {
  const state = build.state;
  if (currentRound(state) !== "design" || state.templatesShown.length >= MAX_TEMPLATES_SHOWN) return { view: toView(build), error: "invalidAnswer" };
  const input = shortlistInput(state, build.id);
  const keys = nextTemplates(input, state.templatesShown).map((template) => template.key);
  if (!keys.length) return { view: toView(build), error: "invalidAnswer" };
  const next = withCard({ ...state, shortlist: keys, nicheId: input.nicheId, templatesShown: [...state.templatesShown, ...keys] });
  await saveBuild(ctx.sellerId, build.id, { state: next });
  return { view: toView({ ...build, state: next }) };
}

/** The home form asks for no design (F-158g): the best one is taken, and the summary offers to change it. */
const withAutoDesign = (state: BuilderState): BuilderState =>
  state.autoDesign && state.shortlist[0] && currentRound(state) === "design" ? { ...state, templateKey: state.shortlist[0] } : state;

/** "Change design": the design card comes back with the same suggestions. */
export async function changeDesign(ctx: ChatContext, build: BuildRow): Promise<ChatResult> {
  if (!build.state.templateKey) return { view: toView(build), error: "invalidAnswer" };
  const state = settle({ ...build.state, templateKey: null, autoDesign: false }, build.id);
  await saveBuild(ctx.sellerId, build.id, { state });
  return { view: toView({ ...build, state }) };
}

/** The card, the shortlist when its round comes, saved. */
const settle = (state: BuilderState, seed: string) => withCard(withAutoDesign(withShortlistV2(state, seed)));

// ── The file ────────────────────────────────────────────────────────────────

/** The rows of a sheet the seller sent, through the mapping, as the build's compact rows. */
function fileState(state: BuilderState, buildId: string, model: SheetModel, mapping: ColumnMapping, source: MappingSource, fromLinks = false): BuilderState {
  const { rows, summary } = toFileRows(applyMapping(model, mapping), source);
  return {
    ...withActivity(state, fromLinks ? "v2.activity.readLinks" : "v2.activity.readFile", { count: summary.kept, missingPrice: summary.missingPrice, missingStock: summary.missingStock }),
    fileRows: rows,
    fileSummary: summary,
    fileReviewed: false,
    // Products are made only when the build runs, so one key per build is enough (a newer file replaces the rows).
    fileKey: fileKeyFor(buildId),
    productsChoice: state.productsChoice ?? "file",
  };
}

const withActivity = (state: BuilderState, key: string, params: Record<string, string | number>): BuilderState => ({
  ...state,
  messages: [...state.messages, { role: "assistant" as const, key, params }].slice(-200),
});

// ── The intake reading (one call) ───────────────────────────────────────────

type IntakePhoto = { data: Uint8Array; mediaType: "image/jpeg" | "image/png" | "image/webp" };
type IntakeExtras = {
  model: SheetModel | null;
  guess: { mapping: ColumnMapping; source: MappingSource; needsModel: boolean } | null;
  logo: { data: Uint8Array; mediaType: string } | null;
  /** Screenshots of the seller's page: sent to the model once, never stored (F-158c). */
  shots?: IntakePhoto[];
};

/**
 * The one `store_builder_intake` call (spec §4.2): `fast`, thinking minimal,
 * capped inputs, the logo at low resolution, cached 10 minutes, tagged with the
 * build id. The file's columns go in only when the code can't read the headers,
 * and then the same call returns the mapping. Without the model the cards
 * start from what the code read itself; nothing is lost.
 */
async function runIntakeReading(build: BuildRow, state: BuilderState, extras: IntakeExtras): Promise<{ state: BuilderState; notice: BuilderErrorCode | null }> {
  const prompt = state.about ?? "";
  const withFile = (next: BuilderState, mapping: ColumnMapping | null, source: MappingSource) =>
    extras.model && extras.guess ? fileState(next, build.id, extras.model, mapping ?? extras.guess.mapping, mapping ? source : extras.guess.source) : next;
  const fallback = (notice: BuilderErrorCode | null) => ({ state: withFile(intakeWithoutModel(state), null, "fallback"), notice });

  const shots = extras.shots ?? [];
  if (!prompt.trim() && !extras.model && !extras.logo && !shots.length) return { state: { ...state, intakeDone: false }, notice: null };
  if (!aiConfigured()) return fallback("disabled");
  const gate = await checkModelCall(build, BUILDER_FEATURES.intake);
  if (!gate.ok) return fallback(gateError(gate));

  const askMapping = Boolean(extras.model && extras.guess?.needsModel);
  const names = extras.model && extras.guess ? toFileRows(applyMapping(extras.model, extras.guess.mapping), extras.guess.source).rows.slice(0, 10).map((row) => row.name) : [];
  try {
    const { object } = await generateStructured({
      feature: BUILDER_FEATURES.intake,
      sellerId: build.sellerId,
      refId: build.id,
      messageLog: { storeId: build.storeId },
      tier: "fast",
      schema: shots.length ? builderIntakeWithShotsOutputSchema : askMapping ? builderIntakeWithMappingOutputSchema : builderIntakeOutputSchema,
      system: shots.length ? INTAKE_SHOTS_RULES : INTAKE_SYSTEM_RULES,
      content: [
        {
          type: "text",
          text: intakeRequestText({ prompt, color: state.primaryColor, columns: askMapping && extras.model ? columnSamples(extras.model) : null, productNames: names }),
        },
        ...(extras.logo ? [{ type: "text" as const, text: "THE LOGO:" }, { type: "image" as const, data: extras.logo.data, mediaType: extras.logo.mediaType }] : []),
        ...(shots.length ? [{ type: "text" as const, text: "SCREENSHOTS OF THE SELLER'S PAGE:" }] : []),
        ...shots.map((shot) => ({ type: "image" as const, data: shot.data, mediaType: shot.mediaType })),
      ],
      // Screenshots have small text (prices, a bio); a logo alone doesn't.
      mediaResolution: shots.length ? "medium" : "low",
      thinkingLevel: "minimal",
      maxOutputTokens: shots.length ? 1800 : 900,
      cacheMs: RESULT_CACHE_MS,
    });
    const output = object as BuilderIntakeOutput;
    const seen = shots.length ? applyShotsReading(state, object as BuilderShotsOutput, fileKeyFor(build.id)) : state;
    const read = applyIntakeReading(seen, cleanIntakeReading(output, prompt));
    const next = shots.length ? withActivity(read, "v2.activity.readShots", { count: read.fileRows.length }) : read;
    const columns = extras.model?.headers.length ?? 0;
    const mapping = askMapping && extras.guess ? mergeModelMapping(output.mapping, extras.guess.mapping, columns) : null;
    return { state: withFile(next, mapping, "ai"), notice: null };
  } catch (error) {
    console.error("[ai-builder] intake reading failed", error instanceof Error ? error.message : error);
    return fallback(aiErrorKind(error));
  }
}

// ── Starting ────────────────────────────────────────────────────────────────

export type StartResult = { ok: true; build: BuildRow; notice?: BuilderErrorCode | null } | { ok: false; error: BuilderErrorCode };

const v2Initial = (phone: string | null) => (state: BuilderState) =>
  withCard({ ...state, flow: "v2" as const, contact: { ...state.contact, phone: state.contact.phone ?? phone } });

/** The store to fill, among this seller's own (F-158a). `maxStores` is the plan's, from the session. */
export async function buildTarget(sellerId: string, maxStores: number, requested: string | null): Promise<BuildTarget> {
  const rows = await db
    .select({ id: stores.id, status: stores.status, siteStatus: stores.siteStatus, firstPublishedAt: stores.firstPublishedAt })
    .from(stores)
    .where(and(eq(stores.sellerId, sellerId), isNull(stores.deletedAt)));
  return pickBuildTarget(
    rows.map((row) => ({ id: row.id, status: row.status, neverPublished: !row.firstPublishedAt && row.siteStatus === "draft" })),
    maxStores,
    requested,
  );
}

/** The bound store's name and industry, as the seller gave them at signup. */
async function signupStore(sellerId: string, storeId: string): Promise<Pick<BuilderState, "storeName" | "storeIndustryId">> {
  const [row] = await db
    .select({ name: stores.name, subdomain: stores.subdomain, category: stores.storeCategory })
    .from(stores)
    .where(and(eq(stores.id, storeId), eq(stores.sellerId, sellerId), isNull(stores.deletedAt)))
    .limit(1);
  if (!row) return { storeName: null, storeIndustryId: null };
  return { storeName: signupName(row, isAutoSubdomain), storeIndustryId: STORE_INDUSTRIES.find((industry) => industry.en === row.category)?.id ?? null };
}

/**
 * A v2 conversation started in the dashboard: the first card asks the seller to
 * describe the store. It fills `target` (from `buildTarget`); null makes a new one.
 */
export async function startDashboardBuild(sellerId: string, target: string | null): Promise<StartResult> {
  const known = target ? await signupStore(sellerId, target) : {};
  const initial = v2Initial(await signupPhone(sellerId));
  const started = await startBuild(sellerId, (state) => initial({ ...state, ...known }), { targetStoreId: target });
  return started.ok ? { ok: true, build: started.build } : started;
}

/** The logo, into the public products bucket under this seller's builder folder. Null when it couldn't be saved. */
async function storeBuildLogo(sellerId: string, buildId: string, logo: IntakePhoto): Promise<string | null> {
  const image = await shrinkStoredPhoto({ bytes: new Uint8Array(logo.data), mime: logo.mediaType, ext: PHOTO_EXTENSIONS[logo.mediaType] }, "logo");
  const path = `ai-builder/${sellerId}/${buildId}/logo.${image.ext}`;
  const { error } = await getServiceClient().storage.from("products").upload(path, image.bytes, { contentType: image.mime, cacheControl: "31536000", upsert: true });
  return error ? null : path;
}

export type HomeInput = {
  storeType: BuilderState["storeType"];
  text: string;
  color: string | null;
  logo: IntakePhoto | null;
  logoColors: string[];
  shots: IntakePhoto[];
  /** One delivery price for all Egypt, in pounds. Null: asked later. */
  shippingPrice: number | null;
  /** The browser sends a product file, or the products it read from links, right after (`attachFile`). */
  fileFollows: boolean;
};

/**
 * Everything a new seller gave on the dashboard home, in one go (F-158b): a new
 * conversation for `target` (from `buildTarget`), read by the one
 * `store_builder_intake` call. A running build is returned as it is; an open
 * conversation is set aside, since the seller just described the store again.
 */
export async function startBuildFromHome(sellerId: string, target: string | null, input: HomeInput): Promise<StartResult> {
  const open = await loadOpenBuild(sellerId);
  if (open?.status === "building") return { ok: true, build: open };
  if (open) await abandonBuild(sellerId, open.id);

  const known = target ? await signupStore(sellerId, target) : {};
  const phone = await signupPhone(sellerId);
  const started = await startBuild(
    sellerId,
    (state) => ({
      ...state,
      ...known,
      flow: "v2",
      storeType: input.storeType,
      about: input.text || null,
      // The form asks for everything once (F-158g): the look comes from the logo and the trade, not from more questions.
      // The form already took the logo's colour, and the seller could change it: null is their choice.
      primaryColor: input.color,
      colorDone: true,
      styleDone: true,
      autoDesign: true,
      logoColors: input.logoColors,
      shipping: input.shippingPrice === null ? null : { mode: "template" as const, template: "egypt_flat" as const, price: input.shippingPrice },
      contact: { ...state.contact, phone: state.contact.phone ?? phone },
      intakeFilePending: input.fileFollows,
      messages: input.text ? [{ role: "seller" as const, text: input.text }] : [],
    }),
    { targetStoreId: target },
  );
  if (!started.ok) return started;
  const build = started.build;

  let state = build.state;
  if (input.logo) {
    const path = await storeBuildLogo(sellerId, build.id, input.logo);
    if (path) state = { ...state, logo: path, logoDone: true };
  }
  const read = await runIntakeReading(build, state, { model: null, guess: null, logo: input.logo, shots: input.shots });
  const opened = read.notice || input.fileFollows ? null : await runSetupAgent(build, settle(read.state, build.id), null);
  const next = settle(opened?.state ?? read.state, build.id);
  const chatTurns = opened?.turns ?? build.chatTurns;
  await saveBuild(sellerId, build.id, { state: next, chatTurns });
  // A failed opening line is no reason to worry the seller: the cards are there.
  return { ok: true, build: { ...build, state: next, chatTurns }, notice: read.notice };
}

/** An open conversation from before it had a store gets one now, while it still only collects answers. */
export async function bindOpenBuild(build: BuildRow, target: string | null): Promise<BuildRow> {
  if (build.status !== "collecting" || build.storeId || build.targetStoreId || !target) return build;
  const known = await signupStore(build.sellerId, target);
  const state = { ...build.state, ...known, name: build.state.name ?? (build.state.intakeDone ? known.storeName : null) };
  await saveBuild(build.sellerId, build.id, { targetStoreId: target, state });
  return { ...build, targetStoreId: target, state };
}

const intakeFolderOk = (path: string, sellerId: string, intakeId: string) =>
  !path.includes("..") && (path.startsWith(`${sellerId}/${intakeId}/`) || path.startsWith(`guest/${intakeId}/`));

/** The intake's product file path when it is a spreadsheet in this intake's own folder; else null. */
export function intakeFilePath(path: string | null, sellerId: string, intakeId: string): string | null {
  if (!path || !intakeFolderOk(path, sellerId, intakeId)) return null;
  return isIntakeFileType(intakeTypeFromName(path)) ? path : null;
}

/**
 * A 2-minute signed download link for the intake file of this seller's open v2
 * build (F-82i), so the browser reads it with the importer's parser. The build
 * is looked up by the session's seller, and the intake by that seller too; the
 * path must be the intake's own file. Nothing from the client names a path.
 */
export async function signIntakeFile(sellerId: string, buildId: string): Promise<{ ok: true; url: string; name: string } | { ok: false; error: BuilderErrorCode }> {
  const build = await loadBuild(sellerId, buildId);
  if (!build || build.status !== "collecting" || build.state.flow !== "v2" || !build.state.intakeFilePending || !build.intakeId) return { ok: false, error: "notBuilding" };
  const [intake] = await db
    .select({ filePath: storeBuildIntakes.filePath, expiresAt: storeBuildIntakes.expiresAt })
    .from(storeBuildIntakes)
    .where(and(eq(storeBuildIntakes.id, build.intakeId), eq(storeBuildIntakes.sellerId, sellerId)))
    .limit(1);
  const path = intake ? intakeFilePath(intake.filePath, sellerId, build.intakeId) : null;
  if (!path) return { ok: false, error: "badFile" };
  const { data, error } = await getServiceClient().storage.from(STORE_BUILD_INTAKE_BUCKET).createSignedUrl(path, 120);
  if (error || !data?.signedUrl) return { ok: false, error: "failed" };
  return { ok: true, url: data.signedUrl, name: `products.${intakeTypeFromName(path)}` };
}

/** The browser couldn't read the intake file: the products round asks again. Says so in the chat. */
export async function dropIntakeFile(sellerId: string, buildId: string): Promise<{ ok: true; build: BuildRow } | { ok: false; error: BuilderErrorCode }> {
  const build = await loadBuild(sellerId, buildId);
  if (!build || build.status !== "collecting" || build.state.flow !== "v2") return { ok: false, error: "notBuilding" };
  if (!build.state.intakeFilePending) return { ok: true, build };
  const state = settle(withActivity({ ...build.state, intakeFilePending: false }, "v2.activity.fileUnreadable", {}), build.id);
  await saveBuild(sellerId, build.id, { state });
  return { ok: true, build: { ...build, state } };
}

async function downloadIntake(path: string): Promise<Uint8Array | null> {
  const { data, error } = await getServiceClient().storage.from(STORE_BUILD_INTAKE_BUCKET).download(path);
  if (error || !data) return null;
  return new Uint8Array(await data.arrayBuffer());
}

/**
 * The build for a claimed hero intake (spec §3 step 5). The intake must be
 * this seller's (claimed at signup) and not expired; a build already made from
 * it is returned as it is. A conversation the seller left open is set aside (a
 * running build is never). The store made at signup is the build's store when
 * it is still this seller's and never published; else the build makes one.
 * The logo and the file come from the private bucket with the service role,
 * only from this intake's own folder. Then the one intake reading runs.
 */
export async function startBuildFromIntake(sellerId: string, intakeId: string): Promise<StartResult> {
  if (!isIntakeId(intakeId)) return { ok: false, error: "badInput" };
  const [intake] = await db
    .select()
    .from(storeBuildIntakes)
    .where(and(eq(storeBuildIntakes.id, intakeId), eq(storeBuildIntakes.sellerId, sellerId)))
    .limit(1);
  if (!intake?.claimedAt) return { ok: false, error: "notBuilding" };

  const [made] = await db
    .select({ id: storeBuilds.id })
    .from(storeBuilds)
    .where(and(eq(storeBuilds.sellerId, sellerId), eq(storeBuilds.intakeId, intakeId)))
    .orderBy(desc(storeBuilds.createdAt))
    .limit(1);
  if (made) {
    const build = await loadBuild(sellerId, made.id);
    if (build) return { ok: true, build };
  }
  if (new Date(intake.expiresAt).getTime() <= Date.now()) return { ok: false, error: "notBuilding" };

  const open = await loadOpenBuild(sellerId);
  if (open?.status === "building") return { ok: true, build: open };
  if (open) await abandonBuild(sellerId, open.id);

  const target = intake.storeId && (await boundStore(sellerId, intake.storeId)) === "ok" ? intake.storeId : null;
  const color = intake.primaryColor && /^#[0-9a-f]{6}$/i.test(intake.primaryColor) ? intake.primaryColor.toLowerCase() : null;
  const phone = await signupPhone(sellerId);
  const started = await startBuild(
    sellerId,
    (state) => ({
      ...state,
      flow: "v2",
      source: "hero",
      intakeId,
      about: intake.prompt.trim().slice(0, INTAKE_LIMITS.promptChars) || null,
      primaryColor: color,
      colorDone: Boolean(color),
      contact: { ...state.contact, phone: state.contact.phone ?? phone },
    }),
    { source: "hero", intakeId, targetStoreId: target },
  );
  if (!started.ok) return started;
  const build = started.build;
  // Another tab opened a different conversation at the same moment: that one stands.
  if (build.intakeId !== intakeId) return { ok: true, build };

  let state = build.state;
  const extras: IntakeExtras = { model: null, guess: null, logo: null };

  if (intake.logoPath && intakeFolderOk(intake.logoPath, sellerId, intakeId)) {
    const bytes = await downloadIntake(intake.logoPath).catch(() => null);
    const type = bytes && bytes.byteLength <= INTAKE_LIMITS.logoBytes ? imageTypeOf(bytes) : null;
    if (bytes && type) {
      const path = await storeBuildLogo(sellerId, build.id, { data: bytes, mediaType: type });
      if (path) {
        state = { ...state, logo: path, logoDone: true };
        extras.logo = { data: bytes, mediaType: type };
      }
    }
  }

  // The product file is read in the seller's browser, never here (SheetJS 0.18.5 advisories, as the
  // file importer): the client asks for a signed link to this intake's own file (`intakeFileLink`).
  if (intakeFilePath(intake.filePath, sellerId, intakeId)) state = { ...state, intakeFilePending: true };

  const read = await runIntakeReading(build, state, extras);
  const next = settle(read.state, build.id);
  await saveBuild(sellerId, build.id, { state: next });
  return { ok: true, build: { ...build, state: next }, notice: read.notice };
}

/** Opening the chat: the card is brought up to date. Nothing is called here; a dashboard start waits for the seller's words. */
export async function refreshV2(ctx: ChatContext, build: BuildRow): Promise<ChatResult> {
  const state = settle(build.state, build.id);
  if (state !== build.state) await saveBuild(ctx.sellerId, build.id, { state });
  return { view: toView({ ...build, state }) };
}

// ── Answers ─────────────────────────────────────────────────────────────────

/** "Build and publish" (D1): the account's free build is taken here, or credits apply (as v1's brief confirmation). */
async function consent(ctx: ChatContext, build: BuildRow, state: BuilderState): Promise<ChatResult> {
  if (!ctx.emailConfirmed) return { view: toView(build), error: "emailNotConfirmed" };
  let paid = state.paid;
  let free = build.free;
  if (!paid && !free) {
    const claim = await claimFreeBuild({ sellerId: ctx.sellerId, buildId: build.id, phone: state.contact.phone, ip: ctx.ip });
    if (claim === "phoneUsed" || claim === "ipLimit" || claim === "platformBusy") return { view: toView(build), error: claim };
    if (claim === "already") {
      const billing = await getBillingState().catch(() => null);
      if (!billing?.billingLive) return { view: toView(build), error: "creditsNotLive" };
      paid = true;
    } else free = true;
  }
  const next = { ...withSellerMessage(state, "card:build:build"), paid, pendingQuestions: null };
  await saveBuild(ctx.sellerId, build.id, { state: next, status: "building" });
  return { view: toView({ ...build, state: next, free, status: "building" }) };
}

/** A whole card of answers in one request (spec §4.3). */
export async function answerCard(ctx: ChatContext, build: BuildRow, answers: Record<string, BuilderAnswerValue>): Promise<ChatResult> {
  const result = applyCardAnswers(build.state, answers);
  if (result.kind === "error") return { view: toView(build), error: result.error };
  if (result.kind === "build") return consent(ctx, build, result.state);

  // What the seller typed shows as their bubble; choices show as a short code the client labels.
  const typed = Object.values(answers).flatMap((answer) => (answer.text?.trim() ? [answer.text.trim()] : []));
  let state = withSellerMessage(result.state, typed.length ? typed.join("\n") : `card:${answerSummary(answers)}`);
  let notice: BuilderErrorCode | null = null;
  if (result.kind === "describe") {
    const read = await runIntakeReading(build, state, { model: null, guess: null, logo: null });
    state = read.state;
    notice = read.notice;
  }
  state = settle(state, build.id);
  await saveBuild(ctx.sellerId, build.id, { state });
  return { view: toView({ ...build, state }, notice) };
}

/**
 * One turn of the setup agent (F-158i; builder-agent.lib.ts): it reads the
 * message with the store's state, code does its actions, and it answers. When
 * code refused something it gets one more call to fix it or ask, so it never
 * says it did what it didn't. `text` null: the seller has just sent the form.
 * The state is returned, not saved; without the model nothing is lost.
 */
async function runSetupAgent(build: BuildRow, state: BuilderState, text: string | null): Promise<{ state: BuilderState; turns: number; notice: BuilderErrorCode | null; messageId?: string }> {
  let next = state;
  let turns = build.chatTurns;
  let refused: string[] = [];
  const stop = (notice: BuilderErrorCode) => ({ state: next, turns, notice });
  if (!aiConfigured()) return stop("disabled");
  for (let call = 0; call < 2; call++) {
    if (turns >= BUILDER_LIMITS.chatTurns) return stop("turnLimit");
    const gate = await checkModelCall(build, BUILDER_FEATURES.chat);
    if (!gate.ok) return stop(gateError(gate));
    try {
      const { object, cached, messageId } = await generateStructured({
        feature: BUILDER_FEATURES.chat,
        sellerId: build.sellerId,
        refId: build.id,
        // The seller's own words; the opening line has none, so its request text is logged.
        messageLog: { storeId: build.storeId, ...(text !== null && { request: text }) },
        tier: "fast",
        schema: setupAgentOutputSchema,
        system: SETUP_AGENT_RULES,
        content: [{ type: "text", text: setupAgentText(next, { text, refused }) }],
        thinkingLevel: "minimal",
        maxOutputTokens: 900,
        cacheMs: RESULT_CACHE_MS,
      });
      turns += cached ? 0 : 1;
      // The first turn only talks: the seller asked for nothing yet.
      const done = text === null ? { state: next, refused: [] } : applyAgentActions(next, object, text, () => randomUUID().slice(0, 12));
      next = done.state;
      refused = done.refused;
      if (refused.length && call === 0) continue;
      const said = refused.length && !object.question ? null : agentMessage(next, object, refused.length > 0);
      if (!said && text === null) return { state: next, turns, notice: null };
      return { state: said?.state ?? withAgentLine(next, refused.length ? "v2.agent.refused" : "v2.agent.done"), turns, notice: null, ...(messageId && { messageId }) };
    } catch (error) {
      console.error("[ai-builder] setup agent failed", error instanceof Error ? error.message : error);
      turns += 1;
      return stop(aiErrorKind(error));
    }
  }
  return { state: next, turns, notice: null };
}

const withAgentLine = (state: BuilderState, key: string): BuilderState => ({ ...state, messages: [...state.messages, { role: "assistant" as const, key }].slice(-200) });

/** What the seller types between the cards, or taps as an answer. On the describe card it is the description itself. */
export async function editText(ctx: ChatContext, build: BuildRow, text: string): Promise<ChatResult> {
  const typed = text.trim();
  if (!typed) return { view: toView(build), error: "invalidAnswer" };
  if (typed.length > BUILDER_LIMITS.textMax) return { view: toView(build), error: "tooLong" };
  if (currentRound(build.state) === "describe") return answerCard(ctx, build, { describe: { text: typed } });

  const turn = await runSetupAgent(build, withSellerMessage(build.state, typed), typed);
  const state = settle(turn.state, build.id);
  await saveBuild(ctx.sellerId, build.id, { state, chatTurns: turn.turns });
  return { view: { ...toView({ ...build, state, chatTurns: turn.turns }, turn.notice), ...(turn.messageId && { messageId: turn.messageId }) } };
}

/** The logo's main colours, read in the browser: they become the colour choices. */
export async function setLogoColors(ctx: ChatContext, build: BuildRow, colors: string[]): Promise<ChatResult> {
  const state = settle({ ...build.state, logoColors: [...new Set(colors.map((color) => color.toLowerCase()))].slice(0, 3) }, build.id);
  await saveBuild(ctx.sellerId, build.id, { state });
  return { view: toView({ ...build, state }) };
}

/**
 * A product file attached in the chat, read in the browser by the importer's
 * own parser (its reasons: big files, SheetJS advisories). The rows are checked
 * again here; the columns are read in code, else by the importer's mapping call
 * (`product_bulk_map`, free, its own daily cap).
 */
export async function attachFile(ctx: ChatContext, build: BuildRow, input: { headers: string[]; rows: { row: number; cells: string[] }[]; source?: "links" }): Promise<ChatResult> {
  if (build.state.products.length) return { view: toView(build), error: "invalidAnswer" };
  const sheet = buildSheetModel([input.headers, ...input.rows.map((row) => row.cells)]);
  if (!sheet.rows.length) return { view: toView(build), error: "badFile" };
  const columns = readFileColumns(sheet);
  let { mapping, source } = columns;
  if (columns.needsModel) {
    const mapped = await mapColumns(ctx.sellerId, { fileBytes: 0, totalRows: sheet.rows.length, columns: columnSamples(sheet) });
    if (mapped.ok) ({ mapping, source } = mapped);
  }
  // The hero file read late (F-82i): a shortlist made before it is scored again with the products in.
  // So is a design the code picked.
  const before =
    build.state.intakeFilePending && (!build.state.templateKey || build.state.autoDesign) ? { ...build.state, templateKey: null, shortlist: [], templatesShown: [] } : build.state;
  let state = fileState({ ...before, intakeFilePending: false }, build.id, sheet, mapping, source, input.source === "links");
  if (!state.fileRows.length) return { view: toView(build), error: "badFile" };
  state = settle(state, build.id);
  // The home form's products just arrived: now the agent opens the talk.
  const opened = build.state.autoDesign && build.state.intakeFilePending && state.intakeDone ? await runSetupAgent(build, state, null) : null;
  if (opened) state = settle(opened.state, build.id);
  const chatTurns = opened?.turns ?? build.chatTurns;
  await saveBuild(ctx.sellerId, build.id, { state, chatTurns });
  return { view: toView({ ...build, state, chatTurns }) };
}
