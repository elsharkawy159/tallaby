"use server";

import { randomUUID } from "node:crypto";
import { listSavedBlocks, removeSavedBlock, renameSavedBlock, saveBlock as saveStoreBlock } from "@workspace/lib/store-sites/blocks/server";
import type { BlockErrorKey, BlockResult, CodeImportInput, CodeImportView, SavedBlock } from "@workspace/store-editor";
import { EDITOR_ERRORS, type EditorErrorKey, type EditorResult } from "@workspace/store-editor/editor.dto";
import { IMPORT_MAX_BYTES } from "@workspace/store-sections/code-import-types";
import { storeSectionRegistry } from "@workspace/store-sections/render";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter, type RateLimiter } from "@/lib/rate-limit.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { importProductIds, renderImportPreviews } from "./code-blocks.data";
import { convertForSeller } from "./code-import.lib";
import { blockIdSchema, blockNameSchema, importHtmlInputSchema, isImportTooLarge, saveBlockInputSchema } from "./code-blocks.dto";
import { loadCodePreviewStore } from "./code-preview.data";

/**
 * Paste code and My Blocks (ROADMAP F-119e, code-blocks design §5 and §8).
 * Every action, in order: the store belongs to the session seller, both
 * switches are on, the per-seller limit, the input. Never cached. The pasted
 * code, the sections and error messages are never logged, only ids.
 */

/** Converting parses and compiles a whole page, so it has its own low limit (per server instance), and few run at once (`code-import.lib.ts`). */
const importLimiter = createRateLimiter({ limit: 10, windowMs: 60_000 });
const blocksLimiter = createRateLimiter({ limit: 60, windowMs: 60_000 });

const ALLOWED = storeSectionRegistry.allowedSections();

type Access = Awaited<ReturnType<typeof requireStoreOrStaff>>;
type Failure<E extends string = EditorErrorKey> = { success: false; error: E };

const fail = (error: string): Failure => ({ success: false, error: EDITOR_ERRORS[error] ?? (error as EditorErrorKey) });

/** The blocks service's own errors; the rest are the editor's. */
const BLOCK_ERRORS: Record<string, BlockErrorKey> = { too_many_blocks: "tooManyBlocks", block_too_large: "blockTooLarge", invalid_name: "invalidName" };
const failBlock = (error: string): Failure<BlockErrorKey> => ({ success: false, error: BLOCK_ERRORS[error] ?? fail(error).error });

/** What every action checks before it reads its input: access, the switches, the limit. */
async function withCodeBlocks<R>(
  storeId: string,
  { action, limiter = blocksLimiter, forWrite = true }: { action: string; limiter?: RateLimiter; forWrite?: boolean },
  run: (access: Access) => Promise<R>,
): Promise<R | Failure> {
  try {
    const access = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite });
    const [codeSections, codeBlocks] = await Promise.all([isSwitchOn("code_sections"), isSwitchOn("code_blocks")]);
    if (!codeSections || !codeBlocks) return fail("notFound");
    if (!limiter.check(`code-blocks:${access.seller.sellerId}`)) return fail("rateLimited");
    return await run(access);
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    console.error("[code-blocks] failed", { action, storeId: String(storeId) });
    return fail("generic");
  }
}

const newNodeId = () => `n-${randomUUID().replace(/-/g, "").slice(0, 14)}`;

/**
 * Turns a pasted page into code sections, each with the server-cleaned preview
 * that the dialog and then the canvas show. Writes nothing. A page that can't
 * be converted is an answer (`ok: false` with its code), not a failure.
 */
