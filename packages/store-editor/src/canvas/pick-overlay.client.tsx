"use client";

import { useStore } from "zustand";
import type { SectionInstance } from "@workspace/store-sections";
import { cn } from "@workspace/ui/lib/utils";
import { sectionNameOf } from "../lib/editor-agent.lib";
import { getInstance, refOf } from "../lib/editor-selection.lib";
import type { EditorStore, Selection } from "../state/editor.store";
import type { CanvasBox, CanvasBoxes } from "./editor-overlay.client";

/**
 * What is drawn over the preview-only canvas (ROADMAP F-153): the outline and
 * name of the section under the pointer, and of the one picked for the chat.
 * Nothing here can be pressed: the page is changed by the chat alone.
 */
export function PickOverlay({
  store,
  boxes,
  hover,
  sections,
  header,
  footer,
  uiLocale,
}: {
  store: EditorStore;
  boxes: Pick<CanvasBoxes, "frame" | "hover" | "selected">;
  hover: NonNullable<Selection> | null;
  sections: SectionInstance[];
  header: SectionInstance | null;
  footer: SectionInstance | null;
  uiLocale: string;
}) {
  const selection = useStore(store, (s) => s.selection);
  const { frame, selected, hover: hovered } = boxes;
  if (!frame) return null;
  const source = { content: { sections }, header, footer };
  const nameOf = (sel: NonNullable<Selection>) => {
    const instance = getInstance(source, refOf(sel));
    return instance ? sectionNameOf(instance, uiLocale) : "";
  };
  const same = !!hover && !!selection && JSON.stringify(refOf(hover)) === JSON.stringify(refOf(selection));
  return (
    <div className="pointer-events-none absolute z-10 overflow-hidden rounded-2xl max-sm:rounded-none" style={{ top: frame.top, left: frame.left, width: frame.width, height: frame.height }} aria-hidden>
      {hover && hovered && !same && <Outline box={hovered} frame={frame} name={nameOf(hover)} />}
      {selection && selected && <Outline box={selected} frame={frame} name={nameOf(selection)} picked />}
    </div>
  );
}

function Outline({ box, frame, name, picked = false }: { box: CanvasBox; frame: CanvasBox; name: string; picked?: boolean }) {
  const top = box.top - frame.top;
  // The name stays in view while a tall section is scrolled through.
  const labelTop = Math.max(6, 6 - top);
  return (
    <div
      className={cn("absolute rounded-[4px] -outline-offset-2", picked ? "outline-2 outline-primary" : "bg-primary/5 outline-2 outline-primary/45")}
      style={{ top, left: box.left - frame.left, width: box.width, height: box.height }}
    >
      {name && box.height - labelTop > 24 && (
        <span
          className={cn("absolute start-2 max-w-[70%] truncate rounded-md px-2 py-1 text-[11px] leading-none font-semibold text-primary-foreground", picked ? "bg-primary" : "bg-primary/75")}
          style={{ top: labelTop }}
        >
          {name}
        </span>
      )}
    </div>
  );
}
