import type { PageContent, SectionInstance } from "@workspace/store-sections";
import type { Device, EditorStore, Selection } from "../state/editor.store";
import { readOwnStyle } from "./editor-style.lib";
import { getInstance, getNode, nodeLabel, refOf, selectionLabel } from "./editor-selection.lib";

type BarState = {
  selection: Selection;
  pages: readonly { id: string; content: PageContent }[];
  activePageId: string;
  header: SectionInstance | null;
  footer: SectionInstance | null;
  device: Device;
};

export type PhoneBarInfo = {
  /** The section the tap landed in (the header or footer included). */
  title: string;
  /** The element or part that was tapped, when it is not the section itself. */
  detail: string;
  /**
   * The page section the bar's Move, Hide and Delete act on, or null for the
   * header and footer (they never move, hide or delete from here).
   */
  section: { id: string; index: number; count: number; hidden: boolean } | null;
};

/**
 * What the phone action bar shows for the selection (F-147h): the section's
 * name first, so a seller who tapped a heading still sees which section the
 * big buttons move, and that section's place on the page. Null with nothing
 * selected or a selection that no longer exists.
 */
export function phoneBarInfo(state: BarState, uiLocale: string): PhoneBarInfo | null {
  const { selection } = state;
  if (!selection) return null;
  const page = state.pages.find((p) => p.id === state.activePageId) ?? state.pages[0];
  if (!page) return null;
  const instance = getInstance({ content: page.content, header: state.header, footer: state.footer }, refOf(selection));
  const info = selectionLabel(instance, selection, uiLocale);
  if (!instance || !info) return null;
  const node = getNode(instance, selection.nodeId);
  const element = (node && nodeLabel(node, uiLocale)) || info.title;
  const title = info.kind === "element" ? (info.detail ?? element) : info.title;
  const detail = info.kind === "element" && element !== title ? element : "";
  if (selection.target !== "page") return { title, detail, section: null };
  const sections = page.content.sections;
  const index = sections.findIndex((s) => s.id === selection.sectionId);
  if (index < 0) return { title, detail, section: null };
  const hidden = readOwnStyle(instance, { kind: "section" }, state.device).hidden === true;
  return { title, detail, section: { id: selection.sectionId, index, count: sections.length, hidden } };
}

/**
 * Runs one of the bar's section buttons on the whole page section: an element
 * or part tap first selects its section, so Move, Hide and Delete never act on
 * just the heading the seller tapped. Does nothing for the header or footer.
 */
export function runOnSection(store: EditorStore, run: () => void): void {
  const selection = store.getState().selection;
  if (!selection || selection.target !== "page") return;
  if (selection.nodeId || selection.part) store.getState().select({ target: "page", sectionId: selection.sectionId });
  run();
}
