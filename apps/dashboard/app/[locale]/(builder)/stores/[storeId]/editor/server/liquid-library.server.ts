"use server";

import { randomUUID } from "node:crypto";
import { EDITOR_ERRORS, type EditorErrorKey, type EditorResult } from "@workspace/store-editor/editor.dto";
import type { SectionInstance } from "@workspace/store-sections";
import { getLibraryEntry, libraryEntryInstance } from "@workspace/store-sections/liquid-library";
import { isAccessError } from "@/lib/auth/require-seller.server";
import { requireStoreOrStaff } from "@/lib/auth/store-or-staff.server";
import { createRateLimiter } from "@/lib/rate-limit.lib";
import { isSwitchOn } from "@/lib/stores/platform-switches.server";
import { findIndustry } from "@/lib/stores/industries.lib";
import { findStoreFormIds, loadLibraryStore } from "./liquid-library.data";
import { bindLibraryForms, libraryFormKinds } from "./liquid-library.lib";

/**
 * Add › Sections with the Liquid library (ROADMAP F-146b, spec
 * 2026-12-15-liquid-only-editor-design §5.1, §5.3). The editor sends an entry
 * id; the kit code is composed here, so it never ships to the browser. In
 * order: the store belongs to the session seller (rule 5), the three switches
 * are on, the per-seller limit, the entry. The store's default language and
 * industry come from its row, never from the client. Writes nothing (the
 * editor puts the section in its draft); never cached.
 */

const limiter = createRateLimiter({ limit: 120, windowMs: 60_000 });

const ENTRY_ID = /^[a-z][a-z0-9-]{1,47}$/;

const fail = (error: string): { success: false; error: EditorErrorKey } => ({ success: false, error: EDITOR_ERRORS[error] ?? (error as EditorErrorKey) });

export async function buildLibrarySection(storeId: string, input: { entryId: string }): Promise<EditorResult<{ section: SectionInstance }>> {
  try {
    const { seller, store } = await requireStoreOrStaff(String(storeId), "website.manage", { forWrite: true });
    const [codeSections, codeBlocks, liquidLibrary] = await Promise.all([isSwitchOn("code_sections"), isSwitchOn("code_blocks"), isSwitchOn("liquid_library")]);
    if (!codeSections || !codeBlocks || !liquidLibrary) return fail("notFound");
    if (!limiter.check(`liquid-library:${seller.sellerId}`)) return fail("rateLimited");

    const entryId = input && typeof input === "object" ? (input as { entryId?: unknown }).entryId : undefined;
    if (typeof entryId !== "string") return fail("invalidInput");
    const entry = ENTRY_ID.test(entryId) ? getLibraryEntry(entryId) : undefined;
    if (!entry) return fail("notFound");

    const row = await loadLibraryStore(seller.sellerId, store.id);
    if (!row) return fail("notFound");
    const industry = findIndustry({ en: row.storeCategory, ar: row.storeCategoryAr })?.id;
    let section = libraryEntryInstance(entry, {
      id: `s-${randomUUID().replace(/-/g, "").slice(0, 14)}`,
      defaultLocale: row.defaultLocale === "en" ? "en" : "ar",
      ...(industry && { industry }),
    });
    // A newsletter (or other form) entry gets the store's own form when it has one.
    const kinds = libraryFormKinds(section, entry.category);
    if (kinds.length) section = bindLibraryForms(section, await findStoreFormIds(store.id, kinds), entry.category);
    return { success: true, data: { section } };
  } catch (error) {
    if (isAccessError(error)) return fail(error.code === "store_read_only" ? "readOnly" : "notFound");
    console.error("[liquid-library] build failed", { storeId: String(storeId) });
    return fail("generic");
  }
}
