"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal, flushSync } from "react-dom";
import { useTranslations } from "next-intl";
import { useDroppable } from "@dnd-kit/core";
import { ArrowUpToLine, RefreshCw } from "lucide-react";
import { useStore } from "zustand";
import type { DesignSystem, SectionInstance, SiteLocale } from "@workspace/store-sections";
import {
  BOTTOM_NAV_ATTR,
  CLASSIC_TOKENS,
  PageStyles,
  usesKitGutter,
  SITE_ROOT_CLASS,
  SectionRenderer,
  SiteBottomNav,
  SiteTheme,
  designSystemToTokens,
  siteMotionAttrs,
  storeSectionRegistry,
  type BottomNavPage,
  type RenderContext,
} from "@workspace/store-sections/render";
import { CHROME_PARTS, LAYOUT_SLOTS, chromeFileNodeId, layoutSection, previewChrome } from "@workspace/store-sections/config";
import { replayReveal, replayScrollEffect } from "@workspace/store-sections/client";
import { motionSnapshot, replayTargets, scrollReplays, type MotionSnapshot } from "../lib/editor-motion.lib";
import { cn } from "@workspace/ui/lib/utils";
import { gapLines, type ResizeTarget, type SelectionHandles } from "./canvas-handles.lib";
import { EditorOverlay, elementDragKey, type CanvasBox, type CanvasBoxes } from "./editor-overlay.client";
import { PickOverlay } from "./pick-overlay.client";
import { DEVICE_TONE } from "../lib/editor-devices.lib";
import { styleKindOf } from "../lib/editor-style.lib";
import type { EditorCommands } from "../lib/editor-commands.lib";
import { CANVAS_DROP_ID, isCanvasPayload } from "../dnd/dnd.types";
import { InvalidBadge, useEditorDnd, type AboveHeaderZone, type DropMarker } from "../dnd/editor-dnd.client";
import { getInstance, inlineTextInfo, isImageSelection, refOf, sameRef, splitPartAttr } from "../lib/editor-selection.lib";
import { isSectionOnly, sectionLevel, settingMarkAt } from "../lib/section-only.lib";
import { inlineEditResult, inlineSettingOf, inlineValue, plainPaste, showsSettingValue, type InlineSetting } from "../lib/inline-setting.lib";
import { codeSectionNode } from "@workspace/store-sections/agent";
import type { Device, EditorStore, SectionRef, Selection } from "../state/editor.store";

const DEVICE_WIDTH: Record<Device, string> = { desktop: "100%", tablet: "820px", mobile: "390px" };

/** Copies the dashboard's stylesheets into the frame (Tailwind and fonts). */
function syncStyles(target: Document) {
  target.head.querySelectorAll("[data-copied-style]").forEach((node) => node.remove());
  document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach((node) => {
    const copy = node.cloneNode(true) as HTMLElement;
    copy.setAttribute("data-copied-style", "");
    target.head.appendChild(copy);
  });
}

const esc = (value: string) => CSS.escape(value);

/** The innermost selectable thing under a frame element: element, part, section or header/footer. */
export function hitTest(element: Element | null): { selection: NonNullable<Selection>; element: HTMLElement } | null {
  if (!element) return null;
  const nodeEl = element.closest<HTMLElement>("[data-node-id]");
  const partEl = element.closest<HTMLElement>("[data-part]");
  const chromeEl = element.closest<HTMLElement>("[data-editor-chrome]");
  const sectionEl = element.closest<HTMLElement>("[data-section-id]");
  if (!sectionEl) return null;
  // A header or footer drawn from the theme's file is one part: its settings are edited, not its elements.
  if (chromeEl && CHROME_PARTS.some((part) => nodeEl?.dataset.nodeId === chromeFileNodeId(part) || element.closest(`[data-node-id="${chromeFileNodeId(part)}"]`)))
    return { selection: { target: chromeEl.dataset.editorChrome as "header" | "footer" }, element: chromeEl };
  const base: NonNullable<Selection> = chromeEl
    ? { target: chromeEl.dataset.editorChrome as "header" | "footer" }
    : { target: "page", sectionId: sectionEl.dataset.sectionId! };
  // Prefer whichever marked element is closer to the click.
  if (nodeEl && (!partEl || partEl.contains(nodeEl))) return { selection: { ...base, nodeId: nodeEl.dataset.nodeId! }, element: nodeEl };
  const part = splitPartAttr(partEl?.dataset.part);
  if (partEl && part) return { selection: { ...base, part: part.part }, element: partEl };
  return { selection: base, element: chromeEl ?? sectionEl };
}

/** A hit in the preview-only canvas (F-153): always the whole section, header or footer, whatever was under the pointer. */
export function pickHit(hit: ReturnType<typeof hitTest>): ReturnType<typeof hitTest> {
  if (!hit) return null;
  const { selection, element } = hit;
  return {
    selection: selection.target === "page" ? { target: "page", sectionId: selection.sectionId } : { target: selection.target },
    element: element.closest<HTMLElement>("[data-editor-chrome]") ?? element.closest<HTMLElement>("[data-section-id]") ?? element,
  };
}

/** How long a fresh preview keeps the picked section in view while its styles, photos and code sections arrive. */
const SETTLE_MS = 2500;

/** The frame element of a selection (for outlines, popover and inline editing). */
export function findSelectionElement(doc: Document, selection: Selection): HTMLElement | null {
  if (!selection) return null;
  const root =
    selection.target === "page"
      ? doc.querySelector<HTMLElement>(`main [data-section-id="${esc(selection.sectionId)}"]`)
      : doc.querySelector<HTMLElement>(`[data-editor-chrome="${selection.target}"]`);
  if (!root) return null;
  if (selection.nodeId) return root.querySelector<HTMLElement>(`[data-node-id="${esc(selection.nodeId)}"]`);
  if (selection.part) return root.querySelector<HTMLElement>(`[data-part$="::${esc(selection.part)}"]`);
  return root;
}

/** What a selection looks like on the page: a button node is a wrapper row around its link, which carries its styles. */
export function visualElement(element: HTMLElement): HTMLElement {
  return element.dataset.nodeType === "button" && element.firstElementChild instanceof HTMLElement ? element.firstElementChild : element;
}

// Only inline markup inside: the text's own box can then be measured.
const NON_INLINE = ":scope *:not(span,a,strong,em,b,i,u,s,small,mark,br,code,sub,sup)";

