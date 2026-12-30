/**
 * One turn of the website editor's AI agent (ROADMAP F-83c, F-101g/j), without
 * the host's auth, billing and data loading: one model call, the ops applied to
 * a copy of the sent content with the full server checks after each op, and
 * one retry with the problems when a code op failed its checks, a patch missed,
 * or the host's look check found problems in the drawn code. Server only.
 *
 * The host (the dashboard action) checks the store, the switch, the caps and
 * the credits, validates the sent section, and renders the code previews.
 */
import type { SectionInstance } from "../config/schema";
import { validatePageContent } from "../config/validate";
import type { ThemeFiles } from "../config/theme-files";
import { CODE_SERVER_CHECKS } from "../code/code-node.server";
import { prepareCodePreview } from "../code/preview-code.server";
import { joinSectionFile } from "../code/section-file";
import type { CodeNodeProps } from "../code/code-node";
import { kitEntry, kitFile, libraryAddition, pickKitCandidates } from "./kit-catalog";
import { cleanAgentReply, cleanAgentSuggestions, toSectionOpCandidate, type EditorAgentModelOutput } from "./model-output";
import { fallbackPhotoAsks, photoAsksOf, type AgentPhotoAsk } from "./photo-slots";
import { buildEditorAgentSystemPrompt, buildEditorAgentTurnText, isPageScopeTurn, type EditorAgentTurnText } from "./prompt.lib";
import { serializePageSections } from "./serialize";
import { sectionDisplayName } from "./site-outline";
import {
  applySectionOps,
  describeAppliedOp,
  codeSectionNode,
  type AgentIssue,
  type AgentTarget,
  type AppliedOp,
  type ApplySectionOpsOptions,
  type CodePropsBuilder,
  type RejectedOp,
  type SectionOp,
  type SectionOpName,
  type SectionOpRejectCode,
} from "./section-ops";

export type EditorAgentModelCall = (args: { system: string; text: string; attempt: 1 | 2 }) => Promise<EditorAgentModelOutput>;

export type EditorAgentTurnRequest = Omit<EditorAgentTurnText, "previousIssues" | "previousLookIssues"> & {
  allowCode: boolean;
  /** The store's theme files (F-148): `content` holds their code, and the checks know them. */
  theme?: ThemeFiles | null;
  /** Limits the ops the model is offered and the engine applies (default: all; `[]`: answer only). */
  allowedOps?: readonly SectionOpName[];
  /** What the ops apply to: the page outline with the targeted section in place, or the header or footer alone. Already validated. */
  content: { sections: SectionInstance[] };
  /** Model calls the daily cap still allows (the retry needs 2). */
  maxModelCalls: number;
  makeId?: ApplySectionOpsOptions["makeId"];
  /** set_image: the host's check of a photo not already in the section (default: refuse every such photo). */
  allowImage?: ApplySectionOpsOptions["allowImage"];
  /**
   * The host's look check (F-142h): renders the code elements an answer wrote and returns their look issues
   * (`lookChecks`). Called after attempt 1 when it wrote code and a retry is allowed; its issues start the
   * same retry as a failed code op, except `look_hardcoded_color`, which the engine drops (the seller may have asked
   * for that colour). A throw, or no answer within `LOOK_CHECK_TIMEOUT_MS`, counts as no issues.
   */
  checkRendered?: (nodes: EditorAgentCodeNode[]) => Promise<AgentIssue[]>;
  /** The host shows photos to tap (`photoAsks`): the model may ask for them. Default false (the Code Editor). */
  photos?: boolean;
  /** The store's industry, for the photo slots of a library entry `add_library_section` inserts (optional). */
  industry?: string;
};

export type EditorAgentCodeNode = { nodeId: string; opIndex: number; file: string; props: CodeNodeProps };

