import type { LucideIcon } from "lucide-react";
import { BadgeCheck, Hourglass, LayoutTemplate, Palette, RectangleHorizontal, Type } from "lucide-react";

export type DesignSectionId = "brand" | "colors" | "typography" | "buttons" | "layout" | "loading";

/**
 * Website › Design's sub-pages, in order: the tab row (tablets and desktop) and
 * the phone dropdown (owner, 2026-12-13) both read this list. `#colors` etc.
 * opens one directly.
 */
export const DESIGN_SECTIONS: readonly { id: DesignSectionId; icon: LucideIcon }[] = [
  { id: "brand", icon: BadgeCheck },
  { id: "colors", icon: Palette },
  { id: "typography", icon: Type },
  { id: "buttons", icon: RectangleHorizontal },
  { id: "layout", icon: LayoutTemplate },
  { id: "loading", icon: Hourglass },
];

/** The sub-page a URL hash (`#colors`, with or without `#`) opens, or null when it names none. */
export function designSectionFromHash(hash: string): DesignSectionId | null {
  const id = hash.startsWith("#") ? hash.slice(1) : hash;
  return DESIGN_SECTIONS.find((section) => section.id === id)?.id ?? null;
}