/** The element's box, grown to its text when the glyphs overflow it (tight line heights, tall Arabic glyphs). */
function visualRect(element: HTMLElement): DOMRect {
  const r = element.getBoundingClientRect();
  const view = element.ownerDocument.defaultView;
  if (!element.textContent?.trim() || element.querySelector(NON_INLINE) || !view || view.getComputedStyle(element).overflow !== "visible") return r;
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const t = range.getBoundingClientRect();
  if (!t.width || !t.height) return r;
  const top = Math.min(r.top, t.top);
  const left = Math.min(r.left, t.left);
  return new DOMRect(left, top, Math.max(r.right, t.right) - left, Math.max(r.bottom, t.bottom) - top);
}

/** Where the frame's document starts in the container (inside the frame's border). */
function frameOrigin(frame: HTMLIFrameElement, container: HTMLElement) {
  const f = frame.getBoundingClientRect();
  const c = container.getBoundingClientRect();
  return { top: f.top - c.top + frame.clientTop, left: f.left - c.left + frame.clientLeft };
}

function boxOf(element: HTMLElement | null, frame: HTMLIFrameElement, container: HTMLElement): CanvasBox | null {
  if (!element || !element.isConnected) return null;
  // Not drawn (hidden on this device): no outline or toolbar at the frame's corner.
  if (!element.getClientRects().length) return null;
  const r = visualRect(visualElement(element));
  const o = frameOrigin(frame, container);
  return { top: o.top + r.top, left: o.left + r.left, width: r.width, height: r.height };
}

/**
 * Gap dividers and radius of the selected element (owner request
 * 2026-10-19). Dividers only for elements laid out as flex or grid with
 * two or more items; radius dots for any element big enough.
 */
function handlesOf(selection: Selection, element: HTMLElement | null, frame: HTMLIFrameElement, container: HTMLElement): SelectionHandles | null {
  if (!selection || (!selection.nodeId && !selection.part) || !element?.isConnected) return null;
  const target = visualElement(element);
  const view = target.ownerDocument.defaultView;
  if (!view) return null;
  const cs = view.getComputedStyle(target);
  const o = frameOrigin(frame, container);
  const layout = /^(inline-)?(flex|grid)$/.test(cs.display);
  const isContainer = !!selection.nodeId && styleKindOf({ kind: "node", nodeId: selection.nodeId }, { nodeType: element.dataset.nodeType }) === "container";
  const items =
    layout && isContainer
      ? Array.from(target.children).filter((child) => {
          const r = child.getBoundingClientRect();
          return (r.width > 0 || r.height > 0) && !/^(absolute|fixed)$/.test(view.getComputedStyle(child).position);
        })
      : [];
  const gaps = items.length > 1 ? gapLines(items.map((child) => child.getBoundingClientRect())).map((g) => ({ ...g, x: g.x + o.left, y: g.y + o.top })) : [];
  return {
    gaps,
    gap: Math.round(Number.parseFloat(cs.columnGap) || Number.parseFloat(cs.rowGap) || 0),
    radius: Math.round(Number.parseFloat(cs.borderTopLeftRadius) || 0),
    rtl: cs.direction === "rtl",
    // A border of none or hidden computes to 0px wide.
    bordered: [cs.borderTopWidth, cs.borderRightWidth, cs.borderBottomWidth, cs.borderLeftWidth].some((w) => Number.parseFloat(w) > 0),
    resize: resizeTargetOf(selection, target, view),
  };
}

/**
 * Resize handles for a selected Image element or the drawn store logo (an
 * `<img>`, not its uploader). An image may be as wide as its parent's
 * content box; the logo, half the header or footer.
 */
function resizeTargetOf(selection: NonNullable<Selection>, target: HTMLElement, view: Window): ResizeTarget | null {
  const type = target.dataset.nodeType;
  if (!selection.nodeId || target.tagName !== "IMG" || (type !== "image" && type !== "storeLogo")) return null;
  const r = target.getBoundingClientRect();
  if (r.width < 1 || r.height < 1) return null;
  let maxWidth: number;
  if (type === "storeLogo") {
    const chrome = target.closest<HTMLElement>("[data-editor-chrome]");
    if (!chrome) return null;
    maxWidth = chrome.clientWidth / 2;
  } else {
    const parent = target.parentElement;
    if (!parent) return null;
    const pcs = view.getComputedStyle(parent);
    maxWidth = parent.clientWidth - (Number.parseFloat(pcs.paddingLeft) || 0) - (Number.parseFloat(pcs.paddingRight) || 0);
  }
  return { kind: type === "storeLogo" ? "logo" : "image", width: Math.round(r.width), height: Math.round(r.height), maxWidth: Math.max(0, Math.floor(maxWidth)) };
}

