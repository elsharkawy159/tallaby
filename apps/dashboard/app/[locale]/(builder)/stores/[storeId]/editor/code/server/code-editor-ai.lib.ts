/**
 * The longest request the site engine reads: it cuts the message at
 * `MAX_AGENT_MESSAGE_LENGTH` (store-sections `agent/prompt.lib.ts`, not
 * exported), so a longer one is refused here instead of being cut silently.
 */
export const CODE_EDITOR_AI_MAX_MESSAGE = 1500;

/** The longest unsaved file a fix turn may send, in characters; the server also caps its UTF-8 size at `MAX_AGENT_FILE_BYTES`. */
export const CODE_EDITOR_AI_MAX_DRAFT = 65_536;

export type CodeEditorAiIssue = { code: string; message: string; line?: number };

/** A fix turn's request: the problem the editor found, written by code, then what the seller added (if anything). Pure. */
export function fixMessage(issue: CodeEditorAiIssue, message: string): string {
  const where = issue.line ? `, line ${issue.line}` : "";
  const problem = `Fix this problem in the section's code (${issue.code}${where}): ${issue.message}`;
  return message ? `${problem}\n\n${message}` : problem;
}