export async function importHtml(storeId: string, input: CodeImportInput): Promise<EditorResult<CodeImportView>> {
  return withCodeBlocks<EditorResult<CodeImportView>>(storeId, { action: "import", limiter: importLimiter }, async ({ seller, store }) => {
    if (isImportTooLarge(input?.html)) return { success: true, data: { ok: false, code: "too_large", params: { kb: IMPORT_MAX_BYTES / 1024 } } };
    const parsed = importHtmlInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const { html, useStoreProducts, productIds, buyProductId, locale } = parsed.data;

    const [row, gridIds, buyIds] = await Promise.all([
      loadCodePreviewStore(seller.sellerId, store.id, undefined),
      importProductIds(seller.sellerId, store.id, productIds?.length ? productIds : undefined),
      importProductIds(seller.sellerId, store.id, buyProductId ? [buyProductId] : []),
    ]);
    if (!row) return fail("notFound");

    const result = await convertForSeller(seller.sellerId, html, {
      productIds: gridIds,
      ...(useStoreProducts !== undefined && { useStoreProducts: useStoreProducts && gridIds.length > 0 }),
      ...(buyIds[0] && { buyProductId: buyIds[0] }),
    });
    if (!result) return fail("rateLimited");
    if (!result.ok) return { success: true, data: { ok: false, code: result.code, ...(result.params && { params: result.params }) } };

    const sections = result.sections.map((section) => ({ nodeId: newNodeId(), section }));
    const previews = await renderImportPreviews(seller.sellerId, store.id, row, locale, sections);
    return {
      success: true,
      data: {
        ok: true,
        title: result.title,
        locale: result.locale,
        notes: result.notes,
        productIds: gridIds,
        sections: sections.map(({ nodeId, section }, index) => {
          const preview = previews[index]!;
          return {
            key: section.key,
            name: section.name,
            kind: section.kind,
            nodeId,
            props: { ...preview.props, name: preview.props.name || section.name },
            // The preview checks the file again, and adds what only drawing it finds (a limit).
            issues: preview.issues.length ? preview.issues : section.issues,
            notes: section.notes,
            uses: section.uses,
            preview: { html: preview.html, ...(preview.tree && { tree: preview.tree }), css: preview.css },
          };
        }),
      },
    };
  });
}

/** My Blocks of this store, newest first. An archived store's blocks can still be read. */
export async function listBlocks(storeId: string): Promise<BlockResult<SavedBlock[]>> {
  return withCodeBlocks<BlockResult<SavedBlock[]>>(storeId, { action: "list", forWrite: false }, async ({ seller, store }) => {
    const blocks = await listSavedBlocks(seller.sellerId, store.id);
    return blocks ? { success: true, data: blocks } : fail("notFound");
  });
}

/** Saves a section of the store (as the editor has it now) as a block; the service validates it like a page draft. */
export async function saveBlock(storeId: string, input: { name: string; instance: unknown }): Promise<BlockResult<SavedBlock>> {
  return withCodeBlocks<BlockResult<SavedBlock>>(storeId, { action: "save" }, async ({ seller, store }) => {
    const parsed = saveBlockInputSchema.safeParse(input);
    if (!parsed.success) return fail("invalidInput");
    const result = await saveStoreBlock(seller.sellerId, store.id, parsed.data, { allowedSections: ALLOWED });
    return result.success ? { success: true, data: result.data } : failBlock(result.error);
  });
}

export async function renameBlock(storeId: string, blockId: string, name: string): Promise<BlockResult<{ name: string }>> {
  return withCodeBlocks<BlockResult<{ name: string }>>(storeId, { action: "rename" }, async ({ seller, store }) => {
    const id = blockIdSchema.safeParse(blockId);
    const newName = blockNameSchema.safeParse(name);
    if (!id.success || !newName.success) return fail("invalidInput");
    const result = await renameSavedBlock(seller.sellerId, store.id, id.data, newName.data);
    return result.success ? { success: true, data: result.data } : failBlock(result.error);
  });
}

/** Removes a block. Pages that used it keep their own copies. */
export async function removeBlock(storeId: string, blockId: string): Promise<BlockResult<null>> {
  return withCodeBlocks<BlockResult<null>>(storeId, { action: "remove" }, async ({ seller, store }) => {
    const id = blockIdSchema.safeParse(blockId);
    if (!id.success) return fail("invalidInput");
    const result = await removeSavedBlock(seller.sellerId, store.id, id.data);
    return result.success ? { success: true, data: null } : failBlock(result.error);
  });
}
