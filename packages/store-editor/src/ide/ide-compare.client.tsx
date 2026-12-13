"use client";

/** Two versions of one file side by side (under 768px: one, with the changes marked). Loaded with `React.lazy`. */
import { useEffect, useRef } from "react";
import { MergeView, unifiedMergeView } from "@codemirror/merge";
import { EditorState, type Extension } from "@codemirror/state";
import { EditorView, lineNumbers } from "@codemirror/view";
import type { SiteFile } from "@workspace/lib/store-sites/site-files";
import { languageOf } from "./ide-codemirror.client";

const COLLAPSE = { margin: 3, minSize: 6 };

/** `unified`: always one text with the changes marked (a narrow panel). */
export default function IdeCompare({ kind, newer, mine, phrases, unified = false }: { kind: SiteFile["kind"]; newer: string; mine: string; phrases: Record<string, string>; unified?: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    const extensions: Extension = [
      lineNumbers(),
      languageOf(kind),
      EditorView.lineWrapping,
      EditorState.readOnly.of(true),
      EditorState.phrases.of(phrases),
      EditorView.contentAttributes.of({ dir: "ltr", tabindex: "0" }),
    ];
    const view = !unified && window.matchMedia("(min-width: 768px)").matches
      ? new MergeView({ parent: host.current, a: { doc: newer, extensions }, b: { doc: mine, extensions }, collapseUnchanged: COLLAPSE })
      : new EditorView({ parent: host.current, doc: mine, extensions: [extensions, unifiedMergeView({ original: newer, mergeControls: false, collapseUnchanged: COLLAPSE })] });
    return () => view.destroy();
  }, [kind, newer, mine, phrases, unified]);
  return <div ref={host} dir="ltr" className="ide-code h-full min-h-0 overflow-auto text-start" />;
}