const sameBox = (a: CanvasBox | null, b: CanvasBox | null) =>
  a === b || (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

/**
 * The editor canvas (P4-06, P4B-04/10): the real section renderer inside an
 * iframe, so tablet/mobile widths hit the same breakpoints as a phone. Click
 * selects the innermost part or element, double-click edits text in place or
 * opens the media library, right-click opens the context menu. Outlines,
 * toolbars and the popover are drawn above the frame by `EditorOverlay`.
 */
export function EditorCanvas({
  ctx,
  sections,
  header,
  footer,
  designSystem,
  fontClassName,
  defaultLocale,
  device,
  store,
  commands,
  uiLocale,
  onRequestImage,
  onQuickInsert,
  onFrameKeyDown,
  translated = false,
  bottomNavPages,
  readOnly = false,
  pickOnly = false,
}: {
  ctx: RenderContext;
  sections: SectionInstance[];
  header: SectionInstance | null;
  footer: SectionInstance | null;
  designSystem: DesignSystem;
  /** Class names defining the store font variables. */
  fontClassName?: string;
  defaultLocale: SiteLocale;
  device: Device;
  store: EditorStore;
  commands: EditorCommands;
  uiLocale: string;
  onRequestImage: () => void;
  onQuickInsert: (index: number) => void;
  onFrameKeyDown: (event: KeyboardEvent) => void;
  /** The store has more than one language: the header shows its language switcher (unless hidden). */
  translated?: boolean;
  /** The site's pages now, so the bottom bar's page items follow renames (F-74). */
  bottomNavPages?: readonly BottomNavPage[];
  /** Nothing is typed on the page (a Liquid section's texts, F-147h). */
  readOnly?: boolean;
  /**
   * A preview, not an editor (the AI layout, F-153): hover outlines a section,
   * a click picks the whole section, and nothing on the page can be dragged,
   * typed in, opened or edited. Fixed for the canvas's life.
   */
  pickOnly?: boolean;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [doc, setDoc] = useState<Document | null>(null);
  const selection = useStore(store, (s) => s.selection);
  // Preview animations (toolbar): page sections carry their reveals, but the canvas never runs the scroll
  // runtime, so nothing is ever hidden; a changed Animation is played once with Web Animations.
  const previewMotion = useStore(store, (s) => s.previewMotion);
  const revealOn = previewMotion && designSystem.motion?.reveal !== false;
  const revealDefault = designSystem.motion?.default;
  const kitGutter = usesKitGutter(sections);
  const pageCtx = useMemo<RenderContext>(() => ({ ...ctx, kitGutter, ...(revealOn && { reveal: true, revealDefault }) }), [ctx, kitGutter, revealOn, revealDefault]);
  const lastMotion = useRef<MotionSnapshot | null>(null);
  useEffect(() => {
    const next = motionSnapshot(previewMotion, designSystem, sections);
    const targets = replayTargets(lastMotion.current, next);
    const scrolls = scrollReplays(lastMotion.current, next);
    lastMotion.current = next;
    const main = doc?.querySelector("main");
    if (!main) return;
    const sectionsOf = (id: string) => Array.from(main.querySelectorAll<HTMLElement>(`[data-section-id="${esc(id)}"]`));
    const roots =
      targets === "all"
        ? Array.from(main.querySelectorAll<HTMLElement>("[data-section-id]")).filter((el) => !el.parentElement?.closest("[data-section-id]"))
        : targets.flatMap(sectionsOf);
    for (const root of roots) replayReveal(root);
    // Scroll effects never run in the canvas: a changed one plays a one-shot demo (docs/motion-v2-plan.md §5.8).
    for (const { sectionId, effect, targetId } of scrolls) for (const el of sectionsOf(sectionId)) replayScrollEffect(el, effect, targetId);
  }, [doc, previewMotion, designSystem, sections]);
  const [hover, setHover] = useState<NonNullable<Selection> | null>(null);
  // The marked text or photo under the pointer in a Liquid section (F-146d): a light outline and "Edit" show on it.
  const hoverSetting = useRef<HTMLElement | null>(null);
  // Whether that marked text can be typed in on the page (F-147h): its chip says double-click.
  const [hoverInline, setHoverInline] = useState(false);
  const [typingSetting, setTypingSetting] = useState(false);
  // The marked text being typed in, and how to end it (F-147h).
  const editingSetting = useRef<HTMLElement | null>(null);
  const finishSetting = useRef<((commit: boolean) => void) | null>(null);
  // The page section whose toolbar shows (the one under the pointer, kept while the pointer is on its toolbar).
  const [toolbarSection, setToolbarSection] = useState<string | null>(null);
  const onToolbar = useRef(false);
  // The element being pressed: its drag source stays mounted while it drags (hover clears).
  const [pressed, setPressed] = useState<NonNullable<Selection> | null>(null);
  // Its frame element: the drag shows a copy of it under the pointer.
  const pressedElement = useRef<HTMLElement | null>(null);
  const [boxes, setBoxes] = useState<CanvasBoxes>({
    selected: null,
    hover: null,
    setting: null,
    section: null,
    drag: null,
    frame: null,
    handles: null,
  });
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const { dnd, canvas } = useEditorDnd();
  const activeDrag = useStore(dnd, (s) => s.active);
  // Canvas drags: the frame lets pointer events through to the editor, which resolves the target itself.
  const canvasDrag = activeDrag && isCanvasPayload(activeDrag.payload) ? activeDrag.payload : null;
  /** The instance id a section ref renders with (`data-part` / `data-item` values start with it). */
  const instanceIdOf = (ref: SectionRef) => (ref.target === "page" ? ref.sectionId : (ref.target === "header" ? header?.id : footer?.id) ?? "");
  const { setNodeRef: setDropRef } = useDroppable({ id: CANVAS_DROP_ID });
  const [editing, setEditing] = useState(false);
  // What the storefront draws: flush on phones, plus the logo and tools the seller turned on (never saved).
  // Without a logo, the host's uploader takes the logo's place (when it can save one).
  const hasLogo = Boolean(ctx.store.logoUrl);
  const logoPlaceholder = Boolean(ctx.renderLogoUploader);
  const chromeOpts = useMemo(() => ({ translated, hasLogo, logoPlaceholder, locale: ctx.locale, defaultLocale }), [translated, hasLogo, logoPlaceholder, ctx.locale, defaultLocale]);
  const chromeFiles = useStore(store, (s) => s.chromeFiles);
  const { instance: drawnHeader, above } = useMemo(() => previewChrome("header", header, chromeFiles, chromeOpts), [header, chromeFiles, chromeOpts]);
  // The theme's layout file is edited in the Code Editor only: shown here, never selected.
  const layout = useMemo(() => LAYOUT_SLOTS.map((slot) => layoutSection(chromeFiles, slot)), [chromeFiles]);
  const { instance: drawnFooter } = useMemo(() => previewChrome("footer", footer, chromeFiles, chromeOpts), [footer, chromeFiles, chromeOpts]);
  const layoutSlot = (slot: number) =>
    layout[slot] && (
      <div inert>
        <SectionRenderer instance={layout[slot]} registry={storeSectionRegistry} ctx={ctx} defaultLocale={defaultLocale} />
      </div>
    );
  // Remount a section after in-place editing so React owns clean DOM again.
  const [nonce, setNonce] = useState<Record<string, number>>({});
  const latest = useRef({ sections, header, footer, onRequestImage, onFrameKeyDown, commands, readOnly });
  latest.current = { sections, header, footer, onRequestImage, onFrameKeyDown, commands, readOnly };

  /**
   * The plain text setting a marked element of a Liquid section shows (F-147h),
   * when it can be typed in on the page: a leaf showing the setting's value as
   * it is, in a store that isn't read-only. Null: the click opens its field.
   */
  const inlineTarget = useCallback(
    (element: HTMLElement | null | undefined, sel: NonNullable<Selection>): { nodeId: string; setting: InlineSetting } | null => {
      const mark = sel.focusSetting;
      if (!element || !mark || element.children.length > 0 || element.getAttribute("data-setting") !== mark) return null;
      const { sections: list, header: h, footer: f, readOnly: locked } = latest.current;
      const instance = getInstance({ content: { sections: list }, header: h, footer: f }, refOf(sel));
      const node = isSectionOnly(instance) ? codeSectionNode(instance!.componentTree) : null;
      const { locale, defaultLocale } = store.getState();
      const setting = inlineSettingOf(node, mark, { locale, defaultLocale, readOnly: locked });
      return node && setting && showsSettingValue(element.textContent, setting.value) ? { nodeId: node.id, setting } : null;
    },
    [store],
  );

  /**
   * Types a Liquid section's text on the page (F-147h). The element becomes
   * editable as plain text; the sidebar's field follows the typing (the
   * store's `inlineDraft`). Enter (Ctrl/Cmd+Enter in a multi-line text) or
   * leaving it keeps the text, through the same section edit as the field
   * (one undo step); Escape puts the old text back. Only `textContent` is
   * ever read: no HTML leaves the element.
   */
  const startSettingInline = useCallback(
    (element: HTMLElement, sel: NonNullable<Selection>) => {
      if (finishSetting.current) return false;
      const found = inlineTarget(element, sel);
      if (!found) return false;
      const { nodeId, setting } = found;
      const target = element;
      const frameDoc = target.ownerDocument;
      const ref = refOf(sel);
      const original = target.textContent ?? "";
      const whiteSpace = target.style.whiteSpace;
      // The exact stored text (Liquid may have added white space around it); a multi-line text shows its lines.
      target.textContent = setting.value;
      if (setting.multiline) target.style.whiteSpace = "pre-wrap";
      try {
        target.contentEditable = "plaintext-only";
      } catch {
        // Not supported here: a plain contenteditable, kept plain below (paste, drop, formatting).
      }
      if (target.contentEditable !== "plaintext-only") target.contentEditable = "true";
      target.focus();
      frameDoc.getSelection()?.selectAllChildren(target);
      editingSetting.current = target;
      setEditing(true);
      setTypingSetting(true);
      const draft = (text: string) => store.getState().setInlineDraft({ nodeId, mark: setting.mark, text });
      draft(setting.value);
      let dirty = false;
      const current = () => inlineValue(target.textContent ?? "", setting);
      const onInput = () => {
        dirty = true;
        draft(current());
      };
      // Room left for typed or pasted text, the selected text being replaced.
      const room = (range: Range | null) => setting.maxLength - ((target.textContent ?? "").length - (range?.toString().length ?? 0));
      const rangeIn = () => {
        const selection = frameDoc.getSelection();
        const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
        return range && target.contains(range.commonAncestorContainer) ? { selection: selection!, range } : null;
      };
      const insertPlain = (text: string) => {
        const at = rangeIn();
        if (!at) return;
        const piece = plainPaste(text, setting.multiline).slice(0, Math.max(0, room(at.range)));
        at.range.deleteContents();
        if (piece) {
          const node = frameDoc.createTextNode(piece);
          at.range.insertNode(node);
          at.range.setStartAfter(node);
          at.range.collapse(true);
          at.selection.removeAllRanges();
          at.selection.addRange(at.range);
        }
        onInput();
      };
      const onPaste = (event: ClipboardEvent) => {
        event.preventDefault();
        insertPlain(event.clipboardData?.getData("text/plain") ?? "");
      };
      const onDrop = (event: DragEvent) => event.preventDefault();
      const onBeforeInput = (event: InputEvent) => {
        // No formatting or dropped markup in a plain text, and never past the setting's length.
        if (event.inputType.startsWith("format") || event.inputType === "insertFromDrop") event.preventDefault();
        else if (event.inputType === "insertText" && event.data && event.data.length > room(rangeIn()?.range ?? null)) event.preventDefault();
      };
      const finish = (commit: boolean) => {
        if (finishSetting.current !== finish) return;
        finishSetting.current = null;
        target.removeEventListener("keydown", onKey);
        target.removeEventListener("blur", onBlur);
        target.removeEventListener("input", onInput);
        target.removeEventListener("paste", onPaste);
        target.removeEventListener("drop", onDrop);
        target.removeEventListener("beforeinput", onBeforeInput);
        target.removeAttribute("contenteditable");
        target.style.whiteSpace = whiteSpace;
        const result = inlineEditResult({ commit, dirty, text: target.textContent ?? "" }, setting);
        editingSetting.current = null;
        store.getState().setInlineDraft(null);
        setEditing(false);
        setTypingSetting(false);
        const kept = result !== null && latest.current.commands.commitSettingText(ref, setting.mark, result);
        // Kept: the page shows the typed text until its new preview replaces the section's HTML.
        if (!kept) target.textContent = original;
      };
      const onKey = (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        } else if (event.key === "Enter") {
          event.preventDefault();
          if (setting.multiline && !event.ctrlKey && !event.metaKey) insertPlain("\n");
          else finish(true);
        }
      };
      const onBlur = () => finish(true);
      finishSetting.current = finish;
      target.addEventListener("keydown", onKey);
      target.addEventListener("blur", onBlur);
      target.addEventListener("input", onInput);
      target.addEventListener("paste", onPaste);
      target.addEventListener("drop", onDrop);
      target.addEventListener("beforeinput", onBeforeInput);
      return true;
    },
    [store, inlineTarget],
  );

  const startInline = useCallback(
    (element: HTMLElement, sel: NonNullable<Selection>, multiline: boolean) => {
      // Buttons wrap their link: edit the link's text.
      const target = element.dataset.nodeType === "button" ? (element.firstElementChild as HTMLElement | null) : element;
      if (!target || target.children.length > 0) return false;
      const frameDoc = target.ownerDocument;
      const original = target.textContent ?? "";
      const remountKey = sel.target === "page" ? sel.sectionId : sel.target;
      target.setAttribute("contenteditable", "plaintext-only");
      target.style.outline = "none";
      target.focus();
      frameDoc.getSelection()?.selectAllChildren(target);
      setEditing(true);

      const finish = (commit: boolean) => {
        target.removeEventListener("keydown", onKey);
        target.removeEventListener("blur", onBlur);
        target.removeAttribute("contenteditable");
        target.style.outline = "";
        const text = (target.innerText ?? "").replace(/ /g, " ");
        if (!commit) target.textContent = original;
        setEditing(false);
        if (commit && text !== original) latest.current.commands.commitText(sel, multiline ? text : text.replace(/\s*\n\s*/g, " ").trim());
        setNonce((prev) => ({ ...prev, [remountKey]: (prev[remountKey] ?? 0) + 1 }));
      };
      const onKey = (event: KeyboardEvent) => {
        event.stopPropagation();
        if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        } else if (event.key === "Enter" && (!multiline || event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          finish(true);
        }
      };
      const onBlur = () => finish(true);
      target.addEventListener("keydown", onKey);
      target.addEventListener("blur", onBlur);
      return true;
    },
    [],
  );

  useEffect(() => {
    const frameDoc = frame.current?.contentDocument;
    if (!frameDoc) return;
    frameDoc.open();
    frameDoc.write("<!doctype html><html><head><meta name='viewport' content='width=device-width, initial-scale=1'></head><body></body></html>");
    frameDoc.close();
    syncStyles(frameDoc);
    const observer = new MutationObserver(() => syncStyles(frameDoc));
    observer.observe(document.head, { childList: true });

    const select = (sel: Selection) => store.getState().select(sel);
    // Inside a Liquid section, everything (store elements drawn in its code too) is the section itself (F-146c):
    // hover, click, press and the right-click menu see the whole section, never an element to drag or edit in place.
    // A text or photo its code marks (`data-setting`, F-146d) also names that setting, so a click opens its input.
    const hitAt = (target: HTMLElement | null): { selection: NonNullable<Selection>; element: HTMLElement; setting?: HTMLElement } | null => {
      const hit = hitTest(target);
      if (pickOnly) return pickHit(hit);
      if (!hit) return null;
      const { sections: list, header: h, footer: f } = latest.current;
      const source = { content: { sections: list }, header: h, footer: f };
      const selection = sectionLevel(hit.selection, source);
      if (selection === hit.selection && !isSectionOnly(getInstance(source, refOf(selection)))) return hit;
      const element = hit.element.closest<HTMLElement>("[data-editor-chrome]") ?? hit.element.closest<HTMLElement>("[data-section-id]") ?? hit.element;
      const mark = settingMarkAt<HTMLElement>(target, element);
      return mark ? { selection: { ...selection, focusSetting: mark.mark }, element, setting: mark.element } : { selection, element };
    };
    // Dragging an element (P4B-12): the press and the moves after it go to its drag source in the
    // editor document, mapped to its coordinates, so the editor's one DndContext carries the drag.
    let release: (() => void) | null = null;
    let suppressClick = false;
    // The last press was a finger (a tap on the selected text types in it).
    let lastPointer = "mouse";
    const onPointerDown = (event: PointerEvent) => {
      lastPointer = event.pointerType;
    };
    const onMouseDown = (event: MouseEvent) => {
      release?.();
      if (pickOnly) return;
      const target = event.target as HTMLElement | null;
      if (event.button !== 0 || target?.isContentEditable) return;
      const hit = hitAt(target);
      if (!hit || (!hit.selection.nodeId && !hit.selection.part)) return;
      const source = document.querySelector<HTMLElement>(`[data-element-drag="${esc(elementDragKey(hit.selection))}"]`);
      if (!source) return;
      const toEditor = (e: MouseEvent) => {
        const f = frame.current?.getBoundingClientRect();
        return new MouseEvent(e.type, {
          bubbles: true,
          cancelable: true,
          clientX: (f?.left ?? 0) + (frame.current?.clientLeft ?? 0) + e.clientX,
          clientY: (f?.top ?? 0) + (frame.current?.clientTop ?? 0) + e.clientY,
          button: e.button,
          buttons: e.buttons,
        });
      };
      setPressed(hit.selection);
      pressedElement.current = hit.element;
      source.dispatchEvent(toEditor(event));
      const start = { x: event.clientX, y: event.clientY };
      let moved = false;
      const onFrameMove = (e: MouseEvent) => {
        if (!moved && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) moved = true;
        // No text selection while dragging.
        if (moved) frameDoc.getSelection()?.removeAllRanges();
        document.dispatchEvent(toEditor(e));
      };
      const onFrameUp = (e: MouseEvent) => {
        document.dispatchEvent(toEditor(e));
        release?.();
        // The click after a drag doesn't select what is under the drop.
        if (moved) {
          suppressClick = true;
          setTimeout(() => (suppressClick = false), 0);
        }
      };
      // Images and links would start the browser's own drag instead.
      const onNativeDrag = (e: DragEvent) => e.preventDefault();
      frameDoc.addEventListener("mousemove", onFrameMove);
      frameDoc.addEventListener("mouseup", onFrameUp);
      frameDoc.addEventListener("dragstart", onNativeDrag);
      release = () => {
        frameDoc.removeEventListener("mousemove", onFrameMove);
        frameDoc.removeEventListener("mouseup", onFrameUp);
        frameDoc.removeEventListener("dragstart", onNativeDrag);
        release = null;
        setPressed(null);
      };
    };
    const onClick = (event: MouseEvent) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      const target = event.target as HTMLElement | null;
      if (pickOnly) {
        // Nothing on the page acts, the editor's own buttons in empty states included; FAQ <summary> still opens.
        if (target?.closest("[data-editor-action]")) event.stopPropagation();
        if (target?.closest("a, button, label, [data-editor-action]")) event.preventDefault();
        const picked = hitAt(target);
        if (picked) select(picked.selection);
        return;
      }
      // Editor actions inside empty states (open a management page, retry) do act, and select nothing.
      // A button action never follows a link around it (the logo's place sits in the header's logo link).
      const action = target?.closest("[data-editor-action]");
      if (action) {
        if (action.tagName !== "A") event.preventDefault();
        return;
      }
      // Links, buttons and form labels never act in the editor (FAQ <summary> still opens).
      if (target?.closest("a, button, label")) event.preventDefault();
      if (target?.isContentEditable) return;
      setMenu(null);
      // The phone burger and bottom bar are drawn, never saved: a click opens the header's Mobile menu or Bottom bar card (F-74).
      const phoneChrome = target?.closest(`[${BOTTOM_NAV_ATTR}]`) ? "bottomNav" : target?.closest('[data-node-type="mobileMenu"]') ? "mobileMenu" : null;
      if (phoneChrome && latest.current.header) {
        store.getState().focusChrome(phoneChrome);
        return;
      }
      const hit = hitAt(target);
      if (!hit) return;
      // On a touch screen, a tap on the text already selected types in it (F-147h).
      const current = store.getState().selection;
      const again = current && sameRef(current, hit.selection) && current.focusSetting === hit.selection.focusSetting;
      if (lastPointer === "touch" && again && hit.setting && startSettingInline(hit.setting, hit.selection)) return;
      select(hit.selection);
    };
    const onDoubleClick = (event: MouseEvent) => {
      if (pickOnly) return;
      const hit = hitAt(event.target as HTMLElement | null);
      if (!hit) return;
      event.preventDefault();
      const { sections: list, header: h, footer: f } = latest.current;
      const instance = getInstance({ content: { sections: list }, header: h, footer: f }, refOf(hit.selection));
      select(hit.selection);
      // A Liquid section's plain text is typed in on the page (F-147h); anything else opens its input in the sidebar.
      if (isSectionOnly(instance)) {
        if (hit.setting) startSettingInline(hit.setting, hit.selection);
        return;
      }
      if (isImageSelection(instance, hit.selection)) {
        latest.current.onRequestImage();
        return;
      }
      const info = inlineTextInfo(instance, hit.selection);
      if (info && startInline(hit.element, hit.selection, info.multiline)) return;
      // Not editable in place (several paragraphs, store data): show its field.
      store.getState().setInspectorTab("content");
      store.getState().setFocusSelected(true);
    };
    const onMove = (event: MouseEvent) => {
      const hit = hitAt(event.target as HTMLElement | null);
      if ((hit?.setting ?? null) !== hoverSetting.current) setHoverInline(Boolean(hit?.setting && inlineTarget(hit.setting, hit.selection)));
      hoverSetting.current = hit?.setting ?? null;
      setHover((prev) => {
        const next = hit?.selection ?? null;
        if (prev === next) return prev;
        if (prev && next && sameRef(prev, next) && prev.part === next.part && prev.nodeId === next.nodeId && prev.focusSetting === next.focusSetting) return prev;
        return next;
      });
    };
    const onLeave = () => {
      hoverSetting.current = null;
      setHoverInline(false);
      setHover(null);
    };
    const onContextMenu = (event: MouseEvent) => {
      if (pickOnly) return event.preventDefault();
      const hit = hitAt(event.target as HTMLElement | null);
      if (!hit || !frame.current || !container.current) return;
      event.preventDefault();
      select(hit.selection);
      const o = frameOrigin(frame.current, container.current);
      setMenu({ x: o.left + event.clientX, y: o.top + event.clientY });
    };
    const onSubmit = (event: Event) => event.preventDefault();
    // The preview: photos and links don't start the browser's own drag.
    const onDragStart = (event: Event) => {
      if (pickOnly) event.preventDefault();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      // Enter on a selected Liquid text types in it (F-147h).
      const plainEnter = event.key === "Enter" && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
      const sel = store.getState().selection;
      if (plainEnter && sel?.focusSetting && !(event.target as HTMLElement | null)?.isContentEditable) {
        const root = findSelectionElement(frameDoc, sel);
        const marked = Array.from(root?.querySelectorAll<HTMLElement>(`[data-setting="${esc(sel.focusSetting)}"]`) ?? []);
        const element = marked.find((el) => el.getClientRects().length > 0);
        if (element && startSettingInline(element, sel)) {
          event.preventDefault();
          return;
        }
      }
      latest.current.onFrameKeyDown(event);
    };

    frameDoc.addEventListener("mousedown", onMouseDown, true);
    frameDoc.addEventListener("pointerdown", onPointerDown, true);
    frameDoc.addEventListener("click", onClick, true);
    frameDoc.addEventListener("dblclick", onDoubleClick, true);
    frameDoc.addEventListener("mousemove", onMove);
    frameDoc.addEventListener("mouseleave", onLeave);
    frameDoc.addEventListener("contextmenu", onContextMenu, true);
    frameDoc.addEventListener("submit", onSubmit, true);
    frameDoc.addEventListener("dragstart", onDragStart);
    frameDoc.addEventListener("keydown", onKeyDown);
    setDoc(frameDoc);
    return () => {
      observer.disconnect();
      release?.();
      frameDoc.removeEventListener("mousedown", onMouseDown, true);
      frameDoc.removeEventListener("pointerdown", onPointerDown, true);
      frameDoc.removeEventListener("click", onClick, true);
      frameDoc.removeEventListener("dblclick", onDoubleClick, true);
      frameDoc.removeEventListener("mousemove", onMove);
      frameDoc.removeEventListener("mouseleave", onLeave);
      frameDoc.removeEventListener("contextmenu", onContextMenu, true);
      frameDoc.removeEventListener("submit", onSubmit, true);
      frameDoc.removeEventListener("dragstart", onDragStart);
      frameDoc.removeEventListener("keydown", onKeyDown);
    };
  }, [store, startInline, startSettingInline, inlineTarget, pickOnly]);

  useEffect(() => {
    if (!doc) return;
    doc.documentElement.lang = ctx.locale;
    doc.documentElement.dir = ctx.dir;
  }, [doc, ctx.locale, ctx.dir]);

  // Track outline boxes every frame (resizing, content changes); state only changes when a box moves.
  // Scrolling re-measures in the scroll event and commits before the paint, so outlines stay glued
  // to the content instead of trailing it a frame behind (which looked like a smooth glide).
  useEffect(() => {
    if (!doc) return;
    let raf = 0;
    const measure = () => {
      const f = frame.current;
      const c = container.current;
      if (f && c) {
        const selection = store.getState().selection;
        const selectedElement = findSelectionElement(doc, selection);
        const selected = boxOf(selectedElement, f, c);
        const handles = handlesOf(selection, selectedElement, f, c);
        const hovered = hover ? boxOf(findSelectionElement(doc, hover), f, c) : null;
        // A text typed in on the page that a new preview replaced meanwhile: keep what was typed.
        if (editingSetting.current && !editingSetting.current.isConnected) finishSetting.current?.(true);
        const setting = editingSetting.current
          ? boxOf(editingSetting.current, f, c)
          : hover?.focusSetting && hoverSetting.current?.isConnected
            ? boxOf(hoverSetting.current, f, c)
            : null;
        const section = toolbarSection ? boxOf(findSelectionElement(doc, { target: "page", sectionId: toolbarSection }), f, c) : null;
        // The pressed element keeps its box while it drags (hover clears).
        const drag = pressed ? boxOf(pressedElement.current, f, c) : hovered;
        // The frame's page area (inside its border).
        const frameBox = { ...frameOrigin(f, c), width: f.clientWidth, height: f.clientHeight };
        setBoxes((prev) =>
          sameBox(prev.selected, selected) &&
          sameBox(prev.hover, hovered) &&
          sameBox(prev.setting, setting) &&
          sameBox(prev.section, section) &&
          sameBox(prev.drag, drag) &&
          sameBox(prev.frame, frameBox) &&
          JSON.stringify(prev.handles) === JSON.stringify(handles)
            ? prev
            : { selected, hover: hovered, setting, section, drag, frame: frameBox, handles },
        );
      }
    };
    const tick = () => {
      measure();
      raf = requestAnimationFrame(tick);
    };
    const onScroll = () => flushSync(measure);
    raf = requestAnimationFrame(tick);
    // Capture: scrolling inside the page's own scroll areas moves outlines too.
    doc.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(raf);
      doc.removeEventListener("scroll", onScroll, { capture: true });
    };
  }, [doc, hover, toolbarSection, pressed, store]);

  // The section toolbar follows the hovered section. Leaving the frame keeps it a moment, so the pointer can reach it.
  useEffect(() => {
    const next = hover?.target === "page" ? hover.sectionId : null;
    if (next) {
      setToolbarSection(next);
      return;
    }
    const timer = setTimeout(() => {
      if (!onToolbar.current) setToolbarSection(null);
    }, 250);
    return () => clearTimeout(timer);
  }, [hover]);

  // Drag and drop (P4B-12): the provider samples this frame under the pointer.
  useEffect(() => {
    if (!doc || !frame.current) return;
    canvas.current = { doc, frame: frame.current, pressedElement: () => pressedElement.current };
    return () => {
      canvas.current = null;
    };
  }, [doc, canvas]);

  // A drag starts: hover outlines go (the frame gets no pointer events until it ends).
  // The section toolbar stays mounted while its handle drags, and goes when the drag ends.
  useEffect(() => {
    if (canvasDrag) setHover(null);
    else {
      onToolbar.current = false;
      setToolbarSection(null);
      setPressed(null);
    }
  }, [canvasDrag]);

  // Scroll the selection into view when it is chosen outside the canvas (Layers).
  useEffect(() => {
    if (!doc || !selection) return;
    const element = findSelectionElement(doc, selection);
    const view = doc.defaultView;
    if (!element || !view) return;
    const r = element.getBoundingClientRect();
    // Only when (almost) out of view, so clicking a tall section never jumps the page.
    if (r.bottom < 60 || r.top > view.innerHeight - 60) element.scrollIntoView({ block: r.height > view.innerHeight ? "start" : "center" });
  }, [doc, selection]);

  // The preview opened on a picked section (a phone's "See the change"): its styles, photos and code sections
  // arrive after the first scroll and move the page, so the section is kept in view until they settle or the seller scrolls.
  useEffect(() => {
    const view = doc?.defaultView;
    if (!pickOnly || !doc || !view || !store.getState().selection) return;
    const keep = () => {
      const element = findSelectionElement(doc, store.getState().selection);
      if (element) element.scrollIntoView({ block: element.getBoundingClientRect().height > view.innerHeight ? "start" : "center" });
    };
    const observer = new ResizeObserver(keep);
    observer.observe(doc.body);
    const events = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
    const stop = () => {
      observer.disconnect();
      clearTimeout(timer);
      for (const name of events) doc.removeEventListener(name, stop, { capture: true });
    };
    const timer = setTimeout(stop, SETTLE_MS);
    for (const name of events) doc.addEventListener(name, stop, { capture: true, passive: true });
    return stop;
  }, [doc, pickOnly, store]);

  // The popover reads the selection's look back from the frame.
  const selectedElement = useCallback(() => {
    const element = doc ? findSelectionElement(doc, store.getState().selection) : null;
    return element ? visualElement(element) : null;
  }, [doc, store]);

  const sectionKey = (instance: SectionInstance) => `${instance.id}:${nonce[instance.id] ?? 0}`;
  const hoverInstance = hover?.target === "page" ? sections.findIndex((s) => s.id === hover.sectionId) : -1;
  const selectedIndex = selection?.target === "page" ? sections.findIndex((s) => s.id === selection.sectionId) : -1;

  return (
    <div
      ref={(el) => {
        container.current = el;
        setDropRef(el);
      }}
      className="ed-canvas relative flex h-full justify-center overflow-hidden p-4 max-lg:p-3 max-sm:p-0"
      // While dragging the frame takes no pointer events, so the wheel still scrolls the page.
      onWheel={canvasDrag ? (event) => doc?.defaultView?.scrollBy(0, event.deltaY) : undefined}
    >
      <iframe
        ref={frame}
        title="canvas"
        className={cn("ed-frame h-full rounded-2xl border bg-white transition-[width] max-sm:rounded-none max-sm:border-0", DEVICE_TONE[device].ring)}
        style={{ width: DEVICE_WIDTH[device], maxWidth: "100%", pointerEvents: canvasDrag ? "none" : undefined }}
      />
      {doc &&
        createPortal(
          <div
            className={`${SITE_ROOT_CLASS} ${fontClassName ?? ""} flex min-h-screen flex-col`}
            style={{
              // Inline, so the design system must be merged here too (inline beats SiteTheme's stylesheet).
              ...({ ...CLASSIC_TOKENS, ...designSystemToTokens(designSystem, { locale: ctx.locale }) } as CSSProperties),
              background: "var(--sf-paper)",
              color: "var(--sf-ink)",
              fontFamily: "var(--sf-font-body, var(--font-storefront)), system-ui, sans-serif",
            }}
            dir={ctx.dir}
            {...siteMotionAttrs(designSystem.motion)}
          >
            <SiteTheme designSystem={designSystem} locale={ctx.locale} />
            {/* Heading font like the storefront (and SitePreview). */}
            <style>{`.${SITE_ROOT_CLASS} :where(h1,h2,h3,h4){font-family:var(--sf-font-heading,var(--sf-font-body,var(--font-storefront))),system-ui,sans-serif}`}</style>
            <PageStyles sections={[...layout, above, drawnHeader, ...sections, drawnFooter]} mode="edit" />
            <style>{`[data-section-id],[data-part],[data-node-id]{cursor:default}[contenteditable]{cursor:text;caret-color:var(--sf-brand)}`}</style>
            {pickOnly && <style>{`[data-section-id],[data-section-id] *{cursor:pointer}`}</style>}
            {/* The section or element being moved stays in place, faded, until it is dropped. */}
            {canvasDrag?.kind === "move-section" && <style>{`main [data-section-id="${esc(canvasDrag.instanceId)}"]{opacity:.35}`}</style>}
            {(canvasDrag?.kind === "move-node" || canvasDrag?.kind === "move-chrome-node") && <style>{`[data-node-id="${esc(canvasDrag.nodeId)}"]{opacity:.35}`}</style>}
            {canvasDrag?.kind === "move-part" && (
              <style>{`[data-part="${esc(`${instanceIdOf(canvasDrag.ref)}::${canvasDrag.part}`)}"]{opacity:.35}`}</style>
            )}
            {canvasDrag?.kind === "move-item" && (
              <style>{`[data-item="${esc(`${instanceIdOf(canvasDrag.ref)}::${canvasDrag.collection}.${canvasDrag.index}`)}"]{opacity:.35}`}</style>
            )}
            {layoutSlot(0)}
            {header && (
              <div data-editor-chrome="header">
                {above && <SectionRenderer instance={above} registry={storeSectionRegistry} ctx={ctx} defaultLocale={defaultLocale} />}
                <SectionRenderer key={`hdr:${nonce.header ?? 0}`} instance={drawnHeader!} registry={storeSectionRegistry} ctx={ctx} defaultLocale={defaultLocale} />
              </div>
            )}
            {layoutSlot(1)}
            <main className="flex-1">
              {sections.map((instance, index) => (
                <SectionRenderer key={sectionKey(instance)} instance={instance} registry={storeSectionRegistry} ctx={pageCtx} defaultLocale={defaultLocale} aboveFold={index === 0} />
              ))}
            </main>
            {layoutSlot(2)}
            {drawnFooter && (
              <div data-editor-chrome="footer">
                <SectionRenderer key={`ftr:${nonce.footer ?? 0}`} instance={drawnFooter} registry={storeSectionRegistry} ctx={ctx} defaultLocale={defaultLocale} />
              </div>
            )}
            {layoutSlot(3)}
            {/* The phone bottom navigation; a click selects the header, whose options turn it off. */}
            {header && (
              <div data-editor-chrome="header">
                <SiteBottomNav header={header} ctx={ctx} pages={bottomNavPages} />
              </div>
            )}
          </div>,
          doc.body,
        )}
      {doc && pickOnly && <PickOverlay store={store} boxes={boxes} hover={hover} sections={sections} header={header} footer={footer} uiLocale={uiLocale} />}
      {doc && !pickOnly && (
        <EditorOverlay
          store={store}
          commands={commands}
          boxes={boxes}
          hover={hover}
          editing={editing}
          settingInline={typingSetting ? "editing" : hoverInline ? "hover" : null}
          dragging={Boolean(canvasDrag)}
          menu={menu}
          onCloseMenu={() => setMenu(null)}
          insertIndex={{ hovered: hoverInstance, selected: selectedIndex }}
          toolbarSection={toolbarSection}
          dragTarget={pressed ?? hover}
          onToolbarPointer={(inside) => {
            onToolbar.current = inside;
            // During a drag the pointer leaves the handle; the drag end clears the toolbar.
            if (!inside && !canvasDrag) setToolbarSection(null);
          }}
          onQuickInsert={onQuickInsert}
          onRequestImage={onRequestImage}
          sections={sections}
          header={header}
          footer={footer}
          uiLocale={uiLocale}
          selectedElement={selectedElement}
        />
      )}
      {canvasDrag && boxes.frame && <CanvasDropMarker dnd={dnd} frame={boxes.frame} />}
    </div>
  );
}

