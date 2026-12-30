"use server";

import { getStorePreviewProduct } from "@workspace/lib/store-sites/preview-product";
import type { CodePreviewView, EditorAdapter } from "@workspace/store-editor";
import { EDITOR_ERRORS, type EditorErrorKey, type EditorResult } from "@workspace/store-editor/editor.dto";
import { chromePreviewQueries, codePreviewContentQueries, codePreviewQueries, prepareCodePreview, previewChromeSource, renderPreparedCodePreview, snippetIssues, stylesheetIssues } from "@workspace/store-sections/code-preview";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { codePreviewInputSchema } from "./code-preview.dto";
import { loadCodePreviewEnv, loadCodePreviewStore, previewTheme } from "./code-preview.data";

type CodePreviewInput = Parameters<NonNullable<EditorAdapter["code"]>["preview"]>[0];

/** The canvas debounces at 400 ms; 120 a minute per seller is ample for typing and for opening one page after another. Per server instance (`rate-limit.lib`). */
const codePreviewLimiter = createRateLimiter({ limit: 120, windowMs: 60_000 });

const fail = (error: EditorErrorKey): EditorResult<CodePreviewView> => ({ success: false, error: EDITOR_ERRORS[error] ?? error });

/**
 * Code sections (ROADMAP F-101e, code-sections design §5.2): checks, normalises
 * and renders one draft `code` node for the editor canvas, with the store's
 * own data. In order: the store belongs to the session seller and can be
 * edited (as `saveDraft`), the `code_sections` switch is on, the per-seller
 * limit, the input caps. Never cached; never logs the template or the values.
 */
export async function previewCodeNode(storeId: string, input: CodePreviewInput): Promise<EditorResult<CodePreviewView>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite: true });
    if (!(await isSwitchOn("code_sections"))) return fail("notFound");
    if (!codePreviewLimiter.check(`code:${seller.sellerId}`)) return fail("rateLimited");
    const parsed = codePreviewInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const { nodeId, file, settings, blocks, locale, pageId, productId, unsaved, chrome: draft } = parsed.data;

    const row = await loadCodePreviewStore(seller.sellerId, store.id, pageId);
    if (!row) return fail("notFound");
    // A page of another store (or none) is a builder page; only this store's product page is `product`.
    const pageType = row.pageKind === "product" ? "product" : "page";

    const theme = previewTheme(row, unsaved);
    const prepared = prepareCodePreview({ nodeId, file, settings, blocks, theme });
    if (theme && unsaved) {
      const issues = "css" in unsaved ? stylesheetIssues(theme) : "snippet" in unsaved ? snippetIssues(theme, unsaved.snippet.name) : [];
      // The open file is the shared one: its problems are shown, and nothing is drawn with them.
      if (issues.length) return { success: true, data: { props: prepared.props, issues, html: "", css: "" } };
    }
    // The product page canvas's product, through the same store-checked path as `previewProduct`. First: a list of related products asks with it.
    const product = pageType === "product" ? await getStorePreviewProduct(seller.sellerId, store.id, productId, { locale }).catch(() => null) : null;
    const chrome = draft
      ? previewChromeSource(nodeId, draft.instance, draft.part, { translated: new Set(row.supportedLocales).size > 1, hasLogo: Boolean(row.logoUrl), locale, defaultLocale: row.defaultLocale ?? "ar" })
      : null;
    const env = await loadCodePreviewEnv(seller.sellerId, store.id, row, { ...codePreviewQueries(prepared, product), ...chromePreviewQueries(chrome) }, locale, codePreviewContentQueries(prepared), theme);
    const result = renderPreparedCodePreview(prepared, file, { ...env, pageType, product, chrome });
    return { success: true, data: { props: result.props, issues: result.issues, html: result.html, ...(result.tree && { tree: result.tree }), css: result.css } };
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    // Ids only: never the file or the values.
    console.error("[code-preview] failed", { storeId: String(storeId) });
    return fail("generic");
  }
}
