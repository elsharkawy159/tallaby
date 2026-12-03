import { z } from "zod";
import { bulkChangeSchema, type BulkPreviewRow } from "@workspace/lib/products/bulk-edit";
import type { LiveSite } from "@/app/[locale]/(main)/_components/publish-celebration.client";

/**
 * Bulk product editing (ROADMAP.md F-24a/F-24b): one change applied to many of
 * the seller's products and their variants. The client sends only product ids
 * and the change; every value written is computed on the server from the rows
 * it reads (scoped by the session's seller).
 */

/** Most products one bulk edit may touch (the products list loads them all). */
export const BULK_EDIT_MAX_PRODUCTS = 500;
/** How long the Undo of a bulk edit stays available. */
export const BULK_EDIT_UNDO_MS = 10 * 60 * 1000;

// The change and its planning live in packages/lib, shared with the API (ROADMAP.md F-17b).
export { bulkChangeSchema } from "@workspace/lib/products/bulk-edit";
export type {
  BulkChange,
  BulkChangeInput,
  BulkPreviewLine,
  BulkPreviewRow,
  BulkSkipReason,
} from "@workspace/lib/products/bulk-edit";

export const bulkEditInputSchema = z.object({
  ids: z.array(z.string().uuid()).min(1).max(BULK_EDIT_MAX_PRODUCTS),
  change: bulkChangeSchema,
});

export type BulkEditInput = z.input<typeof bulkEditInputSchema>;

export type BulkActionError = "unauthorized" | "readOnly" | "invalidInput" | "expired" | "generic";

export type BulkPreviewResult =
  | { success: true; rows: BulkPreviewRow[]; changeCount: number; skipCount: number }
  | { success: false; error: BulkActionError };

export type BulkApplyResult =
  | {
      success: true;
      changed: number;
      skipped: number;
      /** Server-signed Undo token (10 minutes), null when nothing changed. */
      undoToken: string | null;
      undoExpiresAt: number | null;
      /** The store went live just now (its first published product): the page shows the go-live dialog. */
      live?: LiveSite;
    }
  | { success: false; error: BulkActionError };

export type BulkUndoResult =
  | { success: true; restored: number; conflicts: number; live?: LiveSite }
  | { success: false; error: BulkActionError };
