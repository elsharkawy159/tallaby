"use client";

import { useCallback, useMemo } from "react";
import { useTranslations } from "next-intl";
import { SITE_FILE_ISSUE_CODES } from "@workspace/lib/store-sites/site-files";
import type { CodeIssueView } from "../adapter.types";
import { codeIssueText, type CodeIssueText, type CodeIssueTranslator } from "../code/code-issues.lib";
import { IDE_ERROR_KEYS, type IdeErrorKey } from "./ide-adapter.types";

const OWN_ERRORS: ReadonlySet<string> = new Set(IDE_ERROR_KEYS);
const FILE_ISSUES: ReadonlySet<string> = new Set(SITE_FILE_ISSUE_CODES);

/** An error of the host in the seller's language: this editor's own words, else Drag & Drop's. */
export function useIdeErrorText() {
  const t = useTranslations("storeEditor");
  return useCallback((error: IdeErrorKey) => t(OWN_ERRORS.has(error) ? `ide.errors.${error}` : `errors.${error}`), [t]);
}

/**
 * A problem of a file in the seller's language: the Code tab's texts for code,
 * `storeEditor.ide.issues` for JSON files, where `path` says which value.
 */
export function useIssueText() {
  const t = useTranslations("storeEditor.ide.issues");
  const tCode = useTranslations("storeEditor.code") as unknown as CodeIssueTranslator;
  return useCallback(
    (issue: CodeIssueView): CodeIssueText => {
      if (!FILE_ISSUES.has(issue.code)) return codeIssueText(tCode, issue);
      const { path, detail, count } = issue.params ?? {};
      const extra = [path, detail].filter((part) => part !== undefined && part !== "").join(": ");
      return { text: t(issue.code as (typeof SITE_FILE_ISSUE_CODES)[number], { count: Number(count ?? 0) }), ...(extra && { detail: extra }) };
    },
    [t, tCode],
  );
}

/** CodeMirror's own English words, as it asks for them, in the seller's language. */
export function useCodeMirrorPhrases(): Record<string, string> {
  const t = useTranslations("storeEditor.ide.phrases");
  return useMemo(
    () => ({
      Find: t("find"),
      Replace: t("replace"),
      next: t("next"),
      previous: t("previous"),
      all: t("all"),
      "match case": t("matchCase"),
      "by word": t("byWord"),
      regexp: t("regexp"),
      replace: t("replace"),
      "replace all": t("replaceAll"),
      close: t("close"),
      "$ unchanged lines": t("unchanged"),
    }),
    [t],
  );
}

export const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

const LTR_ISOLATE = String.fromCharCode(0x2066);
const POP_ISOLATE = String.fromCharCode(0x2069);
/** A file name inside a sentence: left to right, whatever the sentence is. */
export const ltr = (name: string) => `${LTR_ISOLATE}${name}${POP_ISOLATE}`;
