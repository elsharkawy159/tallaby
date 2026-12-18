import type { FormInput, SubmissionStatus } from "@workspace/lib/store-forms";
import type { FormsErrorKey } from "@workspace/store-editor/editor.dto";

export type { FormsActionResult, FormsErrorKey } from "@workspace/store-editor/editor.dto";

export type FormEditorValue = FormInput;

/**
 * `deleteForm` also says `hasSubmissions`: a staff member without
 * customers.manage tried to delete a form that has submissions (deleting the
 * form deletes them).
 */
export type DeleteFormResult = { success: true; data: undefined } | { success: false; error: FormsErrorKey | "hasSubmissions" };

/** The inbox statuses the seller can set (spam exists in the table but has no UI yet). */
export const INBOX_STATUSES = ["new", "read", "archived"] as const satisfies readonly SubmissionStatus[];
export type InboxStatus = (typeof INBOX_STATUSES)[number];

export type InboxFilter = { formId: string | null; status: InboxStatus | "all" };