export type EditorAgentTurnResult = {
  reply: string;
  /** Follow-up prompts the model proposed (cleaned; empty unless the host's schema asks for them). */
  suggestions: string[];
  /** The target the ops were checked against, and the one the editor must apply them with (`scope: "page"` on a page-scope turn). */
  target: AgentTarget;
  /** The applied ops, normalised (the editor applies exactly these). */
  ops: SectionOp[];
  applied: AppliedOp[];
  /** One line per applied op, in the UI language. */
  summary: string[];
  /** Index into the model's ops of the answer that was kept. */
  rejected: { index: number; code: SectionOpRejectCode; issues?: AgentIssue[] }[];
  content: { sections: SectionInstance[] };
  /** The code elements the applied ops wrote, for the canvas previews. */
  codeNodes: EditorAgentCodeNode[];
  /** Places the seller wants a photo in, checked against what the model was shown; the host shows photos for them. */
  photoAsks: AgentPhotoAsk[];
  modelCalls: number;
  retried: boolean;
};

const MAX_RETRY_ISSUES_BYTES = 3 * 1024;

export { buildEditorAgentSystemPrompt, buildEditorAgentTurnText, EDITOR_AGENT_FEATURE, MAX_AGENT_IMAGES, type EditorAgentImage } from "./prompt.lib";
export { cleanAgentReply, cleanAgentSuggestions, editorAgentModelOutputSchema, editorAgentModelOutputWithSuggestionsSchema, MAX_AGENT_SUGGESTION_LENGTH, MAX_AGENT_SUGGESTIONS, type EditorAgentModelOutput } from "./model-output";
export { pageLine, type EditorAgentPage } from "./prompt.lib";
export { cleanPhotoQuery, isPhotoRequest, photoSectionOf, pickedCategories, sectionCategoryPick, type AgentCategory, type AgentPhotoAsk, type AgentPhotoSlot } from "./photo-slots";
export { stripReplyGreeting } from "./reply-text";
export { MAX_PAGE_PROMPT_BYTES, serializePageSections } from "./serialize";
export { lookChecks, type LookCheckInput, type LookIssue } from "./look-checks";
export { MAX_SITE_OUTLINE_SECTIONS, sectionDisplayName, serializeSiteOutline, siteOutline, siteOutlineEntry, type SiteOutlineEntry } from "./site-outline";

/**
 * What a page turn's ops apply to on the server: the page outline as empty
 * stand-ins, with the targeted (validated) section in its place. Section-level
 * ops (move, remove, add after) then see the real order; element ops can only
 * reach the one real section. A header or footer turn applies to that section
 * alone. Returns null when the sent section isn't the target or isn't in the
 * outline.
 */
export function buildAgentContent(input: {
  target: { kind: "page" | "header" | "footer"; sectionId?: string };
  section: SectionInstance | null;
  outlineIds: readonly string[];
}): { sections: SectionInstance[] } | null {
  const { target, section } = input;
  if (target.kind !== "page") return section && (!target.sectionId || target.sectionId === section.id) ? { sections: [section] } : null;
  if (section && section.id !== target.sectionId) return null;
  if (target.sectionId && !input.outlineIds.includes(target.sectionId)) return null;
  if (target.sectionId && !section) return null;
  const ids = [...new Set(input.outlineIds)];
  return {
    sections: ids.map((id) => (section && id === section.id ? section : { id, sectionId: "custom-section", version: 1, props: {}, componentTree: [] })),
  };
}

/** File to props with the full server checks; issues positioned in the file (as the Code tab shows it). */
const themeCodeProps =
  (theme?: ThemeFiles | null): CodePropsBuilder =>
  (file, rest) => {
    const prepared = prepareCodePreview({ nodeId: "agent", file, name: rest.name, settings: rest.settings, blocks: rest.blocks, theme });
    return { props: prepared.props, issues: prepared.issues };
  };
export const serverCodeProps = themeCodeProps();

/** `validatePageContent` with the server checks, as issues (null when valid). */
export function validateAgentContent(content: { sections: SectionInstance[] }, theme?: ThemeFiles | null): AgentIssue[] | null {
  const result = validatePageContent(content, { serverChecks: CODE_SERVER_CHECKS, ...(theme && { theme }) });
  if (result.success) return null;
  return result.issues.map((issue) => ({
    code: issue.code,
    message: issue.detail ? `${issue.detail}: ${issue.message}` : issue.message,
    ...(issue.line !== undefined && { line: issue.line }),
    ...(issue.column !== undefined && { column: issue.column }),
  }));
}

const RETRY_CODES: ReadonlySet<SectionOpRejectCode> = new Set(["invalid_code", "patch_no_match", "patch_ambiguous"]);