/**
 * Where the current drag would land (P4B-12): a line between sections or
 * inside a container (with the container outlined), a frame over an image
 * it would replace, or a refused-drop note. Drawn above the frame, clipped to it.
 */
function CanvasDropMarker({ dnd, frame }: { dnd: ReturnType<typeof useEditorDnd>["dnd"]; frame: CanvasBox }) {
  const t = useTranslations("storeEditor.dnd");
  const tTopBar = useTranslations("storeEditor.topBar");
  const marker = useStore(dnd, (s) => s.marker);
  const zone = useStore(dnd, (s) => s.zone);
  if (!marker && !zone) return null;
  return (
    <div className="pointer-events-none absolute z-40 overflow-hidden rounded-lg" style={{ top: frame.top, left: frame.left, width: frame.width, height: frame.height }} aria-hidden>
      {zone && <AboveHeaderZoneShape zone={zone} label={tTopBar("dropZone")} />}
      {marker && (
        <MarkerShape marker={marker} frame={frame} label={marker.kind === "image" ? t("replaceImage") : marker.kind === "line" && marker.note ? t("newSection") : marker.kind === "invalid" ? t(marker.reason) : null} />
      )}
    </div>
  );
}

/** "Above header (all pages)" over the header's top half while a page section drags; lit when it would drop there. */
function AboveHeaderZoneShape({ zone, label }: { zone: AboveHeaderZone; label: string }) {
  const r = zone.rect;
  return (
    <div
      className={cn(
        "absolute grid place-items-center rounded-[3px] border-2 border-dashed transition-colors duration-150 motion-reduce:transition-none",
        zone.active ? "border-solid border-primary bg-primary/15" : "border-primary/50 bg-primary/5",
      )}
      style={{ top: Math.max(0, r.top), left: r.left, width: r.right - r.left, height: r.bottom - Math.max(0, r.top) }}
    >
      <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold shadow-md", zone.active ? "bg-primary text-primary-foreground" : "bg-background text-primary")}>
        <ArrowUpToLine className="size-3.5" aria-hidden />
        {label}
      </span>
    </div>
  );
}

