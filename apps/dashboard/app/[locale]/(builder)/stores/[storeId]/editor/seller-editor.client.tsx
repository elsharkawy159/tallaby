"use client";

import { StoreEditor, type EditorAssistant, type EditorInitial } from "@workspace/store-editor/editor.client";
import { useSellerEditorAdapter } from "./seller-adapter.client";

/**
 * The website editor for one of the seller's stores, on the seller's server
 * actions. `codeBlocks`: Paste code and My Blocks (F-119) are offered.
 * `aiEditor`: editing with AI is on, so the top bar offers the other editor.
 * `openAgent`: open with the AI chat open (`?ai=1`, F-146g).
 * `assistant`: the AI layout's chat (`ai/`); without it this is the
 * manual editor.
 */
export function SellerEditor({
  initial,
  codeSections = false,
  codeBlocks = false,
  editorAgent = false,
  aiEditor = false,
  openAgent = false,
  assistant,
}: {
  initial: EditorInitial;
  codeSections?: boolean;
  codeBlocks?: boolean;
  editorAgent?: boolean;
  aiEditor?: boolean;
  openAgent?: boolean;
  assistant?: EditorAssistant;
}) {
  const adapter = useSellerEditorAdapter(initial.storeId, undefined, codeSections, editorAgent, aiEditor, codeBlocks, openAgent);
  return <StoreEditor initial={initial} adapter={adapter} assistant={assistant} />;
}