/** The look issues in the retry: at most 10, and 2 KB of text, inside `MAX_RETRY_ISSUES_BYTES`. */
export const MAX_LOOK_ISSUES = 10;
const MAX_LOOK_ISSUES_BYTES = 2 * 1024;
/** How long the host's look check may take per call; slower counts as no issues. */
export const LOOK_CHECK_TIMEOUT_MS = 3_000;

/**
 * The retry's two blocks, each under its own header in the turn text: the refused ops (`previousIssues`) and
 * the look issues of the applied code (`previousLookIssues`); together within `MAX_RETRY_ISSUES_BYTES`.
 */
function retryText(rejected: readonly RejectedOp[], look: readonly AgentIssue[] = []): { previousIssues?: string; previousLookIssues?: string } {
  let bytes = 0;
  const push = (lines: string[], line: string, limit = MAX_RETRY_ISSUES_BYTES): boolean => {
    if (bytes + line.length + 1 > limit) return false;
    bytes += line.length + 1;
    lines.push(line);
    return true;
  };
  const refused: string[] = [];
  codes: for (const item of rejected) {
    const op = (item.op as { op?: string; sectionId?: string }) ?? {};
    const head = `- op ${item.index + 1} (${op.op ?? "?"}${op.sectionId ? ` on ${op.sectionId}` : ""}): ${item.code}`;
    const details = (item.issues ?? []).slice(0, 8).map((i) => `  * ${i.message}${i.line ? ` (line ${i.line}${i.column ? `, column ${i.column}` : ""})` : ""}`);
    for (const line of [head, ...details]) if (!push(refused, line)) break codes;
  }
  const looks: string[] = [];
  const limit = Math.min(MAX_RETRY_ISSUES_BYTES, bytes + MAX_LOOK_ISSUES_BYTES);
  for (const issue of look.slice(0, MAX_LOOK_ISSUES)) if (!push(looks, `- ${issue.code}: ${issue.message}`, limit)) break;
  return { ...(refused.length && { previousIssues: refused.join("\n") }), ...(looks.length && { previousLookIssues: looks.join("\n") }) };
}

/**
 * Look issues the engine drops: they never start the retry, never appear in its text and never decide which answer
 * is kept. A fixed colour may be exactly the one the seller asked for ("make this button #e11d48"), and a retry
 * would swap it for a store token and charge for a second call.
 */
const LOOK_CODES_IGNORED: ReadonlySet<string> = new Set(["look_hardcoded_color"]);

const usableIssues = (issues: unknown): AgentIssue[] =>
  Array.isArray(issues) ? (issues as AgentIssue[]).filter((i) => i && typeof i.message === "string" && !LOOK_CODES_IGNORED.has(i.code)) : [];

/**
 * The host's look issues of `nodes`, bounded: a throw or a slow answer counts as none.
 *
 * `before` holds the code elements as they were before the turn (by node id). A node the answer edited is checked
 * twice, before and after, and only the issue codes it didn't have before count: a theme section's own fixed words or
 * layout must not start a paid retry the AI didn't cause. New nodes (no `before`) are checked together in one call.
 */