function MarkerShape({ marker, frame, label }: { marker: DropMarker; frame: CanvasBox; label: string | null }) {
  const clampY = (y: number) => Math.max(2, Math.min(frame.height - 2, y));
  if (marker.kind === "image") {
    const r = marker.rect;
    return (
      <div
        className="absolute grid place-items-center rounded-[3px] border-[3px] border-primary bg-black/35"
        style={{ top: r.top, left: r.left, width: r.right - r.left, height: r.bottom - r.top }}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground shadow-lg">
          <RefreshCw className="size-4" aria-hidden />
          {label}
        </span>
      </div>
    );
  }
  const line = marker.line;
  const bar =
    line.orientation === "horizontal" ? (
      <div className="absolute flex items-center transition-[top,left,width] duration-150 ease-out motion-reduce:transition-none" style={{ top: clampY(line.y) - 1, left: line.x, width: line.length }}>
        <span className={cn("absolute inset-x-1 h-0.5 rounded-full", marker.kind === "invalid" ? "bg-destructive" : "bg-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_20%,transparent)]")} />
        <span className={cn("relative size-2.5 rounded-full border-2 bg-background", marker.kind === "invalid" ? "border-destructive" : "border-primary")} />
        {label && (
          <span className="absolute start-1/2 top-2 -translate-x-1/2 rtl:translate-x-1/2">
            {marker.kind === "invalid" ? <InvalidBadge>{label}</InvalidBadge> : <span className="whitespace-nowrap rounded-md bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground shadow-md">{label}</span>}
          </span>
        )}
      </div>
    ) : (
      <div className="absolute w-0.5 rounded-full bg-primary shadow-[0_0_0_3px_color-mix(in_oklab,var(--primary)_20%,transparent)]" style={{ top: line.y, left: line.x - 1, height: line.length }} />
    );
  return (
    <>
      {marker.kind === "slot" && (
        <div
          className="absolute rounded-[3px] border border-dashed border-primary/70 bg-primary/5"
          style={{ top: marker.container.top, left: marker.container.left, width: marker.container.right - marker.container.left, height: marker.container.bottom - marker.container.top }}
        />
      )}
      {bar}
    </>
  );
}