async function lookIssuesOf(
  check: EditorAgentTurnRequest["checkRendered"],
  nodes: EditorAgentCodeNode[],
  before: ReadonlyMap<string, EditorAgentCodeNode> = new Map(),
): Promise<AgentIssue[]> {
  if (!check || nodes.length === 0) return [];
  const run = (list: EditorAgentCodeNode[]) => Promise.resolve().then(() => check(list)).catch(() => null);
  const edited = nodes.filter((n) => before.has(n.nodeId));
  const added = nodes.filter((n) => !before.has(n.nodeId));
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<null>((resolve) => {
      timer = setTimeout(() => resolve(null), LOOK_CHECK_TIMEOUT_MS);
    });
    const work = Promise.all([
      added.length ? run(added).then(usableIssues) : Promise.resolve([]),
      ...edited.map(async (node) => {
        const [after, was] = await Promise.all([run([node]).then(usableIssues), run([before.get(node.nodeId)!]).then(usableIssues)]);
        const had = new Set(was.map((i) => i.code));
        return after.filter((i) => !had.has(i.code));
      }),
    ]).then((lists) => lists.flat());
    const issues = await Promise.race([work, timeout]);
    return issues ?? [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** The code elements of the content as sent (before any op), by node id: the "before" of `lookIssuesOf`. */
function codeNodesBefore(content: { sections: SectionInstance[] }): Map<string, EditorAgentCodeNode> {
  const out = new Map<string, EditorAgentCodeNode>();
  for (const section of content.sections) {
    const node = codeSectionNode(section.componentTree);
    if (!node) continue;
    const props = node.props as unknown as CodeNodeProps;
    if (typeof props?.source !== "string") continue;
    out.set(node.id, { nodeId: node.id, opIndex: -1, props, file: joinSectionFile({ source: props.source, css: props.css ?? "", schema: props.schema }) });
  }
  return out;
}

type Attempt = {
  output: EditorAgentModelOutput;
  result: ReturnType<typeof applySectionOps<{ sections: SectionInstance[] }>>;
};

/** One preview per code element: the last op that wrote it (its props are the final ones). */
function codeNodesOf(result: Attempt["result"]): EditorAgentCodeNode[] {
  const codeNodes = new Map<string, EditorAgentCodeNode>();
  for (const item of result.applied) {
    if (!item.codeNodeId) continue;
    const section = result.content.sections.find((s) => s.id === item.sectionId);
    const node = codeSectionNode(section?.componentTree);
    if (!node || node.id !== item.codeNodeId) continue;
    const props = node.props as unknown as CodeNodeProps;
    codeNodes.set(node.id, { nodeId: node.id, opIndex: item.index, props, file: joinSectionFile({ source: props.source, css: props.css ?? "", schema: props.schema }) });
  }
  return [...codeNodes.values()];
}

/** Runs one turn. Throws only when the first model call fails (the host reports it); a failed retry keeps the first answer. */
export async function runEditorAgentTurn(input: EditorAgentTurnRequest, deps: { callModel: EditorAgentModelCall }): Promise<EditorAgentTurnResult> {
  // Ready sections (F-142g, F-146e): library entries picked by code from the message, at most 3, only on a page turn that may add code sections.
  // A host's own list is never taken: only the ids picked here are offered and accepted.
  const kitsAllowed =
    input.allowCode && input.target.kind === "page" && (!input.allowedOps || input.allowedOps.includes("add_library_section") || input.allowedOps.includes("add_kit_section"));
  const kitCandidates = kitsAllowed ? pickKitCandidates(input.message).map((entry) => entry.id) : [];
  const req: EditorAgentTurnRequest = { ...input, kitCandidates };
  const system = buildEditorAgentSystemPrompt({ allowCode: req.allowCode, ...(req.allowedOps && { allowedOps: req.allowedOps }), kits: kitCandidates.length > 0, ...(req.photos && { photos: true }) });
  // Page scope is decided here, from what the model is shown: the host can't raise the op cap without it.
  const pageScope = isPageScopeTurn(req);
  const shown = pageScope ? serializePageSections(req.pageSections!, req.store.defaultLocale) : null;
  const target: AgentTarget = { kind: req.target.kind, ...(req.target.sectionId && { sectionId: req.target.sectionId }), ...(pageScope && { scope: "page" as const }) };
  const options: ApplySectionOpsOptions = {
    target,
    // Element ops only on the sections the model read in full, settings ops only on the Liquid ones it read by their settings
    // (the same pure serialisation as the request text).
    ...(shown && { editableSectionIds: new Set(shown.editableIds), settingsOnlySectionIds: new Set(shown.settingsOnlyIds) }),
    defaultLocale: req.store.defaultLocale,
    allowCode: req.allowCode,
    ...(req.allowedOps && { allowedOps: req.allowedOps }),
    codeProps: themeCodeProps(req.theme),
    validate: (content) => validateAgentContent(content, req.theme),
    ...(req.makeId && { makeId: req.makeId }),
    // The server never takes a photo it can't vouch for: without the host's check only the section's own photos.
    allowImage: req.allowImage ?? (() => null),
    libraryEntry: (entryId) => (kitCandidates.includes(entryId) ? libraryAddition(entryId, { defaultLocale: req.store.defaultLocale, ...(req.industry && { industry: req.industry }) }) : null),
    // add_kit_section (older chats): only an offered id, and one that names a library entry goes the library way above.
    kitFile: (kit) => (kitCandidates.includes(kit) && kitEntry(kit) ? kitFile(kit) : null),
  };
  const attempt = (output: EditorAgentModelOutput): Attempt => ({
    output,
    result: applySectionOps(req.content, (output.ops ?? []).map(toSectionOpCandidate), options),
  });

  const text = buildEditorAgentTurnText(req);
  let kept = attempt(await deps.callModel({ system, text, attempt: 1 }));
  let modelCalls = 1;
  let retried = false;

  // Code that fails its checks, and patches whose "find" missed or matched twice (a miscopied line is common): one retry with the issues.
  // Code that passes but looks wrong when drawn (the host's look check, F-142h) joins the same retry.
  const codeProblems = kept.result.rejected.filter((r) => RETRY_CODES.has(r.code));
  const canRetry = req.maxModelCalls >= 2;
  const before = codeNodesBefore(req.content);
  // On a page turn the page's own Liquid sections changed only in their values: their code isn't the AI's, so drawing
  // each of them twice could only start a retry the AI didn't cause. Only the sections it added are checked.
  const lookNodesOf = (result: Attempt["result"]) => codeNodesOf(result).filter((node) => !pageScope || !before.has(node.nodeId));
  const lookIssues = canRetry ? await lookIssuesOf(req.checkRendered, lookNodesOf(kept.result), before) : [];
  if ((codeProblems.length || lookIssues.length) && canRetry) {
    retried = true;
    modelCalls = 2;
    try {
      const second = attempt(await deps.callModel({ system, text: buildEditorAgentTurnText({ ...req, ...retryText(codeProblems, lookIssues) }), attempt: 2 }));
      if (second.result.applied.length >= kept.result.applied.length) {
        if (!lookIssues.length) kept = second;
        else {
          // A retry for looks must look better; one that also fixed refused code (more ops) must at least not look worse.
          const secondLook = await lookIssuesOf(req.checkRendered, lookNodesOf(second.result), before);
          const better = codeProblems.length && second.result.applied.length > kept.result.applied.length ? secondLook.length <= lookIssues.length : secondLook.length < lookIssues.length;
          if (better) kept = second;
        }
      }
    } catch {
      // The first answer stands; the usage row of the failed call is already written.
    }
  }

  const { result } = kept;
  const sectionNames = new Map([...req.content.sections, ...result.content.sections].map((s) => [s.id, sectionDisplayName(s, req.uiLocale)]));
  const codeNodes = codeNodesOf(result);

  const photoAsks = req.photos ? photoAsksFor(kept.output) : [];

  return {
    reply: cleanAgentReply(kept.output.reply),
    suggestions: cleanAgentSuggestions(kept.output.suggestions),
    target,
    ops: result.applied.map((a) => a.op),
    applied: result.applied,
    summary: result.applied.map((a) => {
      const line = describeAppliedOp(a, req.uiLocale);
      // A page-wide turn changes several sections, and a new one is easy to miss: say which, unless the line already names it.
      const name = (pageScope || a.op.op === "add_library_section" || a.op.op === "add_kit_section") && !("name" in a.op && a.op.name) ? sectionNames.get(a.sectionId) : undefined;
      return name ? `${line} «${name}»` : line;
    }),
    rejected: result.rejected.map(({ index, code, issues }) => ({ index, code, ...(issues && { issues }) })),
    content: result.content,
    codeNodes,
    photoAsks,
    modelCalls,
    retried,
  };

  /** Only sections the model read, as they are after the ops: the targeted one, or on a page turn the ones shown. */
  function photoAsksFor(output: EditorAgentModelOutput): AgentPhotoAsk[] {
    const readIds = new Set(shown ? [...shown.editableIds, ...shown.settingsOnlyIds] : req.section ? [req.section.id] : []);
    const read = result.content.sections.filter((s) => readIds.has(s.id));
    const categories = req.categories ?? [];
    const asked = photoAsksOf(output.photos, { sections: read, categories, uiLocale: req.uiLocale });
    if (asked.length || result.applied.length || (req.images?.length && !categories.length)) return asked;
    // The model only talked about it: code still shows the places, when the request is clearly for photos of one section.
    const section = read.find((s) => s.id === req.section?.id);
    return section ? fallbackPhotoAsks(req.message, { section, categories, uiLocale: req.uiLocale }) : [];
  }
}
